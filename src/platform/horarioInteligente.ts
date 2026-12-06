// Lembrete inteligente: aprende (só no aparelho) a que horas o aluno costuma abrir o app e sugere/ajusta o horário do lembrete.
import type { Lembrete } from './settings';

export const CHAVE_USO = 'xt.usoHoras';
export const CHAVE_LIGADO = 'xt.lembreteInteligente';
export interface Mem { getItem(k: string): string | null; setItem(k: string, v: string): void }

const MIN_AMOSTRAS = 5;
const MAX_HIST = 80;
const JANELA_MIN = 90;          // largura da faixa de horário que conta como "costuma abrir"
const ANTECEDENCIA_MIN = 10;    // o lembrete chega um pouco antes do horário habitual
const DIAS_VALIDOS = 45;
const DIA_MS = 86_400_000;

export interface Sugestao { hora: number; minuto: number; amostras: number }

const minutoDoDia = (t: number): number => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const difCircular = (a: number, b: number): number => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

/** Guarda a abertura, no máximo uma por 30 min, até MAX_HIST registros. Devolve nova lista. */
export function registrar(hist: number[], agora: number, intervaloMs = 30 * 60_000): number[] {
  const ult = hist[hist.length - 1];
  if (ult !== undefined && agora - ult < intervaloMs) return hist;
  return [...hist, agora].slice(-MAX_HIST);
}

/** Horário habitual: faixa de 90 min com mais aberturas recentes (madrugada ignorada). Null = ainda sem rotina clara. */
export function sugerirHorario(hist: number[], agora = Date.now()): Sugestao | null {
  const uteis = hist
    .filter((t) => agora - t <= DIAS_VALIDOS * DIA_MS && t <= agora + DIA_MS)
    .map((t) => ({ m: minutoDoDia(t), w: Math.pow(0.5, Math.max(0, agora - t) / DIA_MS / 21) }))
    .filter((x) => x.m >= 6 * 60); // 00:00-05:59 não vira lembrete
  if (uteis.length < MIN_AMOSTRAS) return null;
  const total = uteis.reduce((s, x) => s + x.w, 0);
  let melhor: { ini: number; peso: number } | null = null;
  for (let ini = 6 * 60; ini < 1440; ini += 15) {
    const peso = uteis.filter((x) => (x.m - ini + 1440) % 1440 < JANELA_MIN).reduce((s, x) => s + x.w, 0);
    if (!melhor || peso > melhor.peso + 1e-9) melhor = { ini, peso };
  }
  if (!melhor || melhor.peso < total * 0.4) return null; // horários espalhados demais
  const dentro = uteis.filter((x) => (x.m - melhor!.ini + 1440) % 1440 < JANELA_MIN);
  const media = dentro.reduce((s, x) => s + ((x.m - melhor!.ini + 1440) % 1440) * x.w, 0) / dentro.reduce((s, x) => s + x.w, 0);
  let alvo = Math.round((melhor.ini + media - ANTECEDENCIA_MIN) / 5) * 5;
  alvo = Math.max(6 * 60, Math.min(22 * 60, ((alvo % 1440) + 1440) % 1440));
  return { hora: Math.floor(alvo / 60), minuto: alvo % 60, amostras: dentro.length };
}

/** Só troca o horário se a diferença for de 30 min ou mais (evita mexer o tempo todo). */
export function horarioAjustado(atual: Pick<Lembrete, 'hora' | 'minuto'>, sug: Sugestao | null): { hora: number; minuto: number } | null {
  if (!sug) return null;
  return difCircular(atual.hora * 60 + atual.minuto, sug.hora * 60 + sug.minuto) >= 30 ? { hora: sug.hora, minuto: sug.minuto } : null;
}

export function lerHist(m: Mem): number[] {
  try {
    const j = JSON.parse(m.getItem(CHAVE_USO) ?? '[]') as unknown;
    return Array.isArray(j) ? j.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(-MAX_HIST) : [];
  } catch { return []; }
}
export function registrarAbertura(m: Mem, agora = Date.now()): void {
  try { const h = lerHist(m); const n = registrar(h, agora); if (n !== h) m.setItem(CHAVE_USO, JSON.stringify(n)); } catch { /* sem storage */ }
}
export const inteligenteLigado = (m: Mem): boolean => { try { return m.getItem(CHAVE_LIGADO) === '1'; } catch { return false; } };
export function salvarInteligente(m: Mem, v: boolean): void { try { m.setItem(CHAVE_LIGADO, v ? '1' : '0'); } catch { /* sem storage */ } }

export function textoSugestao(s: Sugestao): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(s.hora)}:${p(s.minuto)}`;
}

/** Ao abrir o app: registra o uso e, com o modo ligado e lembrete ativo, devolve o novo horário (ou null para manter). */
export function ajusteAoAbrir(m: Mem, atual: Lembrete, agora = Date.now()): { hora: number; minuto: number } | null {
  registrarAbertura(m, agora);
  if (!atual.ativo || !inteligenteLigado(m)) return null;
  return horarioAjustado(atual, sugerirHorario(lerHist(m), agora));
}
