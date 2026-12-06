// Escola, Fase H2: método de estudo. Lógica pura (sem DOM e sem motor): plano diário, repetição espaçada,
// provas, visualização, "jogue como o mestre", radar por área e análise da partida (motor injetado).
import { Chess } from 'chess.js';
import { AREAS, NIVEIS, PARTIDAS_MESTRE, type Area, type Exercicio, type NivelCurriculo } from '../../content/escola';
import { dueItems, newItem, review, type TrainingItem } from '../../progress/srs';
import { errorRate, record, weakestThemes, type ThemeStats } from '../../progress/weakness';
import type { KV } from './logic';

export const METODO_KEY = 'xt.escola.metodo';
const DAY_MS = 86_400_000;

/* ---------- estado guardado no aparelho ---------- */
export interface MetodoEstado {
  /** Acertos/erros por tema (`t:tema`) e por área (`a:area`), com decaimento. */
  stats: Record<string, ThemeStats>;
  /** Fila de repetição espaçada. */
  srs: TrainingItem[];
  /** Lição do currículo → melhor número de acertos nos exercícios. */
  licoes: Record<string, number>;
  /** Nível → melhor resultado da prova (0–100). */
  provas: Record<string, number>;
  /** Nível → prova aprovada (guardado à parte para não perder quem passou com a regra antiga de 70%). */
  passou: Record<string, boolean>;
  /** Partida do mestre → melhor pontuação (0–100). */
  mestre: Record<string, number>;
  /** Posição da revisão → acertos seguidos (3 = dominada). */
  seq: Record<string, number>;
  /** Exercícios feitos no dia (d = índice do dia, n = quantidade). */
  hoje: { d: number; n: number };
}
export const estadoVazio = (): MetodoEstado => ({ stats: {}, srs: [], licoes: {}, provas: {}, passou: {}, mestre: {}, seq: {}, hoje: { d: -1, n: 0 } });

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const numMap = (v: unknown, max: number): Record<string, number> => {
  const out: Record<string, number> = {};
  if (isObj(v)) for (const [k, x] of Object.entries(v)) if (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max) out[k] = x;
  return out;
};

export function parseMetodo(raw: string | null): MetodoEstado {
  const e = estadoVazio();
  if (!raw) return e;
  try {
    const o = JSON.parse(raw) as unknown;
    if (!isObj(o)) return e;
    if (isObj(o.stats)) {
      for (const [k, s] of Object.entries(o.stats)) {
        if (isObj(s) && typeof s.acertos === 'number' && typeof s.erros === 'number' && typeof s.atualizadoEm === 'number') e.stats[k] = { acertos: s.acertos, erros: s.erros, atualizadoEm: s.atualizadoEm };
      }
    }
    if (Array.isArray(o.srs)) {
      for (const i of o.srs) {
        if (isObj(i) && typeof i.id === 'string' && typeof i.fen === 'string' && typeof i.bestMove === 'string' && typeof i.theme === 'string' && typeof i.due === 'number') {
          e.srs.push({ id: i.id, fen: i.fen, bestMove: i.bestMove, theme: i.theme, stage: typeof i.stage === 'number' ? i.stage : 0, due: i.due, criadoEm: typeof i.criadoEm === 'number' ? i.criadoEm : i.due, lapses: typeof i.lapses === 'number' ? i.lapses : 0, lastReviewed: typeof i.lastReviewed === 'number' ? i.lastReviewed : undefined });
        }
      }
    }
    e.licoes = numMap(o.licoes, 100); e.provas = numMap(o.provas, 100); e.mestre = numMap(o.mestre, 100); e.seq = numMap(o.seq, 1000);
    if (isObj(o.passou)) { for (const [k, v] of Object.entries(o.passou)) if (v === true) e.passou[k] = true; }
    else for (const [k, v] of Object.entries(e.provas)) if (v >= PROVA_MIN_ANTIGO * 100) e.passou[k] = true; // migração: quem passou com 70% continua aprovado
    if (isObj(o.hoje) && typeof o.hoje.d === 'number' && typeof o.hoje.n === 'number') e.hoje = { d: o.hoje.d, n: Math.max(0, o.hoje.n) };
    return e;
  } catch { return estadoVazio(); }
}
export const loadMetodo = (s: KV): MetodoEstado => { try { return parseMetodo(s.getItem(METODO_KEY)); } catch { return estadoVazio(); } };
export function saveMetodo(s: KV, e: MetodoEstado): void { try { s.setItem(METODO_KEY, JSON.stringify(e)); } catch { /* sem armazenamento */ } }

/* ---------- utilidades ---------- */
export function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}
export const dayIndex = (now: number): number => Math.floor(now / DAY_MS);

export function sanParaUci(fen: string, san: string): string | null {
  try { const m = new Chess(fen).move(san); return `${m.from}${m.to}${m.promotion ?? ''}`; } catch { return null; }
}
export function uciParaSan(fen: string, uci: string): string | null {
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return null; }
}

const todosExercicios = (): Exercicio[] => NIVEIS.flatMap((n) => n.licoes.flatMap((l) => l.exercicios));
let temaArea: Map<string, Area> | null = null;
export function areaDoTema(tema: string): Area {
  if (tema.startsWith('erro-')) { const a = tema.slice(5) as Area; return AREAS.some((x) => x.id === a) ? a : 'tatica'; }
  temaArea ??= new Map(todosExercicios().map((x) => [x.tema, x.area]));
  return temaArea.get(tema) ?? 'tatica';
}

/* ---------- registro de resultados e repetição espaçada ---------- */
/** Acertos seguidos para uma posição ser "dominada". */
export const DOMINADO_SEQ = 3;
export const META_DIA = 5;

/** Posição errada numa lição: volta em 1 dia e depois 3, 7 e 21 (cada acerto avança um degrau). */
export function agendarErro(src: { id: string; fen: string; bestMove: string; theme: string }, now: number): TrainingItem {
  return review(newItem(src, now), true, now);
}
export const dominada = (e: MetodoEstado, id: string): boolean => (e.seq[id] ?? 0) >= DOMINADO_SEQ;
export const contarDominadas = (e: MetodoEstado): number => e.srs.filter((i) => dominada(e, i.id)).length;
/** Posições da fila que vencem hoje (inclui atrasadas). */
/** Marcador de item da fila que é uma lição de cálculo (não um lance no tabuleiro). */
export const CALC_MARCA = 'calc';
/** Ids das lições de cálculo com revisão vencida. */
export const calculosVencidos = (e: MetodoEstado, now: number): string[] =>
  dueItems(e.srs.filter((i) => i.bestMove === CALC_MARCA), now, 20).map((i) => i.id.replace(/^calc-/, ''));
/** Posições do nível que entraram na revisão e quantas já estão dominadas. */
export function dominadasDoNivel(e: MetodoEstado, nivel: NivelCurriculo): { dominadas: number; total: number } {
  const ids = new Set(nivel.licoes.flatMap((l) => l.exercicios.map((x) => x.id)));
  const itens = e.srs.filter((i) => ids.has(i.id));
  return { dominadas: itens.filter((i) => dominada(e, i.id)).length, total: itens.length };
}
export const revisoesDeHoje = (e: MetodoEstado, now: number): number => dueItems(e.srs, now).length;
export const feitosHoje = (e: MetodoEstado, now: number): number => (e.hoje.d === dayIndex(now) ? e.hoje.n : 0);

export function registrarResultado(e: MetodoEstado, ex: Exercicio, correto: boolean, now: number): MetodoEstado {
  let stats = record(e.stats, `t:${ex.tema}`, correto, now);
  stats = record(stats, `a:${ex.area}`, correto, now);
  const idx = e.srs.findIndex((i) => i.id === ex.id);
  let srs = e.srs;
  if (idx >= 0) srs = e.srs.map((i, k) => (k === idx ? review(i, correto, now) : i));
  else if (!correto && ex.id.startsWith('calc-')) {
    // lição de cálculo: a resposta vem depois da linha, então guarda um marcador e a revisão abre a lição de novo
    srs = [...srs, agendarErro({ id: ex.id, fen: ex.fen, bestMove: CALC_MARCA, theme: ex.tema }, now)];
  } else if (!correto) {
    const uci = sanParaUci(ex.fen, ex.solucao[0]);
    if (uci) srs = [...srs, agendarErro({ id: ex.id, fen: ex.fen, bestMove: uci, theme: ex.tema }, now)];
  }
  const seq = { ...e.seq };
  if (srs.some((i) => i.id === ex.id)) seq[ex.id] = correto ? (e.seq[ex.id] ?? 0) + 1 : 0;
  return { ...e, stats, srs, seq, hoje: { d: dayIndex(now), n: feitosHoje(e, now) + 1 } };
}

/** Adiciona exercícios (ex.: gerados de uma partida perdida) à fila, vencendo já. */
export function adicionarAoSrs(e: MetodoEstado, exs: Exercicio[], now: number): MetodoEstado {
  let srs = e.srs;
  for (const ex of exs) {
    if (srs.some((i) => i.id === ex.id)) continue;
    const uci = sanParaUci(ex.fen, ex.solucao[0]);
    if (uci) srs = [...srs, newItem({ id: ex.id, fen: ex.fen, bestMove: uci, theme: ex.tema }, now)];
  }
  return { ...e, srs };
}

/** Item da fila como exercício de um lance. */
export function itemComoExercicio(i: TrainingItem): Exercicio | null {
  const san = uciParaSan(i.fen, i.bestMove);
  return san ? { id: i.id, fen: i.fen, solucao: [san], tema: i.theme, area: areaDoTema(i.theme) } : null;
}
export const revisoesVencidas = (e: MetodoEstado, now: number, limite = 10): Exercicio[] =>
  dueItems(e.srs, now, limite).map(itemComoExercicio).filter((x): x is Exercicio => !!x);

/* ---------- conferência de lances ---------- */
const PT_PECA: Record<string, string> = { C: 'N', T: 'R', D: 'Q', R: 'K' };

/** Aceita SAN em inglês, SAN com letras em português (C, T, D, R) ou UCI (e2e4). Confere pela jogada. */
export function conferirLanceTexto(fen: string, texto: string, solucaoSan: string): boolean {
  const t = texto.trim().replace(/[x×:\-–]/g, (c) => (c === 'x' || c === '×' || c === ':' ? 'x' : '')).replace(/0/g, 'O');
  if (!t) return false;
  let alvo;
  try { alvo = new Chess(fen).move(solucaoSan); } catch { return false; }
  const cands = new Set<string>([t]);
  if (/^[CTDRB]/.test(t)) cands.add((PT_PECA[t[0]] ?? t[0]) + t.slice(1));
  const uci = t.replace(/x/g, '');
  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) cands.add(uci.toLowerCase());
  for (const c of cands) {
    const g = new Chess(fen);
    try {
      const m = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(c) ? g.move({ from: c.slice(0, 2), to: c.slice(2, 4), promotion: c[4] }) : g.move(c);
      if (m.from === alvo.from && m.to === alvo.to && (m.promotion ?? '') === (alvo.promotion ?? '')) return true;
    } catch { /* tenta o próximo */ }
  }
  return false;
}

/** O lance do aluno resolve o passo? No último lance de um "mate em N", qualquer lance que dê mate vale. */
export function lanceResolve(ex: Exercicio, passo: number, from: string, to: string, promotion: string | undefined, fenAtual: string): boolean {
  const esperado = ex.solucao[passo];
  if (!esperado) return false;
  try {
    const e = new Chess(fenAtual).move(esperado);
    if (e.from === from && e.to === to && (e.promotion ?? '') === (promotion ?? '')) return true;
    if (/^mate\d$/.test(ex.tema) && ex.solucao.length - passo === 1) { const g = new Chess(fenAtual); g.move({ from, to, promotion }); return g.isCheckmate(); }
  } catch { /* lance ilegal */ }
  return false;
}

/* ---------- exercícios por tema e provas ---------- */
export function exerciciosDoTema(tema: string, ateNivel: number, n: number, seed: number): Exercicio[] {
  const pool: { ex: Exercicio; nivel: number }[] = NIVEIS.filter((x) => x.n <= ateNivel).flatMap((x) => x.licoes.flatMap((l) => l.exercicios.map((ex) => ({ ex, nivel: x.n }))));
  const area = areaDoTema(tema);
  const ordena = (a: { ex: Exercicio }[]) => [...a].sort((p, q) => hash(p.ex.id + seed) - hash(q.ex.id + seed) || p.ex.id.localeCompare(q.ex.id));
  const mesmos = ordena(pool.filter((p) => p.ex.tema === tema));
  const resto = ordena(pool.filter((p) => p.ex.tema !== tema && p.ex.area === area));
  return [...mesmos, ...resto].slice(0, n).map((p) => p.ex);
}

export const PROVA_MIN = 0.8;
/** Regra anterior (70%): só usada para manter aprovações já conquistadas. */
export const PROVA_MIN_ANTIGO = 0.7;
/** Nível com prova aprovada (inclui aprovações antigas de 70%). */
export const provaPassou = (e: MetodoEstado, n: number): boolean => e.passou[String(n)] === true || (e.provas[String(n)] ?? 0) >= PROVA_MIN * 100;
/** Guarda o resultado da prova: melhor nota e aprovação. */
export const registrarProva = (e: MetodoEstado, n: number, pct: number): MetodoEstado => ({ ...e, provas: { ...e.provas, [String(n)]: Math.max(e.provas[String(n)] ?? 0, pct) }, passou: pct >= PROVA_MIN * 100 - 1e-9 ? { ...e.passou, [String(n)]: true } : e.passou });
/** Prova de passagem: os 2 exercícios mais difíceis de cada lição do nível. */
export const provaDoNivel = (nivel: NivelCurriculo): Exercicio[] => nivel.licoes.flatMap((l) => l.exercicios.slice(-2));
export const aprovado = (acertos: number, total: number): boolean => total > 0 && acertos / total >= PROVA_MIN;

/** Nível liberado: o 1 sempre; os outros depois de concluir a prova do anterior (ou todas as lições dele). */
export function nivelLiberado(e: MetodoEstado, n: number): boolean {
  if (n <= 1) return true;
  const ant = NIVEIS.find((x) => x.n === n - 1);
  if (!ant) return false;
  return provaPassou(e, ant.n);
}
export const nivelAtual = (e: MetodoEstado): number => {
  let atual = 1;
  for (const n of NIVEIS) { if (nivelLiberado(e, n.n)) atual = n.n; else break; }
  return atual;
};
export const licaoConcluida = (e: MetodoEstado, id: string): boolean => (e.licoes[id] ?? -1) >= 0;
export function proximaLicao(e: MetodoEstado): { nivel: number; id: string; titulo: string } | null {
  for (const n of NIVEIS) {
    if (!nivelLiberado(e, n.n)) break;
    for (const l of n.licoes) if (!licaoConcluida(e, l.id)) return { nivel: n.n, id: l.id, titulo: l.titulo };
  }
  return null;
}

/* ---------- plano diário ---------- */
export type PlanoTipo = 'revisao' | 'treino' | 'licao' | 'visualizacao' | 'mestre' | 'partida';
export interface PlanoItem { tipo: PlanoTipo; titulo: string; minutos: number; tema?: string; area?: Area; ref?: string }

export const nomeTema = (tema: string): string => TEMA_NOME[tema] ?? tema.replace(/^erro-/, 'Erros de ').replace(/-/g, ' ');
export const TEMA_NOME: Record<string, string> = {
  mate1: 'Mate em 1', mate2: 'Mate em 2', mate3: 'Mate em 3', mate4: 'Mate em 4', pecaSolta: 'Peça solta', trocaBoa: 'Troca vantajosa', garfo: 'Garfo',
  xeque: 'Xeque que ganha', dupla: 'Ameaça dupla', sacrificio: 'Sacrifício', calculo: 'Cálculo profundo', posicional: 'Lance posicional',
  finalPeoes: 'Final de peões', finalTorre: 'Final de torres', finais: 'Finais', defesa: 'Defesa precisa', abertura: 'Abertura e armadilhas', mestre: 'Lances de mestre',
};

/** Temas mais fracos (maior taxa de erro); sem dados, alterna os temas do nível pelo dia (determinístico). */
export function temasFracos(e: MetodoEstado, now: number, n: number, ateNivel: number): string[] {
  const so: Record<string, ThemeStats> = {};
  for (const [k, v] of Object.entries(e.stats)) if (k.startsWith('t:')) so[k.slice(2)] = v;
  const fracos = weakestThemes(so, n, now).filter((t) => errorRate(so[t], now) > 0.35);
  if (fracos.length >= n) return fracos;
  const base = [...new Set(NIVEIS.filter((x) => x.n <= ateNivel).flatMap((x) => x.licoes.flatMap((l) => l.exercicios.map((ex) => ex.tema))))].sort();
  const out = [...fracos];
  for (let i = 0; out.length < n && i < base.length * 2; i++) {
    const t = base[(dayIndex(now) + i) % base.length];
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

const ORCAMENTO: Record<15 | 30 | 60, { revisao: number; treino: number[]; licao: number; vis: number; mestre: number; partida: number }> = {
  15: { revisao: 4, treino: [6], licao: 0, vis: 3, mestre: 2, partida: 0 },
  30: { revisao: 6, treino: [10, 6], licao: 0, vis: 4, mestre: 4, partida: 0 },
  60: { revisao: 8, treino: [14, 10], licao: 12, vis: 6, mestre: 6, partida: 4 },
};

export function planoDiario(min: 15 | 30 | 60, e: MetodoEstado, now: number): PlanoItem[] {
  const orc = ORCAMENTO[min];
  const nivel = nivelAtual(e);
  const fracos = temasFracos(e, now, orc.treino.length, nivel);
  const vencidas = dueItems(e.srs, now).length;
  const itens: PlanoItem[] = [];
  let sobra = 0;
  if (vencidas > 0) itens.push({ tipo: 'revisao', titulo: `Revisar ${Math.min(vencidas, 10)} posição(ões) que você errou`, minutos: orc.revisao });
  else sobra += orc.revisao;
  orc.treino.forEach((m, i) => {
    const t = fracos[i];
    if (!t) { sobra += m; return; }
    itens.push({ tipo: 'treino', titulo: `Treinar: ${nomeTema(t)}`, minutos: m + (i === 0 ? sobra : 0), tema: t, area: areaDoTema(t) });
    if (i === 0) sobra = 0;
  });
  if (orc.licao) {
    const l = proximaLicao(e);
    if (l) itens.push({ tipo: 'licao', titulo: `Lição nova: ${l.titulo}`, minutos: orc.licao, ref: l.id });
    else sobra += orc.licao;
  }
  itens.push({ tipo: 'visualizacao', titulo: 'Visualização: memorize e jogue de olhos fechados', minutos: orc.vis });
  const mestres = PARTIDAS_MESTRE;
  const pm = mestres[dayIndex(now) % mestres.length];
  itens.push({ tipo: 'mestre', titulo: `Jogue como o mestre: ${pm?.titulo ?? 'partida clássica'}`, minutos: orc.mestre, ref: pm?.id });
  if (orc.partida) itens.push({ tipo: 'partida', titulo: 'Partida contra o bot do seu nível', minutos: orc.partida, ref: String(nivel) });
  // qualquer sobra vai para o primeiro item de treino (ou o primeiro item)
  const total = itens.reduce((a, b) => a + b.minutos, 0);
  const falta = min - total;
  if (falta !== 0) { const alvo = itens.find((x) => x.tipo === 'treino') ?? itens[0]; alvo.minutos += falta; }
  return itens;
}

/* ---------- radar por área ---------- */
export interface RadarPonto { area: Area; nome: string; valor: number; amostras: number }
export function radarAreas(e: MetodoEstado, now: number): RadarPonto[] {
  return AREAS.map((a) => {
    const s = e.stats[`a:${a.id}`];
    return { area: a.id, nome: a.nome, valor: Math.round((1 - errorRate(s, now)) * 100), amostras: s ? Math.round(s.acertos + s.erros) : 0 };
  });
}
/** Pontos "x,y" do polígono do radar (valor 0–100 no raio `r`), começando no topo e girando no sentido horário. */
export function radarPoligono(valores: number[], r: number, cx: number, cy: number): string {
  const n = valores.length;
  return valores.map((v, i) => {
    const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const d = (Math.max(0, Math.min(100, v)) / 100) * r;
    return `${(cx + d * Math.cos(ang)).toFixed(1)},${(cy + d * Math.sin(ang)).toFixed(1)}`;
  }).join(' ');
}

/* ---------- visualização ---------- */
export const VIS_SEGUNDOS = [5, 8, 12] as const;
export function escolherVisualizacao(ateNivel: number, seed: number): Exercicio {
  const pool = NIVEIS.filter((x) => x.n <= Math.max(1, ateNivel)).flatMap((x) => x.licoes.flatMap((l) => [l.demo, ...l.exercicios]));
  const pecas = (f: string) => f.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
  const leves = pool.filter((p) => pecas(p.fen) <= 12);
  const base = leves.length ? leves : pool;
  return base[hash(String(seed)) % base.length];
}

/* ---------- "jogue como o mestre" ---------- */
export interface PassoMestre { san: string; uci: string; from: string; to: string; promotion?: string; fenAntes: string; fen: string; piece: string }
export function passosDeLances(lances: string[], fenInicial?: string): PassoMestre[] {
  const g = new Chess(fenInicial);
  return lances.map((san) => {
    const fenAntes = g.fen();
    const m = g.move(san);
    return { san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion, fenAntes, fen: g.fen(), piece: m.piece };
  });
}

const cheb = (a: string, b: string): number => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));
/** Pontos (0–100) pela proximidade do lance do aluno ao do mestre. */
export function pontosProximidade(esperado: { from: string; to: string; piece: string; promotion?: string }, jogado: { from: string; to: string; piece: string; promotion?: string }): number {
  if (esperado.from === jogado.from && esperado.to === jogado.to && (esperado.promotion ?? '') === (jogado.promotion ?? '')) return 100;
  if (esperado.from === jogado.from) return Math.max(20, 70 - 15 * cheb(esperado.to, jogado.to));
  if (esperado.to === jogado.to) return 40;
  if (esperado.piece === jogado.piece) return Math.max(10, 25 - 3 * cheb(esperado.to, jogado.to));
  return 5;
}
export const mediaPontos = (p: number[]): number => (p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : 0);
export const notaMestre = (pct: number): string => (pct >= 85 ? 'Pensou como o mestre!' : pct >= 60 ? 'Muito perto do estilo do mestre.' : pct >= 35 ? 'Boas ideias; estude os lances que diferiram.' : 'Repita a partida e leia as explicações.');

/* ---------- análise da partida (motor injetado) ---------- */
export interface Avaliacao { cp: number | null; mate: number | null; bestMove: string | null }
export type Analisar = (fen: string) => Promise<Avaliacao>;
export type ClasseLance = 'bom' | 'imprecisao' | 'erro' | 'gafe';
export interface LanceAnalisado { ply: number; san: string; fenAntes: string; melhor: string; perda: number; classe: ClasseLance; area: Area }

export const classeDaPerda = (cp: number): ClasseLance => (cp < 50 ? 'bom' : cp < 120 ? 'imprecisao' : cp < 250 ? 'erro' : 'gafe');
const cpDe = (a: Avaliacao): number => (a.mate !== null ? (a.mate > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, a.cp ?? 0)));

export function areaDaJogada(fenAntes: string, ply: number, melhorSan: string): Area {
  const pecas = fenAntes.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
  if (pecas <= 10) return 'finais';
  if (ply < 12) return 'abertura';
  if (/[x+#]/.test(melhorSan)) return 'tatica';
  return 'estrategia';
}

/** Analisa os lances do aluno (`lado`). `max` limita quantas posições o motor avalia. */
export async function analisarPartida(fenInicial: string, sans: string[], lado: 'w' | 'b', analisar: Analisar, max = 80): Promise<LanceAnalisado[]> {
  const passos = passosDeLances(sans.slice(0, max), fenInicial);
  const fens = [passos[0]?.fenAntes ?? fenInicial, ...passos.map((p) => p.fen)];
  const ev: number[] = [];
  const best: (string | null)[] = [];
  for (const f of fens) {
    const g = new Chess(f);
    if (g.isCheckmate()) { ev.push(-1000); best.push(null); continue; }
    if (g.isGameOver()) { ev.push(0); best.push(null); continue; }
    const r = await analisar(f);
    ev.push(cpDe(r)); best.push(r.bestMove);
  }
  const out: LanceAnalisado[] = [];
  passos.forEach((p, k) => {
    const turno = new Chess(p.fenAntes).turn();
    if (turno !== lado) return;
    const perda = Math.max(0, ev[k] + ev[k + 1]);
    const melhor = best[k] ? uciParaSan(p.fenAntes, best[k]!) ?? p.san : p.san;
    out.push({ ply: k, san: p.san, fenAntes: p.fenAntes, melhor, perda, classe: classeDaPerda(perda), area: areaDaJogada(p.fenAntes, k, melhor) });
  });
  return out;
}

export const numeroDoLance = (ply: number): string => `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '...'}`;

export function explicarLance(l: LanceAnalisado): string {
  const peoes = (l.perda / 100).toFixed(1).replace('.', ',');
  const nome = AREAS.find((a) => a.id === l.area)?.nome ?? 'Tática';
  if (l.melhor === l.san) return `${numeroDoLance(l.ply)} ${l.san}: foi o melhor lance, mas o adversário tinha recursos.`;
  const porque = l.area === 'tatica' ? 'havia uma captura ou um xeque forte que você deixou passar' : l.area === 'abertura' ? 'o desenvolvimento e o centro pedem outro lance' : l.area === 'finais' ? 'no final, cada tempo e cada casa do rei contam' : 'a posição pedia um plano mais firme';
  return `${numeroDoLance(l.ply)} ${l.san}: perdeu cerca de ${peoes} peão(ões). Melhor era ${l.melhor}, porque ${porque}. Área: ${nome}.`;
}

export function resumoPartida(an: LanceAnalisado[], resultado: string): string[] {
  if (!an.length) return ['Partida curta demais para analisar.'];
  const gafes = an.filter((x) => x.classe === 'gafe').length;
  const erros = an.filter((x) => x.classe === 'erro').length;
  const imp = an.filter((x) => x.classe === 'imprecisao').length;
  const precisao = Math.round((an.filter((x) => x.classe === 'bom').length / an.length) * 100);
  const linhas = [`${resultado} Você jogou ${an.length} lances: ${precisao}% sem perda relevante, ${imp} imprecisão(ões), ${erros} erro(s) e ${gafes} gafe(s).`];
  const piores = [...an].sort((a, b) => b.perda - a.perda).filter((x) => x.perda >= 120).slice(0, 3);
  for (const p of piores) linhas.push(explicarLance(p));
  if (!piores.length) linhas.push('Sem erros grandes: jogue contra um bot mais forte para continuar crescendo.');
  return linhas;
}

/** Até 3 exercícios dos maiores erros da partida (ids estáveis pela posição). */
export function exerciciosDaPartida(an: LanceAnalisado[], n = 3): Exercicio[] {
  return [...an].filter((x) => x.perda >= 120 && x.melhor !== x.san).sort((a, b) => b.perda - a.perda || a.ply - b.ply).slice(0, n)
    .map((x) => ({ id: `perda-${hash(x.fenAntes).toString(36)}`, fen: x.fenAntes, solucao: [x.melhor], tema: `erro-${x.area}`, area: x.area }));
}
