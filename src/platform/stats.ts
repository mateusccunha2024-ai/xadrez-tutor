// Estatísticas avançadas do Perfil (lógica pura sobre GameSummary).
export interface GameStat {
  playedAt: number;
  result: number; // 1 vitória, 0.5 empate, 0 derrota
  opponentRating: number;
  color: 'w' | 'b';
  accuracy?: number;
}

export interface Wdl { v: number; e: number; d: number; n: number }
const wdl0 = (): Wdl => ({ v: 0, e: 0, d: 0, n: 0 });
function add(t: Wdl, result: number): void {
  t.n++;
  if (result === 1) t.v++; else if (result === 0.5) t.e++; else t.d++;
}
export const winRate = (t: Wdl): number => (t.n ? Math.round(((t.v + t.e / 2) / t.n) * 100) : 0);

/** Só partidas contra bot contam (amigo tem opponentRating 0 e nem é salvo). */
const real = (g: GameStat) => g.opponentRating > 0;

export function averageAccuracy(games: GameStat[]): number | null {
  const a = games.filter((g) => typeof g.accuracy === 'number' && Number.isFinite(g.accuracy));
  return a.length ? Math.round(a.reduce((s, g) => s + (g.accuracy as number), 0) / a.length) : null;
}

export function byColor(games: GameStat[]): { w: Wdl; b: Wdl } {
  const out = { w: wdl0(), b: wdl0() };
  for (const g of games.filter(real)) add(out[g.color], g.result);
  return out;
}

export const LEVEL_BANDS = [
  { id: 'ate899', nome: 'Até 899', max: 899 },
  { id: '900', nome: '900 a 1299', max: 1299 },
  { id: '1300', nome: '1300 a 1699', max: 1699 },
  { id: '1700', nome: '1700 ou mais', max: Infinity },
] as const;

export function byLevel(games: GameStat[]): { nome: string; t: Wdl }[] {
  const out = LEVEL_BANDS.map((b) => ({ nome: b.nome, t: wdl0() }));
  for (const g of games.filter(real)) add(out[LEVEL_BANDS.findIndex((b) => g.opponentRating <= b.max)].t, g.result);
  return out;
}

export const DAY_PARTS = ['Madrugada (0h–5h)', 'Manhã (6h–11h)', 'Tarde (12h–17h)', 'Noite (18h–23h)'] as const;

export function byHour(games: GameStat[]): { nome: string; t: Wdl }[] {
  const out = DAY_PARTS.map((nome) => ({ nome, t: wdl0() }));
  for (const g of games.filter(real)) add(out[Math.floor(new Date(g.playedAt).getHours() / 6)].t, g.result);
  return out;
}

export interface MonthSummary { n: number; taxa: number; precisao: number | null }
export function monthSummary(games: GameStat[], year: number, month: number): MonthSummary {
  const g = games.filter((x) => { const d = new Date(x.playedAt); return real(x) && d.getFullYear() === year && d.getMonth() === month; });
  const t = wdl0();
  for (const x of g) add(t, x.result);
  return { n: t.n, taxa: winRate(t), precisao: averageAccuracy(g) };
}

/** Mês atual contra o anterior. */
export function monthCompare(games: GameStat[], now: Date = new Date()): { atual: MonthSummary; anterior: MonthSummary } {
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return {
    atual: monthSummary(games, now.getFullYear(), now.getMonth()),
    anterior: monthSummary(games, prev.getFullYear(), prev.getMonth()),
  };
}

/** Evolução do rating: primeiro e último ponto da série (já calculada por ratingSeries). */
export function ratingChange(series: { rating: number }[]): { de: number; para: number; delta: number } | null {
  if (series.length < 2) return null;
  const de = series[0].rating, para = series[series.length - 1].rating;
  return { de, para, delta: para - de };
}
