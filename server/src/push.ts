// Notificações fora do app (Firebase Cloud Messaging, API HTTP v1). Sem FCM_SERVICE_ACCOUNT não faz nada.
import type { Env } from './types';
import { b64urlEncode } from './util';

export const MAX_TOKENS = 3;
/** Canal Android dos avisos (AvisosService.CH_AVISOS). */
export const CANAL_PUSH = 'avisos2';
export type TipoPush = 'msg' | 'frase' | 'desafio' | 'pedido' | 'amizade' | 'vez' | 'lance' | 'teste';
/** Grupos que a pessoa liga/desliga em Perfil → Notificações. */
export type CategoriaPush = 'msg' | 'desafio' | 'amizade' | 'vez';
export const CATEGORIAS_PUSH: CategoriaPush[] = ['msg', 'desafio', 'amizade', 'vez'];
export function categoriaPush(t: TipoPush): CategoriaPush | null {
  return t === 'msg' || t === 'frase' ? 'msg' : t === 'pedido' || t === 'amizade' ? 'amizade' : t === 'lance' ? 'vez' : t === 'teste' ? null : t;
}
/** Menores de 13 anos só recebem estes tipos (nada com texto livre nem pedido de desconhecido). */
export const TIPOS_MENOR: TipoPush[] = ['frase', 'desafio', 'amizade', 'vez', 'teste'];
export interface PushMsg { titulo: string; corpo: string; dados: Record<string, string> }
export interface ContaAlvo { tokens: string[]; bloqueou: boolean; maior13: boolean | null; off?: string[] }

const ESCOPO = 'https://www.googleapis.com/auth/firebase.messaging';

export interface ServiceAccount { client_email: string; private_key: string; project_id: string; token_uri?: string }

export function lerConfig(env: Pick<Env, 'FCM_SERVICE_ACCOUNT'>): ServiceAccount | null {
  const raw = env.FCM_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    return j && typeof j.client_email === 'string' && typeof j.private_key === 'string' && typeof j.project_id === 'string' ? j : null;
  } catch {
    return null;
  }
}

/** Escolhe quem recebe: tem token, não bloqueou o remetente, e (se menor de 13) o tipo é permitido. */
export function deveEnviar(tipo: TipoPush, a: ContaAlvo): boolean {
  if (a.tokens.length === 0 || a.bloqueou) return false;
  // menor de 13 confirmado: só avisos sem texto livre. Idade ainda não informada: avisa tudo (o chat já é filtrado).
  if (a.maior13 === false && !TIPOS_MENOR.includes(tipo)) return false;
  const cat = categoriaPush(tipo);
  if (cat && a.off?.includes(cat)) return false;
  return true;
}

/** Texto curto, sem conteúdo de mídia. */
export function corpoMensagem(m: { tipo: string; texto?: string; apelido: string }, grupo?: string): { titulo: string; corpo: string } {
  const t = (m.texto ?? '').replace(/\s+/g, ' ').trim();
  const txt = t.length > 80 ? `${t.slice(0, 79)}…` : t;
  let corpo: string;
  if (m.tipo === 'imagem') corpo = '📷 Foto';
  else if (m.tipo === 'figurinha') corpo = 'Figurinha';
  else if (m.tipo === 'audio') corpo = '🎤 Áudio';
  else if (m.tipo === 'desafio') corpo = 'te desafiou para uma partida ♟';
  else corpo = txt || 'Nova mensagem';
  if (m.tipo === 'desafio') return { titulo: grupo ?? 'Clever Hans', corpo: `${m.apelido} ${corpo}` };
  return { titulo: grupo ?? 'Clever Hans', corpo: `${m.apelido}: ${corpo}` };
}

// ---------- JWT RS256 (WebCrypto) ----------
function pemParaDer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
const enc = (o: unknown) => b64urlEncode(new TextEncoder().encode(JSON.stringify(o)));

export async function assinarJwt(sa: Pick<ServiceAccount, 'client_email' | 'private_key' | 'token_uri'>, agoraS: number): Promise<string> {
  const cab = enc({ alg: 'RS256', typ: 'JWT' });
  const corpo = enc({ iss: sa.client_email, scope: ESCOPO, aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token', iat: agoraS, exp: agoraS + 3600 });
  const chave = await crypto.subtle.importKey('pkcs8', pemParaDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(`${cab}.${corpo}`));
  return `${cab}.${corpo}.${b64urlEncode(new Uint8Array(sig))}`;
}

let cache: { chave: string; token: string; ate: number } | null = null;
export function limparCacheToken() { cache = null; }
const CACHE_MS = 50 * 60_000;

export async function tokenAcesso(sa: ServiceAccount, f: typeof fetch = fetch, agoraMs = Date.now()): Promise<string | null> {
  const chave = sa.client_email + sa.project_id;
  if (cache && cache.chave === chave && cache.ate > agoraMs) return cache.token;
  try {
    const jwt = await assinarJwt(sa, Math.floor(agoraMs / 1000));
    const r = await f(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${jwt}`,
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { access_token?: string };
    if (!j.access_token) return null;
    cache = { chave, token: j.access_token, ate: agoraMs + CACHE_MS };
    return j.access_token;
  } catch {
    return null;
  }
}

/** Resultado real do provedor: diferencia entrega aceita de falha de autenticação/rede. */
export interface ResultadoFcm { enviados: number; invalidos: string[]; falhas: number; motivo?: 'autenticacao' | 'provedor' }

/** Envia a mesma notificação a vários tokens. FCM aceita a mensagem para entrega; devolve tokens inválidos e falhas. */
export async function enviarFcm(sa: ServiceAccount, tokens: string[], msg: PushMsg, f: typeof fetch = fetch): Promise<ResultadoFcm> {
  const at = await tokenAcesso(sa, f);
  if (!at) return { enviados: 0, invalidos: [], falhas: tokens.length, motivo: 'autenticacao' };
  const invalidos: string[] = [];
  let enviados = 0;
  let falhas = 0;
  for (const token of tokens) {
    try {
      const r = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
        method: 'POST',
        headers: { authorization: `Bearer ${at}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          // HIGH + notification payload: Android exibe pelo próprio sistema mesmo com o processo do app encerrado.
          message: {
            token, notification: { title: msg.titulo, body: msg.corpo }, data: msg.dados,
            android: { priority: 'HIGH', notification: { channel_id: CANAL_PUSH, notification_priority: 'PRIORITY_MAX', visibility: 'PUBLIC', default_sound: true, default_vibrate_timings: true } },
          },
        }),
      });
      if (r.ok) { enviados++; continue; }
      const t = await r.text().catch(() => '');
      if (r.status === 404 || /UNREGISTERED|NOT_FOUND/.test(t) || (r.status === 400 && /INVALID_ARGUMENT/.test(t) && /registration token/i.test(t))) invalidos.push(token);
      else falhas++;
    } catch {
      falhas++;
    }
  }
  return { enviados, invalidos, falhas, motivo: falhas > 0 && enviados === 0 ? 'provedor' : undefined };
}

/** Diagnóstico seguro do envio; não expõe tokens nem dados da conta. */
export interface ResultadoNotificacao {
  enviado: boolean;
  motivo?: 'sem_firebase' | 'sem_conta' | 'sem_aparelho' | 'bloqueado' | 'nao_elegivel' | 'autenticacao' | 'falha_fcm' | 'erro_interno';
  aparelhos: number;
  entregues: number;
  falhas: number;
}

/** Avisa uma conta (melhor esforço: nunca lança). */
export async function notificarConta(env: Env, destino: string, tipo: TipoPush, de: string, msg: PushMsg, f: typeof fetch = fetch): Promise<ResultadoNotificacao> {
  try {
    const sa = lerConfig(env);
    if (!sa) return { enviado: false, motivo: 'sem_firebase', aparelhos: 0, entregues: 0, falhas: 0 };
    if (!env.CONTAS) return { enviado: false, motivo: 'sem_conta', aparelhos: 0, entregues: 0, falhas: 0 };
    if (destino === de && tipo !== 'teste') return { enviado: false, motivo: 'nao_elegivel', aparelhos: 0, entregues: 0, falhas: 0 };
    const stub = env.CONTAS.get(env.CONTAS.idFromName(destino));
    const r = await stub.fetch('https://conta/push/alvo', { method: 'POST', body: JSON.stringify({ de }) });
    if (r.status !== 200) return { enviado: false, motivo: 'sem_conta', aparelhos: 0, entregues: 0, falhas: 0 };
    const alvo = (await r.json()) as ContaAlvo;
    if (alvo.tokens.length === 0) return { enviado: false, motivo: 'sem_aparelho', aparelhos: 0, entregues: 0, falhas: 0 };
    if (alvo.bloqueou) return { enviado: false, motivo: 'bloqueado', aparelhos: alvo.tokens.length, entregues: 0, falhas: 0 };
    if (!deveEnviar(tipo, alvo)) return { enviado: false, motivo: 'nao_elegivel', aparelhos: alvo.tokens.length, entregues: 0, falhas: 0 };
    const envio = await enviarFcm(sa, alvo.tokens, msg, f);
    for (const token of envio.invalidos) await stub.fetch('https://conta/push/del', { method: 'POST', body: JSON.stringify({ token }) });
    return {
      enviado: envio.enviados > 0,
      motivo: envio.enviados > 0 ? undefined : envio.motivo === 'autenticacao' ? 'autenticacao' : 'falha_fcm',
      aparelhos: alvo.tokens.length, entregues: envio.enviados, falhas: envio.falhas,
    };
  } catch {
    return { enviado: false, motivo: 'erro_interno', aparelhos: 0, entregues: 0, falhas: 1 };
  }
}
