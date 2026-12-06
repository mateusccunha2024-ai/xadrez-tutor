import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { APP_VERSION_CODE, CANAL, type Manifest } from './update';

/** Plugin nativo (android/.../AtualizadorPlugin.java): baixa o APK novo e abre o instalador do Android. */
interface AtualizadorPlugin {
  baixar(o: { url: string; versao: number }): Promise<{ arquivo: string }>;
  instalar(o: { arquivo: string }): Promise<{ precisaPermissao: boolean }>;
  podeInstalar(): Promise<{ pode: boolean }>;
  pedirPermissao(): Promise<void>;
  limpar(): Promise<void>;
  addListener(ev: 'progresso', cb: (d: { pct: number }) => void): Promise<PluginListenerHandle>;
}
const Atualizador = registerPlugin<AtualizadorPlugin>('Atualizador');

const CHAVE = 'xt.update.baixado';
type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Só o app Android baixado do GitHub se atualiza sozinho (a Play Store cuida da versão dela). */
export function autoAtualizavel(nativo = safeNativo(), canal = CANAL): boolean {
  return nativo && canal === 'github';
}
function safeNativo(): boolean {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
}

/** O APK guardado já foi instalado (ou é velho)? Então pode apagar. */
export function deveLimpar(kv: KV, atual = APP_VERSION_CODE): boolean {
  const v = Number(kv.getItem(CHAVE) || 0);
  return v > 0 && atual >= v;
}

/** Ao abrir o app: apaga o APK da atualização que já foi instalada. */
export async function limparAntigas(kv: KV = localStorage): Promise<void> {
  if (!autoAtualizavel()) return;
  if (!deveLimpar(kv)) return;
  try { await Atualizador.limpar(); kv.removeItem(CHAVE); } catch { /* tenta de novo na próxima abertura */ }
}

export type ResultadoAtualizacao = 'instalando' | 'permissao' | 'erro';

let arquivoPronto: string | null = null;

/** Baixa (se ainda não baixou) e abre o instalador do Android, que pede a confirmação. */
export async function atualizarAgora(m: Manifest, aoProgresso?: (pct: number) => void, kv: KV = localStorage): Promise<ResultadoAtualizacao> {
  let h: PluginListenerHandle | null = null;
  try {
    if (aoProgresso) h = await Atualizador.addListener('progresso', (d) => aoProgresso(d.pct));
    const { arquivo } = await Atualizador.baixar({ url: m.apkUrl, versao: m.versionCode });
    arquivoPronto = arquivo;
    kv.setItem(CHAVE, String(m.versionCode));
    return await instalarBaixado();
  } catch {
    return 'erro';
  } finally {
    void h?.remove();
  }
}

/** Abre o instalador do APK já baixado (ex.: depois de dar a permissão nos ajustes). */
export async function instalarBaixado(): Promise<ResultadoAtualizacao> {
  if (!arquivoPronto) return 'erro';
  try {
    const r = await Atualizador.instalar({ arquivo: arquivoPronto });
    return r.precisaPermissao ? 'permissao' : 'instalando';
  } catch {
    return 'erro';
  }
}

export async function pedirPermissaoInstalar(): Promise<void> {
  try { await Atualizador.pedirPermissao(); } catch { /* sem a tela de ajustes */ }
}
