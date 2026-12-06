import { sha256Hex } from '../util';

const FORMATO = /^[\p{L}\p{N}][\p{L}\p{N}_.-]{2,15}$/u;

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

/** minúsculas, sem acento, símbolos "leet" trocados por letras, só letras/números. */
export function normalizar(s: string): string {
  const base = s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let out = '';
  for (const ch of base) out += LEET[ch] ?? ch;
  return out.replace(/[^\p{L}]/gu, '');
}

// Termos ofensivos (PT-BR e EN) achados em qualquer parte do apelido.
const PARTES = [
  'porra', 'caralho', 'putaria', 'putinha', 'putao', 'viado', 'veado', 'buceta', 'bucetinha', 'merda', 'cuzao', 'cuzinho', 'arrombado',
  'fodase', 'foder', 'fodido', 'otario', 'idiota', 'imbecil', 'retardado', 'estupro', 'estuprador', 'pedofilo', 'pedofilia',
  'crioulo', 'nazista', 'hitler', 'nigger', 'nigga', 'faggot', 'fagot', 'retard', 'rapist', 'bitch', 'fuck',
  'shit', 'cunt', 'whore', 'slut', 'pussy', 'cocaina', 'suicid', 'cacete', 'piroca', 'punheta', 'xoxota', 'prostituta',
];
// Palavras curtas: só quando o apelido inteiro é ela (evita falsos positivos como "cubo").
const EXATAS = ['cu', 'puta', 'nazi', 'dick', 'pau', 'fdp', 'pqp', 'vsf', 'tnc', 'vtnc', 'xana', 'rola', 'pnc', 'cuzao', 'sex', 'sexo', 'porn', 'porno'];
// Nomes que fingem ser do sistema.
const RESERVADAS = ['admin', 'administrador', 'moderador', 'suporte', 'cleverhans', 'clever', 'stockfish', 'sistema', 'oficial', 'chesscom', 'lichess'];

/** chat=true: no chat "kkkk" é risada, então só os apelidos barram "kkk". */
export function ofensivo(apelido: string, chat = false): boolean {
  if (!chat && normalizar(apelido).includes('kkk')) return true;
  const n = normalizar(apelido).replace(/(.)\1{2,}/gu, '$1$1');
  const colapsado = n.replace(/(.)\1+/gu, '$1');
  if (EXATAS.includes(n) || EXATAS.includes(colapsado)) return true;
  return PARTES.some((p) => n.includes(p) || colapsado.includes(p.replace(/(.)\1+/gu, '$1')));
}

export function reservado(apelido: string): boolean {
  const n = normalizar(apelido);
  return RESERVADAS.some((r) => n === r || n.startsWith(r));
}

/** Chave de unicidade: sem acento, minúscula e sem separadores (Mestre_1 = mestre1 = MESTRE.1). */
export function chaveApelido(apelido: string): string {
  return apelido.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[_.-]/gu, '');
}

/** O id interno da conta é derivado da chave: dois apelidos iguais nunca coexistem (o Durable Object é o mesmo). */
export async function idDaConta(apelido: string): Promise<string> {
  return (await sha256Hex(`conta|${chaveApelido(apelido)}`)).slice(0, 16);
}

export type ApelidoCheck = { ok: true; apelido: string } | { ok: false; codigo: 'apelido_invalido' | 'apelido_ofensivo' };

export function validarApelido(v: unknown): ApelidoCheck {
  if (typeof v !== 'string') return { ok: false, codigo: 'apelido_invalido' };
  const apelido = v.trim().normalize('NFC');
  if (!FORMATO.test(apelido) || /[_.-]{2}/u.test(apelido) || /[_.-]$/u.test(apelido)) return { ok: false, codigo: 'apelido_invalido' };
  if (ofensivo(apelido) || reservado(apelido)) return { ok: false, codigo: 'apelido_ofensivo' };
  return { ok: true, apelido };
}
