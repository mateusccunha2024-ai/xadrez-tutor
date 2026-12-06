import { ofensivo } from '../online/nick';
import { MAX_TEXTO } from './protocol';

// eslint-disable-next-line no-control-regex
const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/gu;

/** Limpa o texto do chat e mascara palavrões (mesmo dicionário dos apelidos). null = vazio ou grande demais. */
export function limparTexto(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.normalize('NFC').replace(CONTROLE, '').replace(/[ \t]+/gu, ' ').replace(/\n{3,}/gu, '\n\n').trim();
  if (!t || [...t].length > MAX_TEXTO) return null;
  return mascarar(t);
}

/** Troca cada palavra ofensiva por asteriscos (também detecta "p0rr4", "m e r d a" não: só palavras inteiras). */
export function mascarar(t: string): string {
  return t.replace(/[\p{L}\p{N}@$!]+/gu, (w) => (w.length >= 2 && ofensivo(w, true) ? '*'.repeat(w.length) : w));
}

/** Nome de grupo: 1–40 caracteres, sem palavrão. */
export function nomeGrupoValido(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.normalize('NFC').replace(CONTROLE, '').replace(/\s+/gu, ' ').trim();
  if (!t || [...t].length > max) return null;
  if (ofensivo(t.replace(/[^\p{L}\p{N}]/gu, '')) || mascarar(t) !== t) return null;
  return t;
}
