// Estados do mascote Clever Hans e escolha do estado a partir da fala. Lógica pura (testável).
import type { TipoFala } from '../coach/types';

/** Expressões antigas (compatibilidade com as telas que passam `mood`). */
export type Expression = 'neutro' | 'feliz' | 'pensando' | 'alerta';

export type EstadoMascote = 'parado' | 'falando' | 'pensando' | 'comemorando' | 'preocupado' | 'apontando';

export const ESTADOS: EstadoMascote[] = ['parado', 'falando', 'pensando', 'comemorando', 'preocupado', 'apontando'];

/** Estado "de repouso" de cada expressão antiga (uso direto do Mascot, sem fala). */
export function estadoDeExpressao(e: Expression): EstadoMascote {
  if (e === 'pensando') return 'pensando';
  if (e === 'alerta') return 'preocupado';
  return 'parado';
}

/** Casa citada no texto: "e4", ou destino de um lance em notação portuguesa ("Cf3+", "Txa8#"). */
const CASA = /(^|[^A-Za-z0-9])([a-h][1-8])(?![A-Za-z0-9])/g;
const LANCE = /(^|[^A-Za-z0-9])[CTDRB]x?([a-h][1-8])[+#]?(?![A-Za-z0-9])/g;

/** Casas citadas na fala (sem repetir, na ordem em que aparecem). */
export function casasCitadas(texto: string): string[] {
  const achados: { i: number; casa: string }[] = [];
  for (const re of [CASA, LANCE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(texto))) {
      achados.push({ i: m.index + m[1].length, casa: m[2] });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  achados.sort((a, b) => a.i - b.i);
  return [...new Set(achados.map((a) => a.casa))];
}

export interface Trecho { texto: string; casa?: string }

/** Divide o texto em trechos; as casas soltas ("e4") viram trechos com `casa` (para destacar/tocar). */
export function dividirCasas(texto: string): Trecho[] {
  const out: Trecho[] = [];
  let pos = 0;
  CASA.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CASA.exec(texto))) {
    const ini = m.index + m[1].length;
    if (ini > pos) out.push({ texto: texto.slice(pos, ini) });
    out.push({ texto: m[2], casa: m[2] });
    pos = ini + m[2].length;
  }
  if (pos < texto.length) out.push({ texto: texto.slice(pos) });
  return out;
}

/** Quando a tela não informa o tipo da fala, tenta adivinhar pelo texto (só casos óbvios). */
export function tipoDaFala(texto: string): TipoFala | undefined {
  const t = texto.trim();
  if (/^(isso( mesmo)?|exato|acertou|excelente|muito bem|primoroso|certo|parabéns)\b/i.test(t)) return 'acerto';
  if (/^(não foi|errou|eita|opa)\b/i.test(t)) return 'erro';
  if (/\?\s*$/.test(t)) return 'pergunta';
  return undefined;
}

export interface EntradaEstado {
  tipo?: TipoFala;
  mood?: Expression;
  thinking?: boolean;
  /** O texto ainda está aparecendo. */
  digitando?: boolean;
  /** A fala cita casas do tabuleiro. */
  temCasas?: boolean;
  texto?: string;
}

/**
 * Escolhe o estado do mascote:
 * pensando (carregando) > acerto/elogio = comemorando > erro = preocupado > pergunta/checagem = pensando >
 * dica = apontando > explicação = apontando (se cita casas) ou falando (enquanto o texto aparece) ou parado.
 */
export function escolherEstado(e: EntradaEstado): EstadoMascote {
  if (e.thinking) return 'pensando';
  let tipo = e.tipo;
  if (!tipo && (!e.mood || e.mood === 'neutro') && e.texto) tipo = tipoDaFala(e.texto);
  switch (tipo) {
    case 'acerto':
    case 'elogio':
      return 'comemorando';
    case 'erro':
      return 'preocupado';
    case 'pergunta':
    case 'checagem':
      return 'pensando';
    case 'dica':
      return 'apontando';
    case 'observar':
    case 'porque':
    case 'regra':
      return e.temCasas ? 'apontando' : e.digitando ? 'falando' : 'parado';
    default:
      break;
  }
  if (e.mood === 'feliz') return 'comemorando';
  if (e.mood === 'alerta') return 'preocupado';
  if (e.mood === 'pensando') return 'pensando';
  if (e.temCasas) return 'apontando';
  return e.digitando ? 'falando' : 'parado';
}

/** Posições (nº de caracteres) em que o texto "cresce": o fim de cada palavra. */
export function cortesDigitacao(texto: string): number[] {
  const cortes: number[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) cortes.push(m.index + m[0].length);
  return cortes;
}

/** Tempo entre palavras: ~48 ms, mas o texto inteiro nunca passa de ~4 s. */
export function intervaloDigitacao(palavras: number): number {
  if (palavras <= 0) return 0;
  return Math.max(16, Math.min(48, Math.floor(4000 / palavras)));
}
