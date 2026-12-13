// Backup do progresso num arquivo (sobrevive a desinstalar o app): exportar e restaurar.
import { getProgress } from '../services';
import { getSettings, parseSettings } from './settings';

const LOCAL_KEYS = ['xt.puzzles', 'xt.lessons', 'xt.finais', 'xt.repertorio', 'xt.estudos', 'xt.diarias', 'xt.corrida', 'xt.visao', 'xt.medalhas', 'xt.chesscom.user', 'xt.escola', 'xt.escola.metodo'] as const;
const PREFS = ['metaMin', 'som', 'voz', 'tema', 'destaque', 'tabuleiro', 'pecas', 'somLance', 'vistos', 'tela', 'papel', 'caixasVidro'] as const;

export function withLocalData(json: string): string {
  const j = JSON.parse(json) as Record<string, unknown>;
  const local: Record<string, string> = {};
  for (const k of LOCAL_KEYS) { const v = localStorage.getItem(k); if (v) local[k] = v; }
  const st = getSettings().get();
  j.local = { ...local, prefs: Object.fromEntries(PREFS.map((k) => [k, st[k]])) };
  return JSON.stringify(j);
}

export function restoreLocalData(txt: string): void {
  try {
    const local = (JSON.parse(txt) as { local?: Record<string, unknown> }).local;
    if (!local || typeof local !== 'object') return;
    for (const k of LOCAL_KEYS) {
      const v = local[k];
      if (typeof v === 'string' && v.length < 500_000) { JSON.parse(v); localStorage.setItem(k, v); } // só JSON válido
    }
    const prefs = local.prefs;
    if (prefs && typeof prefs === 'object') {
      // passa pelo mesmo saneamento das configurações salvas
      const cur = getSettings().get();
      const clean = parseSettings(JSON.stringify({ ...cur, ...(prefs as object), installId: cur.installId, compra: cur.compra }));
      getSettings().update({ caixasVidro: clean.caixasVidro, metaMin: clean.metaMin, som: clean.som, voz: clean.voz, tema: clean.tema, destaque: clean.destaque, tabuleiro: clean.tabuleiro, pecas: clean.pecas, somLance: clean.somLance, vistos: clean.vistos, tela: clean.tela, papel: clean.papel });
    }
  } catch { /* backup antigo ou parte ruim: mantém o que já está no aparelho */ }
}

/** Confere se o texto parece um backup do app. */
export function isBackup(txt: string): boolean {
  try {
    const j = JSON.parse(txt) as { version?: unknown; data?: unknown };
    return !!j && typeof j === 'object' && j.version !== undefined && !!j.data;
  } catch { return false; }
}

/** Restaura tudo do arquivo (substitui o progresso atual). */
export async function importBackup(txt: string): Promise<void> {
  if (!isBackup(txt)) throw new Error('Esse arquivo não é um backup válido.');
  await getProgress().importJson(txt);
  restoreLocalData(txt);
  getSettings().update({ onboarded: true });
}

export async function exportBackupJson(): Promise<string> {
  return withLocalData(await getProgress().exportJson());
}

const PASTA = 'XadrezTutor';
const AUTO_KEY = 'xt.autobackup';

/**
 * Salva o backup na pasta Documentos/XadrezTutor do aparelho (fica lá mesmo se o app for desinstalado).
 * No navegador baixa o arquivo. Devolve o nome do arquivo salvo.
 */
export async function saveBackupFile(): Promise<string> {
  const json = await exportBackupJson();
  const nome = `xadrez-tutor-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return nome;
  }
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const tentar = async (n: string) => Filesystem.writeFile({ path: `${PASTA}/${n}`, data: json, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
  let salvo = nome;
  try { await tentar(nome); } catch {
    // arquivo de mesmo nome criado por uma instalação anterior: usa outro nome
    salvo = nome.replace('.json', `-${Date.now() % 100000}.json`);
    await tentar(salvo);
  }
  // guarda só os 3 mais recentes que este app consegue apagar
  try {
    const { files } = await Filesystem.readdir({ path: PASTA, directory: Directory.Documents });
    const velhos = files.map((f) => f.name).filter((n) => n.startsWith('xadrez-tutor-backup-')).sort().slice(0, -3);
    for (const n of velhos) await Filesystem.deleteFile({ path: `${PASTA}/${n}`, directory: Directory.Documents }).catch(() => undefined);
  } catch { /* sem acesso à pasta: tudo bem */ }
  return salvo;
}

/** Backup automático, no máximo 1 vez por dia, só no app instalado. */
export async function autoBackup(now = Date.now()): Promise<void> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform() || !getSettings().get().onboarded) return;
    const last = Number(localStorage.getItem(AUTO_KEY) || 0);
    if (now - last < 20 * 3600_000) return;
    await saveBackupFile();
    localStorage.setItem(AUTO_KEY, String(now));
  } catch { /* sem permissão ou sem espaço: tenta de novo amanhã */ }
}
