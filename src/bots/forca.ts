// Força dos bots: UM modelo para Liga, personalidades, níveis do Stockfish e Escola.
//
// A curva `forcaDoRating` dá os parâmetros-padrão de um rating (100–3200). Quem tem perfil próprio
// (personalidade, nível do Stockfish) passa `ajustes`, e cada valor informado vale de verdade:
//   • para o MOTOR: `depth`, `movetimeMs`, `skill` e `multiPv` (quantas linhas ele devolve);
//   • para a ESCOLHA do lance: `tolerancia`, `distracao` e o estilo (`pesos`).
// Com mais de uma linha (multiPv > 1) o bot escolhe como gente: só considera lances até `tolerancia` cp
// piores que o melhor, sorteia entre eles (pesando a avaliação e o estilo) e, com chance `distracao`,
// comete um deslize PLAUSÍVEL (um lance que o iniciante acharia bonito: captura, xeque, peça solta),
// nunca pior que `erroMax`. Só os ratings mais baixos têm uma pequena chance de lance qualquer (`acaso`).
// Com multiPv = 1 o próprio Stockfish (Skill Level, profundidade e tempo) escolhe.
// Os ratings são estimativas até a validação em partidas reais (ver docs/BOTS.md).
import { Chess } from 'chess.js';
import { LEVELS } from '../chess/levels';
import type { Personalidade, Pesos } from './personalities';

export interface ForcaBot {
  /** Linhas pedidas ao motor; 1 = o Stockfish escolhe sozinho. */
  multiPv: number;
  depth: number;
  movetimeMs: number;
  /** Skill Level do Stockfish (0–20). */
  skill: number;
  /** Só entram na escolha lances até tantos cp piores que o melhor. */
  tolerancia: number;
  /** Temperatura do sorteio (cp) dentro da janela; 0 = sempre a melhor nota. */
  temperatura: number;
  /** Chance de um deslize plausível (0–1). */
  distracao: number;
  /** O deslize nunca custa mais que isto (cp). */
  erroMax: number;
  /** Chance de um lance legal qualquer (0–1): só nos ratings mais baixos. */
  acaso: number;
}

/** Valores que um perfil (personalidade, nível) impõe no lugar dos da curva. */
export type AjustesBot = Partial<Pick<ForcaBot, 'multiPv' | 'depth' | 'movetimeMs' | 'skill' | 'tolerancia' | 'distracao'>>;

export const RATING_MIN = 100;
export const RATING_MAX = 3200;
/** Até este rating o bot escolhe o lance; acima, o Stockfish limitado escolhe. */
export const RATING_HUMANO = 1800;
const TODAS_AS_LINHAS = 40;

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const arred = (v: number, casas = 3) => Math.round(v * 10 ** casas) / 10 ** casas;

export function forcaDoRating(rating: number): ForcaBot {
  const r = lim(rating, RATING_MIN, RATING_MAX);
  if (r <= RATING_HUMANO) {
    const t = (r - RATING_MIN) / (RATING_HUMANO - RATING_MIN); // 0 → 1
    return {
      multiPv: Math.round(TODAS_AS_LINHAS - 30 * t),
      // profundidade curta basta para ver peça solta; leve para celular antigo
      depth: r < 700 ? 2 : r < 1300 ? 4 : 6,
      movetimeMs: Math.round(250 + 450 * t),
      skill: 20,
      tolerancia: Math.round(500 * (1 - t) ** 2 + 20),
      temperatura: Math.round(300 * (12 / 300) ** t),
      distracao: arred(0.32 * (1 - t) ** 2.2),
      erroMax: Math.round(900 * (1 - t) ** 1.6 + 120),
      acaso: r < 500 ? arred(0.05 * (1 - (r - RATING_MIN) / 400) ** 2) : 0,
    };
  }
  const t = (r - RATING_HUMANO) / (RATING_MAX - RATING_HUMANO); // 0 → 1
  return {
    multiPv: 1,
    depth: Math.round(8 + 14 * t),
    movetimeMs: Math.round(700 + 2300 * t), // continua de onde a curva humana parou (700 ms)
    skill: Math.round(10 + 10 * t),
    tolerancia: 0,
    temperatura: 0,
    distracao: 0,
    erroMax: 0,
    acaso: 0,
  };
}

/** Curva do rating com os ajustes do perfil por cima (cada ajuste informado é respeitado). */
export function forcaDoPerfil(rating: number, a: AjustesBot = {}): ForcaBot {
  const f = forcaDoRating(rating);
  const g: ForcaBot = { ...f };
  if (a.multiPv !== undefined) g.multiPv = Math.max(1, Math.round(a.multiPv));
  if (a.depth !== undefined) g.depth = Math.max(1, Math.round(a.depth));
  if (a.movetimeMs !== undefined) g.movetimeMs = Math.max(50, Math.round(a.movetimeMs));
  if (a.skill !== undefined) g.skill = lim(Math.round(a.skill), 0, 20);
  if (a.tolerancia !== undefined) {
    g.tolerancia = Math.max(0, a.tolerancia);
    // janela estreita = sorteio mais "frio": o perfil não pode sortear fora do que aceita
    g.temperatura = Math.max(6, Math.round(g.tolerancia / 3));
  }
  if (a.distracao !== undefined) {
    g.distracao = lim(a.distracao, 0, 1);
    if (g.distracao > 0 && g.erroMax === 0) g.erroMax = 150;
  }
  return g;
}

export interface LinhaForca { uci: string; scoreCp: number | null; mate: number | null }

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const cpDaLinha = (l: LinhaForca): number => (l.mate !== null ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : l.scoreCp ?? 0);

interface Descrita { uci: string; cp: number; nota: number; apelo: number }

/**
 * Nota do lance (avaliação + estilo da personalidade) e "apelo" para quem joga sem calcular.
 * Só mexe no tabuleiro quando precisa (há estilo, ou o lance entra num possível deslize).
 */
function descrever(tabuleiro: () => Chess, l: LinhaForca, pesos: Pesos | undefined, precisaApelo: boolean): Descrita {
  const cp = cpDaLinha(l);
  const base: Descrita = { uci: l.uci, cp, nota: cp, apelo: 1 };
  if (!pesos && !precisaApelo) return base;
  try {
    const c = tabuleiro();
    const m = c.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] });
    const xeque = c.inCheck();
    const seguro = !c.isAttacked(m.to, c.turn());
    c.undo();
    let b = 0;
    if (pesos) {
      if (m.captured) b += pesos.captura;
      if (m.captured && Math.abs((VALOR[m.captured] ?? 0) - (VALOR[m.piece] ?? 0)) <= 1) b += pesos.troca;
      if (xeque) b += pesos.xeque;
      if (seguro) b += pesos.seguranca;
      if (m.piece === 'p') b += pesos.peao;
    }
    // o deslize típico: capturar, dar xeque ou largar a peça numa casa atacada
    return { uci: l.uci, cp, nota: cp + b, apelo: 1 + (m.captured ? 2 : 0) + (xeque ? 1.5 : 0) + (seguro ? 0 : 1.5) };
  } catch { return base; }
}

function sorteio<T>(itens: readonly T[], pesos: readonly number[], rng: () => number): T {
  let x = rng() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < itens.length; i++) { x -= pesos[i]; if (x <= 0) return itens[i]; }
  return itens[itens.length - 1];
}

/**
 * Escolhe o lance entre as linhas do motor (ver o cabeçalho). `rng` devolve [0,1).
 */
export function escolherPorForca(fen: string, linhas: readonly LinhaForca[], legais: readonly string[], f: ForcaBot, pesos?: Pesos, rng: () => number = Math.random): string | null {
  if (legais.length > 0 && f.acaso > 0 && rng() < f.acaso) return legais[Math.min(legais.length - 1, Math.floor(rng() * legais.length))];
  const validas = linhas.filter((l) => legais.length === 0 || legais.includes(l.uci));
  if (validas.length === 0) return legais[0] ?? null;
  let tab: Chess | undefined; // um só tabuleiro para todas as linhas (lance e desfaz), criado só se preciso
  const tabuleiro = () => (tab ??= new Chess(fen));
  const cps = validas.map(cpDaLinha);
  const melhor = Math.max(...cps);
  // deslize plausível: não é o melhor lance, mas também não é um desastre sem sentido
  if (f.distracao > 0 && rng() < f.distracao) {
    const pool = validas.filter((_, i) => cps[i] < melhor && cps[i] >= melhor - f.erroMax).map((l) => descrever(tabuleiro, l, pesos, true));
    if (pool.length) return sorteio(pool, pool.map((d) => d.apelo), rng).uci;
  }
  const janela = validas.filter((_, i) => cps[i] >= melhor - f.tolerancia).map((l) => descrever(tabuleiro, l, pesos, false));
  const alvo = janela.length ? janela : validas.filter((_, i) => cps[i] === melhor).map((l) => descrever(tabuleiro, l, pesos, false));
  const topo = Math.max(...alvo.map((d) => d.nota));
  if (f.temperatura <= 0) return alvo[alvo.map((d) => d.nota).indexOf(topo)].uci;
  return sorteio(alvo, alvo.map((d) => Math.exp((d.nota - topo) / f.temperatura)), rng).uci;
}

/** Lances legais em UCI. */
export function lancesLegais(fen: string): string[] {
  return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
}

export interface MotorBot {
  analyze(fen: string, o: { depth?: number; movetimeMs?: number; skill?: number; multiPv?: number }): Promise<{ bestMove: string | null; scoreCp: number | null; mate: number | null; lines?: LinhaForca[] }>;
}

/** Tudo que define um adversário do motor: rating, estilo e ajustes próprios. */
export interface PerfilBot { rating: number; pesos?: Pesos; ajustes?: AjustesBot }

/** Perfil de uma personalidade (inclui a Liga e o Espelho): todos os seus parâmetros viram ajustes. */
export function perfilDaPersonalidade(p: Personalidade): PerfilBot {
  return { rating: p.rating, pesos: p.pesos, ajustes: { multiPv: p.multiPv, depth: p.depth, movetimeMs: p.movetimeMs, skill: p.skill, tolerancia: p.tolerancia, distracao: p.distracao } };
}

/**
 * Perfil de um nível do Stockfish (src/chess/levels.ts): o rating dá a curva de escolha e a profundidade,
 * o tempo e o Skill Level do próprio nível valem de verdade (por isso os 8 níveis diferem no motor).
 */
export function perfilDoNivel(nivel: number, rating: number): PerfilBot {
  const lv = LEVELS.find((l) => l.id === nivel);
  return { rating, ajustes: lv ? { depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill } : undefined };
}

/** Lance de um bot com o perfil dado, usando o motor. */
export async function lanceDoBot(motor: MotorBot, fen: string, bot: PerfilBot, rng: () => number = Math.random): Promise<string | null> {
  const f = forcaDoPerfil(bot.rating, bot.ajustes);
  const legais = lancesLegais(fen);
  if (legais.length === 0) return null;
  if (legais.length === 1) return legais[0];
  // o lance "qualquer" não precisa do motor
  if (f.acaso > 0 && rng() < f.acaso) return legais[Math.floor(rng() * legais.length)];
  const multiPv = Math.min(f.multiPv, legais.length);
  const r = await motor.analyze(fen, { depth: f.depth, movetimeMs: f.movetimeMs, skill: f.skill, multiPv });
  const linhas = r.lines ?? (r.bestMove ? [{ uci: r.bestMove, scoreCp: r.scoreCp, mate: r.mate }] : []);
  if (multiPv === 1 || linhas.length < 2) return r.bestMove && legais.includes(r.bestMove) ? r.bestMove : legais[0];
  return escolherPorForca(fen, linhas, legais, { ...f, acaso: 0 }, bot.pesos, rng) ?? r.bestMove;
}

/** Atalho: bot só com rating (e estilo, se houver). */
export function lanceComForca(motor: MotorBot, fen: string, rating: number, pesos?: Pesos, rng: () => number = Math.random, ajustes?: AjustesBot): Promise<string | null> {
  return lanceDoBot(motor, fen, { rating, pesos, ajustes }, rng);
}
