import { counterOp } from '../limits';
import type { Env } from '../types';
import { safeEqual, sha256Hex } from '../util';

/** Verificação de e-mail no cadastro: código de 6 dígitos enviado pelo Brevo (válido 15 min, 5 tentativas). */
export const CODIGO_TTL_S = 15 * 60;
const MAX_TENTATIVAS = 5;

/** Só exige verificação quando o envio está configurado (segredos BREVO_API_KEY e EMAIL_REMETENTE). */
export const verificacaoLigada = (env: Env): boolean => !!env.BREVO_API_KEY && !!env.EMAIL_REMETENTE;

type FinalidadeCodigo = 'cadastro' | 'recuperacao';
const chave = async (email: string, finalidade: FinalidadeCodigo = 'cadastro') => `emailcod:${finalidade === 'cadastro' ? '' : 'recuperacao:'}${await sha256Hex(email.trim().toLowerCase())}`;

function codigo6(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}

/** Gera, guarda (só o hash) e envia. Devolve o código de erro ou null se deu certo. */
export async function enviarCodigo(env: Env, email: string, ip: string, now: number, f: typeof fetch = fetch, finalidade: FinalidadeCodigo = 'cadastro'): Promise<string | null> {
  const e = email.trim().toLowerCase();
  const hora = Math.floor(now / 3_600_000);
  // anti-abuso: 5 por e-mail e 10 por IP a cada hora
  if (!(await counterOp(env, `emailcod:e:${await sha256Hex(e)}:${hora}`, { op: 'incr', limit: 5, ttl: 7200 })).ok) return 'muitas_requisicoes';
  if (!(await counterOp(env, `emailcod:ip:${ip}:${hora}`, { op: 'incr', limit: 10, ttl: 7200 })).ok) return 'muitas_requisicoes';
  const cod = codigo6();
  await env.KV.put(await chave(e, finalidade), JSON.stringify({ h: await sha256Hex(cod), t: 0 }), { expirationTtl: CODIGO_TTL_S });
  const r = await f('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Metchess', email: env.EMAIL_REMETENTE },
      to: [{ email: e }],
      subject: finalidade === 'recuperacao' ? `Recuperação de senha do Metchess: ${cod}` : `Seu código Metchess: ${cod}`,
      textContent: finalidade === 'recuperacao' ? `Seu código para recuperar a senha do Metchess é ${cod}.\n\nEle vale por 15 minutos. Se não foi você, ignore este e-mail.` : `Seu código para confirmar o e-mail no Metchess é ${cod}.\n\nEle vale por 15 minutos. Se não foi você, ignore este e-mail.`,
      htmlContent: finalidade === 'recuperacao' ? `<p>Use este código para recuperar sua senha do <b>Metchess</b>:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${cod}</p><p>Ele vale por 15 minutos. Se não foi você, ignore este e-mail.</p>` : `<p>Seu código para confirmar o e-mail no <b>Metchess</b>:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${cod}</p><p>Ele vale por 15 minutos. Se não foi você, ignore este e-mail.</p>`,
    }),
  }).catch(() => null);
  return r && r.ok ? null : 'email_falhou';
}

/** Confere o código (gasta uma tentativa; apaga quando acerta). */
export async function conferirCodigo(env: Env, email: string, cod: unknown, finalidade: FinalidadeCodigo = 'cadastro'): Promise<boolean> {
  if (typeof cod !== 'string' || !/^\d{6}$/.test(cod)) return false;
  const k = await chave(email, finalidade);
  const raw = await env.KV.get(k);
  if (!raw) return false;
  const rec = JSON.parse(raw) as { h: string; t: number };
  if (rec.t >= MAX_TENTATIVAS) return false;
  if (await safeEqual(rec.h, await sha256Hex(cod))) { await env.KV.delete(k); return true; }
  await env.KV.put(k, JSON.stringify({ ...rec, t: rec.t + 1 }), { expirationTtl: CODIGO_TTL_S });
  return false;
}
