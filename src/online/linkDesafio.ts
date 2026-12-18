/**
 * Desafio por link: quem cria o desafio manda um link; quem toca nele cai direto no convite (#/online?desafio=CÓDIGO).
 * No celular com o app, o link do site oferece "Abrir no app" (metchess://desafio/CÓDIGO).
 */
import { diasDoRitmo, type Ritmo } from './protocol';

/** Site do Metchess (Cloudflare Pages, mesmo app da web). */
export const SITE_METCHESS = 'https://metchess.pages.dev';
const PACOTE = 'com.cunhac.xadreztutor';
const CODIGO_RE = /^[A-Z2-9]{6}$/;

export function codigoValido(c: unknown): string | null {
  if (typeof c !== 'string') return null;
  const x = c.trim().toUpperCase();
  return CODIGO_RE.test(x) ? x : null;
}

export const linkDoDesafio = (codigo: string): string => `${SITE_METCHESS}/#/online?desafio=${encodeURIComponent(codigo)}`;
export const rotaDoDesafio = (codigo: string): string => `#/online?desafio=${encodeURIComponent(codigo)}`;

/** Link que abriu o app (metchess://desafio/ABC234 ou o link do site) → rota do convite; null se não for desafio. */
export function rotaDoLink(url: string): string | null {
  const nativo = /^metchess:\/\/desafio\/([^/?#]+)/i.exec(url);
  if (nativo) { const c = codigoValido(decodeURIComponent(nativo[1])); return c ? rotaDoDesafio(c) : null; }
  if (!url.startsWith(`${SITE_METCHESS}/`)) return null;
  const q = /[?&]desafio=([^&#]+)/.exec(url);
  const c = q ? codigoValido(decodeURIComponent(q[1])) : null;
  return c ? rotaDoDesafio(c) : null;
}

/** Abre o app no Android pelo navegador; sem o app, o Chrome volta para o site. */
export function intentDoApp(codigo: string): string {
  return `intent://desafio/${encodeURIComponent(codigo)}#Intent;scheme=metchess;package=${PACOTE};S.browser_fallback_url=${encodeURIComponent(linkDoDesafio(codigo))};end`;
}

/** "10 min", "3 min + 2 s por lance", "1 dia por lance". */
export function textoRitmo(r: string): string {
  const d = diasDoRitmo(r);
  if (d) return d === 1 ? '1 dia por lance' : `${d} dias por lance`;
  const m = /^(\d+)\+(\d+)$/.exec(r);
  if (!m) return r;
  return m[2] === '0' ? `${m[1]} min` : `${m[1]} min + ${m[2]} s por lance`;
}

/** Texto que vai no WhatsApp etc. */
export function textoConvite(apelido: string, ritmo: Ritmo, valendo: boolean, codigo: string): string {
  return `${apelido} te desafiou no Metchess! Partida de ${textoRitmo(ritmo)}${valendo ? ', valendo rating' : ', amistosa'}. Toque para jogar: ${linkDoDesafio(codigo)} (ou use o código ${codigo} em Jogar online). O convite vale por 1 hora.`;
}

/** "Partida de 10 min · amistosa". */
export const resumoConvite = (ritmo: Ritmo, valendo: boolean): string => `Partida de ${textoRitmo(ritmo)} · ${valendo ? 'valendo rating' : 'amistosa'}`;
