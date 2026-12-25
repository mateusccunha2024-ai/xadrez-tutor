import { anotar } from './sino';
// Notificações fora do app (Firebase Cloud Messaging via @capacitor/push-notifications). Só no app nativo.
// Sem google-services.json o register() falha: marcamos "indisponível" e escondemos o pedido.
import { abrirAjustesNotificacoesNativo, estadoNotificacoesNativo, garantirNotificacoesNativo } from './sistema';
import { Capacitor } from '@capacitor/core';
import { EVENTO_CONTA_ATUALIZADA } from '../online/api';

const KEY = 'xt.push';
export interface EstadoPush {
  /** O cartão "Permitir notificações?" já foi mostrado (uma vez só). */
  perguntou: boolean;
  /** Push ligado neste aparelho. */
  ativo: boolean;
  /** Último token FCM enviado ao servidor. */
  token?: string;
  /** Conta online atualmente associada ao token deste aparelho. */
  contaId?: string;
  /** FCM não configurado neste build (register falhou). */
  indisponivel?: boolean;
  /** O usuário desligou os avisos instantâneos no app: não religar sozinho ao abrir. */
  desligou?: boolean;
}
/** servidor = o aparelho registrou no Firebase, mas o servidor não aceitou o token (sem conta, sem internet). */
export type ResultadoPush = 'ativo' | 'negado' | 'indisponivel' | 'servidor';

type KV = Pick<Storage, 'getItem' | 'setItem'>;
const kv = (): KV | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function lerEstado(s: KV | null = kv()): EstadoPush {
  try {
    const j = JSON.parse(s?.getItem(KEY) || 'null');
    return { perguntou: j?.perguntou === true, ativo: j?.ativo === true, token: typeof j?.token === 'string' ? j.token : undefined, contaId: typeof j?.contaId === 'string' ? j.contaId : undefined, indisponivel: j?.indisponivel === true, desligou: j?.desligou === true };
  } catch { return { perguntou: false, ativo: false }; }
}
export function salvarEstado(e: Partial<EstadoPush>, s: KV | null = kv()): EstadoPush {
  const novo = { ...lerEstado(s), ...e };
  try { s?.setItem(KEY, JSON.stringify(novo)); } catch { /* sem storage */ }
  return novo;
}

/** Parte do plugin que usamos (permite plugin falso nos testes). */
export interface PushApi {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  addListener(ev: string, cb: (x: any) => void): Promise<{ remove(): Promise<void> }>;
  getDeliveredNotifications?(): Promise<{ notifications: { id?: string; title?: string; body?: string; data?: DadosPush }[] }>;
}
export interface PushServidor {
  registrar(token: string): Promise<unknown>;
  remover(token: string): Promise<unknown>;
  contaId?(): string | undefined;
}

/** Pede permissão, registra no FCM e manda o token ao servidor. Nunca lança. */
export async function ativarCom(api: PushApi, srv: PushServidor, s: KV | null = kv(), esperaMs = 10_000): Promise<ResultadoPush> {
  const remover: { remove(): Promise<void> }[] = [];
  try {
    let perm = (await api.checkPermissions()).receive;
    if (perm !== 'granted') perm = (await api.requestPermissions()).receive;
    if (perm !== 'granted') { salvarEstado({ ativo: false }, s); return 'negado'; }
    const token = await new Promise<string | null>((ok) => {
      const t = setTimeout(() => ok(null), esperaMs);
      const fim = (v: string | null) => { clearTimeout(t); ok(v); };
      void (async () => {
        try {
          // O bridge nativo pode demorar para instalar os listeners. Só registrar depois de ambos
          // estarem prontos evita perder o evento `registration` e nunca enviar o token ao servidor.
          remover.push(await api.addListener('registration', (x) => fim(typeof x?.value === 'string' ? x.value : null)));
          remover.push(await api.addListener('registrationError', () => fim(null)));
          await api.register();
        } catch { fim(null); }
      })();
    });
    if (!token) { salvarEstado({ ativo: false, indisponivel: true }, s); return 'indisponivel'; }
    try { await srv.registrar(token); } catch { salvarEstado({ ativo: false }, s); return 'servidor'; }
    salvarEstado({ ativo: true, token, contaId: srv.contaId?.(), indisponivel: false, desligou: false }, s);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_CONTA_ATUALIZADA));
    return 'ativo';
  } catch {
    salvarEstado({ ativo: false }, s);
    return 'indisponivel';
  } finally {
    for (const h of remover) void h.remove().catch(() => {});
  }
}

export async function desativarCom(srv: PushServidor, s: KV | null = kv()): Promise<void> {
  const { token } = lerEstado(s);
  salvarEstado({ ativo: false, token: undefined, contaId: undefined, desligou: true }, s);
  if (token) { try { await srv.remover(token); } catch { /* sem rede: o servidor limpa token morto sozinho */ } }
}

export interface DadosPush { tipo?: string; conversa?: string; codigo?: string; ritmo?: string; valendo?: string; apelido?: string; jogoId?: string }

/** Para onde ir ao tocar na notificação. */
export function rotaDaNotificacao(d: DadosPush | undefined): string {
  if (!d) return '#/amigos';
  if (d.tipo === 'vez') return '#/online';
  if (d.tipo === 'lance') return '#/leilao?aba=lances';
  if (d.tipo === 'duelo') return '#/amigos?aba=duelos';
  if ((d.tipo === 'msg' || d.tipo === 'desafio') && d.conversa && /^[a-f0-9]{24}$/.test(d.conversa)) return `#/amigos?c=${d.conversa}`;
  return '#/amigos';
}

export const EVENTO_DESAFIO_PUSH = 'xt-push-desafio';
/** Partida diária: "sua vez" abre o tabuleiro direto. */
export const EVENTO_VEZ_PUSH = 'xt-push-vez';

/** Trata o toque: navega e, se for desafio, pede o pop-up de aceitar. */
export function aoTocar(d: DadosPush | undefined, nav: (hash: string) => void = (h) => { location.hash = h; }, emitir: (nome: string, det: unknown) => void = (n, det) => window.dispatchEvent(new CustomEvent(n, { detail: det }))): void {
  nav(rotaDaNotificacao(d));
  if (d?.tipo === 'vez' && d.jogoId && /^[A-Za-z0-9_-]{4,64}$/.test(d.jogoId)) emitir(EVENTO_VEZ_PUSH, { jogoId: d.jogoId, ritmo: d.ritmo ?? '1d' });
  if (d?.tipo === 'desafio' && d.codigo) emitir(EVENTO_DESAFIO_PUSH, { codigo: d.codigo, ritmo: d.ritmo ?? '10+0', valendo: d.valendo === '1', apelido: d.apelido ?? 'Seu amigo' });
}

/** O cartão deve aparecer? (nativo, FCM disponível, ainda não perguntou, tem conta) */
export function devePerguntar(nativo: boolean, temConta: boolean, e: EstadoPush = lerEstado()): boolean {
  return nativo && temConta && !e.perguntou && !e.ativo && (!e.indisponivel || FCM_CONFIGURADO);
}
export const pushNativo = (): boolean => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

/** O APK só traz o Firebase quando o secret GOOGLE_SERVICES_JSON existe; sem ele, register() derrubaria o app. */
export const FCM_CONFIGURADO = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_FCM === '1';

async function carregar(): Promise<PushApi | null> {
  try {
    if (!pushNativo() || !FCM_CONFIGURADO) return null;
    const m = await import('@capacitor/push-notifications');
    return m.PushNotifications as unknown as PushApi;
  } catch { return null; }
}

let ouvintesPushInstalados = false;
let instalandoOuvintesPush: Promise<void> | null = null;

async function instalarOuvintesPush(api: PushApi): Promise<void> {
  if (ouvintesPushInstalados) return;
  if (!instalandoOuvintesPush) {
    instalandoOuvintesPush = (async () => {
      await api.addListener('pushNotificationActionPerformed', (a) => {
        guardarNoSino(a?.notification);
        aoTocar(a?.notification?.data);
      });
      await api.addListener('pushNotificationReceived', (n) => guardarNoSino(n));
      const lerEntregues = () => api.getDeliveredNotifications?.().then((r) => r.notifications.forEach(guardarNoSino)).catch(() => {});
      void lerEntregues();
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void lerEntregues();
        });
      }
      ouvintesPushInstalados = true;
    })().finally(() => { instalandoOuvintesPush = null; });
  }
  await instalandoOuvintesPush;
}

/** Ativa FCM, instala os ouvintes uma única vez e registra o token na conta atual. */
export async function ativarPush(srv: PushServidor): Promise<ResultadoPush> {
  const api = await carregar();
  if (!api) return 'indisponivel';
  try {
    await instalarOuvintesPush(api);
    return await ativarCom(api, srv);
  } catch {
    return 'indisponivel';
  }
}

/** Toda notificação recebida vai também para o sino do app. */
function guardarNoSino(n: { id?: string; title?: string; body?: string; data?: DadosPush } | undefined): void {
  if (!n || (!n.title && !n.body)) return;
  anotar({ id: n.id || `${n.title}|${n.body}`, titulo: n.title || 'Metchess', corpo: n.body || '', rota: n.data ? rotaDaNotificacao(n.data) : undefined });
}

/** Ao abrir o app ou trocar de conta: se a permissão já foi concedida, registra/atualiza o token sem pedir outra autorização. */
export async function iniciarPush(srv: PushServidor): Promise<ResultadoPush> {
  const api = await carregar();
  if (!api) return 'indisponivel';
  try {
    await instalarOuvintesPush(api);
    if ((await api.checkPermissions()).receive !== 'granted') {
      salvarEstado({ ativo: false }, kv());
      return 'negado';
    }
    if (lerEstado().desligou) return 'negado';
    return await ativarCom(api, srv);
  } catch {
    return 'indisponivel';
  }
}

// ---- Permissão de notificações (aviso ao abrir/voltar ao app) ----
export type NotifEstado = 'sim' | 'nao' | 'perguntar';
const SONECA_KEY = 'xt.push.soneca';
export const SONECA_MS = 24 * 3600_000;

/** Traduz o texto de permissão (Capacitor ou Notification): granted → sim; denied → nao; demais → perguntar. */
export function mapearPermissao(p: string | undefined): NotifEstado {
  if (p === 'granted') return 'sim';
  if (p === 'denied') return 'nao';
  return 'perguntar';
}
export function notificacoesSuportadas(): boolean { return pushNativo() || typeof Notification !== 'undefined'; }

/** Estado atual da permissão de notificações. Nunca lança. */
export async function notificacoesAtivas(): Promise<NotifEstado> {
  try {
    const n = await estadoNotificacoesNativo();
    if (n) return n;
    if (pushNativo()) {
      const api = await carregar();
      if (api) return mapearPermissao((await api.checkPermissions()).receive);
      const ln = await import('@capacitor/local-notifications');
      return mapearPermissao((await ln.LocalNotifications.checkPermissions()).display);
    }
    if (typeof Notification !== 'undefined') return mapearPermissao(Notification.permission);
  } catch { /* cai no padrão */ }
  return 'perguntar';
}
/** Pede a permissão do sistema; devolve o novo estado. */
export async function pedirNotificacoes(): Promise<NotifEstado> {
  try {
    // Android: pedido do próprio sistema (não depende do Firebase); se negado de vez, abre os ajustes do app.
    const n = await garantirNotificacoesNativo();
    if (n) return n === 'sim' ? 'sim' : 'nao';
    if (pushNativo()) {
      const api = await carregar();
      if (api) return mapearPermissao((await api.requestPermissions()).receive);
    } else if (typeof Notification !== 'undefined') return mapearPermissao(await Notification.requestPermission());
  } catch { /* nega */ }
  return 'nao';
}
/** Tenta abrir os ajustes de notificação do app (Android). Devolve false se não deu para abrir. */
export async function abrirAjustesNotificacao(pacote = 'com.cunhac.xadreztutor'): Promise<boolean> {
  if (!pushNativo()) return false;
  if (await abrirAjustesNotificacoesNativo()) return true;
  try {
    location.href = `intent:#Intent;action=android.settings.APP_NOTIFICATION_SETTINGS;S.android.provider.extra.APP_PACKAGE=${pacote};end`;
    return true;
  } catch { return false; }
}
export function lerSoneca(s: Pick<Storage, 'getItem'> | null = kv()): number {
  try { return Number(s?.getItem(SONECA_KEY)) || 0; } catch { return 0; }
}
export function adiarAviso(agora = Date.now(), s: Pick<Storage, 'setItem'> | null = kv()): void {
  try { s?.setItem(SONECA_KEY, String(agora + SONECA_MS)); } catch { /* sem storage */ }
}
/** Mostra o aviso? Só se as notificações não estão ligadas, há suporte e a soneca de 24 h acabou. */
export function deveAvisarNotificacao(estado: NotifEstado, soneca: number, agora = Date.now(), suportado = true): boolean {
  return suportado && estado !== 'sim' && agora >= soneca;
}
