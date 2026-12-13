import { lerNotifOff } from './notifPrefs';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Plugin nativo (android/.../SistemaPlugin.java): permissão de notificações sem depender do Firebase. */
interface SistemaPlugin {
  estadoNotificacoes(): Promise<EstadoNotif>;
  pedirNotificacoes(): Promise<EstadoNotif>;
  abrirAjustesNotificacoes(): Promise<void>;
  configurarLembrete(o: { ativo: boolean; hora: number; minuto: number; titulo: string; frases: string[] }): Promise<EstadoNotif & { exato?: boolean }>;
  testarLembrete(): Promise<EstadoNotif>;
  escalaFonte(): Promise<{ escala: number }>;
  imagensCompartilhadas(): Promise<{ imagens: { mime: string; b64: string }[] }>;
  addListener(ev: 'compartilhado', cb: () => void): Promise<{ remove(): Promise<void> }>;
}
export interface EstadoNotif { ligadas: boolean; permissao: string }
const Sistema = registerPlugin<SistemaPlugin>('Sistema');

export function sistemaDisponivel(): boolean {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
}

/** Fonte do sistema Android (1 = 100%), entre 0,85 e 2; null fora do app nativo. */
export async function escalaFonteSistema(): Promise<number | null> {
  if (!sistemaDisponivel()) return null;
  try {
    const { escala } = await Sistema.escalaFonte();
    return Number.isFinite(escala) ? Math.min(2, Math.max(0.85, escala)) : null;
  } catch { return null; }
}

/** sim = pode notificar; nao = negado de vez (só pelos ajustes); perguntar = o Android ainda pode mostrar o pedido. */
export function lerEstadoNotif(e: EstadoNotif): 'sim' | 'nao' | 'perguntar' {
  if (e.ligadas) return 'sim';
  if (e.permissao === 'granted' || e.permissao === 'denied') return 'nao'; // concedida mas desligada nos ajustes, ou negada de vez
  return 'perguntar';
}

export async function estadoNotificacoesNativo(): Promise<'sim' | 'nao' | 'perguntar' | null> {
  if (!sistemaDisponivel()) return null;
  try { return lerEstadoNotif(await Sistema.estadoNotificacoes()); } catch { return null; }
}

/** Mostra o pedido do Android; se ele não puder aparecer (negado de vez), abre os ajustes de notificação do app. */
export async function garantirNotificacoesNativo(): Promise<'sim' | 'nao' | 'ajustes' | null> {
  if (!sistemaDisponivel()) return null;
  try {
    const antes = lerEstadoNotif(await Sistema.estadoNotificacoes());
    if (antes === 'sim') return 'sim';
    if (antes === 'perguntar') {
      const depois = lerEstadoNotif(await Sistema.pedirNotificacoes());
      if (depois === 'sim') return 'sim';
      if (depois === 'perguntar') return 'nao'; // recusou agora; dá para perguntar outra vez depois
    }
    await Sistema.abrirAjustesNotificacoes();
    return 'ajustes';
  } catch { return null; }
}

export async function abrirAjustesNotificacoesNativo(): Promise<boolean> {
  if (!sistemaDisponivel()) return false;
  try { await Sistema.abrirAjustesNotificacoes(); return true; } catch { return false; }
}

// ---------- Avisos com o app fechado (android/.../AvisosService.java, como no StomperBTC) ----------
interface AvisosNativo {
  ligarAvisos(o: { url: string; token: string; eu: string; off?: string }): Promise<void>;
  desligarAvisos(): Promise<void>;
  prefsAvisos(o: { off: string }): Promise<void>;
  salvarImagem(o: { b64: string; mime: string; nome: string }): Promise<{ ok: boolean }>;
  testarAviso(): Promise<{ ok: boolean }>;
  addListener(ev: 'avisoTocado', cb: (d: Record<string, string>) => void): Promise<unknown>;
}
const Avisos = registerPlugin<AvisosNativo>('Sistema');
const CHAVE_FECHADO = 'xt.avisos.fechado';
let servicoLigado = false;
/** O serviço nativo já avisa com o app em segundo plano? (aí o JS não repete o aviso) */
export const avisosNativosLigados = (): boolean => servicoLigado;

/** Preferência do usuário (Perfil): ligado por padrão. */
export function avisosFechadoPreferido(s: Pick<Storage, 'getItem'> = localStorage): boolean {
  try { return s.getItem(CHAVE_FECHADO) !== '0'; } catch { return true; }
}
export function salvarAvisosFechado(v: boolean): void {
  try { localStorage.setItem(CHAVE_FECHADO, v ? '1' : '0'); } catch { /* sem storage */ }
}

/** Liga (ou religa) o serviço se: Android, conta online, notificações permitidas e preferência ligada. */
export async function sincronizarAvisos(conta: { id: string; token: string } | null, url: string): Promise<boolean> {
  if (!sistemaDisponivel()) return false;
  try {
    if (!conta || !avisosFechadoPreferido() || !/^https:\/\//.test(url) || (await estadoNotificacoesNativo()) !== 'sim') {
      // sempre desliga: depois de reiniciar o app servicoLigado é falso, mas o serviço nativo pode ainda estar com a conta antiga (logout)
      await Avisos.desligarAvisos();
      servicoLigado = false;
      return false;
    }
    await Avisos.ligarAvisos({ url, token: conta.token, eu: conta.id, off: lerNotifOff().join(',') });
    servicoLigado = true;
    return true;
  } catch { servicoLigado = false; return false; }
}

/** Toque numa notificação do serviço nativo → abre a conversa/partida certa. */
export async function ouvirToquesAvisos(aoTocar: (d: Record<string, string>) => void): Promise<void> {
  if (!sistemaDisponivel()) return;
  try { await Avisos.addListener('avisoTocado', (d) => { if (d && d.tipo) aoTocar(d); }); } catch { /* sem toque */ }
}

/** Lembrete diário nativo (LembreteReceiver.java): alarme do Android, sem o plugin de notificações locais. */
export async function configurarLembreteNativo(l: { ativo: boolean; hora: number; minuto: number }, titulo: string, frases: string[]): Promise<boolean> {
  if (!sistemaDisponivel()) return false;
  await Sistema.configurarLembrete({ ativo: l.ativo, hora: l.hora, minuto: l.minuto, titulo, frases });
  return true;
}
/** Mostra o lembrete agora. Devolve false se não houver app nativo ou as notificações estiverem desligadas. */
export async function testarLembreteNativo(): Promise<boolean> {
  if (!sistemaDisponivel()) return false;
  try { return (await Sistema.testarLembrete()).ligadas; } catch { return false; }
}

// ---------- imagens recebidas pelo "Compartilhar" do Android (ex.: WhatsApp -> Metchess) ----------
export interface ImagemRecebida { mime: string; b64: string }
/** Pega (e esvazia) as imagens que o Android entregou ao app. Fora do Android: lista vazia. */
export async function imagensCompartilhadas(): Promise<ImagemRecebida[]> {
  if (!sistemaDisponivel()) return [];
  try { return (await Sistema.imagensCompartilhadas()).imagens ?? []; } catch { return []; }
}
/** Avisa quando chega imagem nova com o app já aberto. Devolve a função que desliga. */
export function aoReceberImagens(cb: () => void): () => void {
  if (!sistemaDisponivel()) return () => {};
  let h: { remove(): Promise<void> } | null = null;
  let morto = false;
  void Sistema.addListener('compartilhado', cb).then((x) => { if (morto) void x.remove(); else h = x; }).catch(() => {});
  return () => { morto = true; void h?.remove(); };
}

/** Categorias desligadas também no serviço nativo (que avisa com o app fechado). */
export async function prefsAvisosNativo(off: string[]): Promise<void> {
  if (!sistemaDisponivel()) return;
  try { await Avisos.prefsAvisos({ off: off.join(',') }); } catch { /* APK antigo */ }
}
/** Mostra uma notificação de teste direto no aparelho (pop-up + tela de bloqueio). null = não é Android. */
export async function testarAvisoNativo(): Promise<boolean | null> {
  if (!sistemaDisponivel()) return null;
  try { return (await Avisos.testarAviso()).ok; } catch { return null; }
}

/** Baixar foto: no Android vai para a Galeria (Imagens/Metchess); no navegador, download comum. Lança Error com a mensagem. */
export async function baixarImagem(blob: Blob, nome: string): Promise<'galeria' | 'download'> {
  const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  if (sistemaDisponivel()) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    try { await Avisos.salvarImagem({ b64: btoa(bin), mime, nome }); return 'galeria'; }
    catch (x) { throw new Error((x as Error)?.message || 'Não deu para salvar a foto.'); }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${nome}.${mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1]}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'download';
}
