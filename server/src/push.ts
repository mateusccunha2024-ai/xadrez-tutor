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

/** Envia a mesma notificação a vários tokens. Devolve os tokens que o FCM disse serem inválidos. */
export async function enviarFcm(sa: ServiceAccount, tokens: string[], msg: PushMsg, f: typeof fetch = fetch): Promise<string[]> {
  const at = await tokenAcesso(sa, f);
  if (!at) return [];
  const invalidos: string[] = [];
  for (const token of tokens) {
    try {
      const r = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
        method: 'POST',
        headers: { authorization: `Bearer ${at}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          // canal "avisos2": importância alta (pop-up), visível na tela de bloqueio, som e vibração
          message: {
            token, notification: { title: msg.titulo, body: msg.corpo }, data: msg.dados,
            android: { priority: 'HIGH', notification: { channel_id: CANAL_PUSH, notification_priority: 'PRIORITY_MAX', visibility: 'PUBLIC', default_sound: true, default_vibrate_timings: true } },
          },
        }),
      });
      if (r.status === 404) invalidos.push(token);
      else if (!r.ok) {
        const t = await r.text().catch(() => '');
        if (/UNREGISTERED|NOT_FOUND/.test(t) || (r.status === 400 && /INVALID_ARGUMENT/.test(t) && /registration token/i.test(t))) invalidos.push(token);
      }
    } catch {
      // rede: ignora este token
    }
  }
  return invalidos;
}

/** Avisa uma conta (melhor esforço: nunca lança). Sem FCM configurado, não faz nada. */
export async function notificarConta(env: Env, destino: string, tipo: TipoPush, de: string, msg: PushMsg, f: typeof fetch = fetch): Promise<void> {
  try {
    const sa = lerConfig(env);
    if (!sa || !env.CONTAS || (destino === de && tipo !== 'teste')) return;
    const stub = env.CONTAS.get(env.CONTAS.idFromName(destino));
    const r = await stub.fetch('https://conta/push/alvo', { method: 'POST', body: JSON.stringify({ de }) });
    if (r.status !== 200) return;
    const alvo = (await r.json()) as ContaAlvo;
    if (!deveEnviar(tipo, alvo)) return;
    const ruins = await enviarFcm(sa, alvo.tokens, msg, f);
    for (const token of ruins) await stub.fetch('https://conta/push/del', { method: 'POST', body: JSON.stringify({ token }) });
  } catch {
    // melhor esforço
  }
}
