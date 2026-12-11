/**
 * Ciclos de retenção 2–11: mecânicas pequenas e saudáveis. Tudo PURO (KV injetado), sem prazo, sem culpa, sem dinheiro.
 * Cada bloco diz o ciclo, a mecânica e a fonte da ideia (detalhes em docs/PROGRESSAO.md).
 */
import { Chess } from 'chess.js';

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
export interface LicaoMin { id: string; titulo: string; trilha: string; lado: 'w' | 'b'; lance: string[]; ideias: string[] }
export type Prog = Record<string, number>;

export function lerJSON<T>(s: KV, k: string, padrao: T): T {
  try { const v = s.getItem(k); return v === null ? padrao : (JSON.parse(v) as T) ?? padrao; } catch { return padrao; }
}
export function gravarJSON(s: KV, k: string, v: unknown): void { try { s.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } }

// ---- Ciclo 2a: lances aprendidos (progresso visível acumulado; "endowed progress", Nunes e Drèze, 2006) ----
/** Soma os lances do aluno (não do adversário) nas lições com pelo menos 1 estrela. */
export function lancesAprendidos(licoes: readonly LicaoMin[], prog: Prog): number {
  return licoes.filter((l) => (prog[l.id] ?? 0) > 0).reduce((t, l) => t + l.lance.filter((_, i) => (l.lado === 'w' ? i % 2 === 0 : i % 2 === 1)).length, 0);
}

// ---- Ciclo 2b: marcos de lições (metas intermediárias; Locke e Latham, 2002) ----
export const MARCOS = [1, 5, 10, 25, 50, 75, 100] as const;
/** Último marco alcançado e o próximo (nulo depois do último). */
export function marcoLicoes(feitas: number): { atual: number; proximo: number | null; faltam: number } {
  const atual = [...MARCOS].reverse().find((m) => feitas >= m) ?? 0;
  const proximo = MARCOS.find((m) => m > feitas) ?? null;
  return { atual, proximo, faltam: proximo === null ? 0 : proximo - feitas };
}

// ---- Ciclo 3: meta semanal escolhida pelo aluno (metas específicas e autoescolhidas; Locke e Latham, 2002; autonomia, Deci e Ryan) ----
export const SEMANA_KEY = 'xt.c.semana';
export const METAS_SEMANA = [5, 10, 20, 30] as const;
export interface Semana { semana: string; ganhas: number; meta: number; anterior: number }
/** Segunda-feira da semana (AAAA-MM-DD, local). */
export function semanaDe(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function lerSemana(s: KV, agora: Date): Semana {
  const e = lerJSON<Semana>(s, SEMANA_KEY, { semana: '', ganhas: 0, meta: 10, anterior: 0 });
  const sem = semanaDe(agora);
  const meta = METAS_SEMANA.includes(e.meta as 5) ? e.meta : 10;
  return e.semana === sem ? { ...e, meta } : { semana: sem, ganhas: 0, meta, anterior: e.semana ? e.ganhas : 0 };
}
export function somarEstrelasSemana(s: KV, agora: Date, n: number): Semana {
  const e = lerSemana(s, agora);
  const novo = { ...e, ganhas: e.ganhas + Math.max(0, Math.floor(n)) };
  gravarJSON(s, SEMANA_KEY, novo);
  return novo;
}
export function escolherMetaSemana(s: KV, agora: Date, meta: number): Semana {
  const novo = { ...lerSemana(s, agora), meta: METAS_SEMANA.includes(meta as 5) ? meta : 10 };
  gravarJSON(s, SEMANA_KEY, novo);
  return novo;
}

// ---- Ciclo 4: caderno "o que aprendi" (efeito de geração e reflexão; Slamecka e Graf, 1978) ----
export const CADERNO_KEY = 'xt.c.caderno';
export interface Anotacao { id: string; titulo: string; ideia: string; dia: string }
export const lerCaderno = (s: KV): Anotacao[] => { const l = lerJSON<unknown>(s, CADERNO_KEY, []); return Array.isArray(l) ? (l as Anotacao[]).filter((a) => a && typeof a.ideia === 'string') : []; };
/** Uma anotação por lição (a mais recente vale), mais novas primeiro, até 200. */
export function anotar(s: KV, a: Anotacao): Anotacao[] {
  const l = [a, ...lerCaderno(s).filter((x) => x.id !== a.id)].slice(0, 200);
  gravarJSON(s, CADERNO_KEY, l);
  return l;
}

// ---- Ciclo 5: lições favoritas (autonomia: o aluno escolhe o que revisitar; Deci e Ryan, 2000) ----
export const FAVORITAS_KEY = 'xt.c.favoritas';
export const lerFavoritas = (s: KV): string[] => { const l = lerJSON<unknown>(s, FAVORITAS_KEY, []); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []; };
export function alternarFavorita(s: KV, id: string): string[] {
  const l = lerFavoritas(s);
  const novo = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
  gravarJSON(s, FAVORITAS_KEY, novo);
  return novo;
}

// ---- Ciclo 6: calendário de estudo (registro visível do hábito; "don't break the chain" sem punição; Lally et al., 2010) ----
export interface DiaGrade { dia: string; nivel: 0 | 1 | 2 | 3 }
const dk = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Últimas `semanas` semanas (colunas de segunda a domingo), terminando na semana de hoje. Nível pelos minutos. */
export function gradeDias(days: Record<string, { minutes: number }>, hoje: Date, semanas = 12): DiaGrade[] {
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7) - 7 * (semanas - 1));
  const out: DiaGrade[] = [];
  for (let i = 0; i < semanas * 7; i++) {
    const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i);
    const m = days[dk(d)]?.minutes ?? 0;
    out.push({ dia: dk(d), nivel: m <= 0 ? 0 : m < 10 ? 1 : m < 25 ? 2 : 3 });
  }
  return out;
}

// ---- Ciclo 7a: lição rapidinha (começar pequeno; Tiny Habits, Fogg, 2019) ----
/** A lição ainda sem estrela com menos lances (desempate pela ordem da Biblioteca). */
export function licaoRapida<T extends LicaoMin>(licoes: readonly T[], prog: Prog): T | null {
  let melhor: T | null = null;
  for (const l of licoes) if (!(prog[l.id] > 0) && (!melhor || l.lance.length < melhor.lance.length)) melhor = l;
  return melhor;
}

// ---- Ciclo 7b: seu estilo de jogador (hábitos ligados à identidade; Clear, "Hábitos Atômicos", 2018) ----
const ESTILOS: Record<string, string> = { gambitos: 'atacante', armadilhas: 'atacante', estrategia: 'estrategista', fundamentos: 'estrategista', 'aberturas-brancas': 'teórico', 'aberturas-pretas': 'teórico' };
export const ESTILO_TEXTO: Record<string, string> = {
  atacante: 'Você gosta de iniciativa: gambitos, armadilhas e ataque ao rei.',
  estrategista: 'Você gosta de entender o porquê: planos, estrutura e peças bem colocadas.',
  teórico: 'Você gosta de aberturas: conhece linhas e as ideias por trás delas.',
};
/** Estilo pelo que o aluno mais estudou (precisa de 3 lições feitas). */
export function estiloDoAluno(licoes: readonly LicaoMin[], prog: Prog): string | null {
  const cont: Record<string, number> = {};
  let n = 0;
  for (const l of licoes) if (prog[l.id] > 0 && ESTILOS[l.trilha]) { cont[ESTILOS[l.trilha]] = (cont[ESTILOS[l.trilha]] ?? 0) + 1; n++; }
  if (n < 3) return null;
  return Object.entries(cont).sort((a, b) => b[1] - a[1])[0][0];
}

// ---- Ciclo 8: flash de abertura (prática de recuperação; Roediger e Karpicke, 2006) ----
export const FLASH_KEY = 'xt.c.flash';
export const FLASH_POR_DIA = 5;
export interface Flash { licaoId: string; titulo: string; fen: string; certo: string; opcoes: string[]; lado: 'w' | 'b' }
/** Uma posição de lição já feita: o aluno escolhe o lance da linha entre 3 opções legais. */
export function gerarFlash(licoes: readonly LicaoMin[], prog: Prog, rng: () => number): Flash | null {
  const feitas = licoes.filter((l) => prog[l.id] > 0);
  if (!feitas.length) return null;
  const l = feitas[Math.floor(rng() * feitas.length)];
  const meus = l.lance.map((_, i) => i).filter((i) => (l.lado === 'w' ? i % 2 === 0 : i % 2 === 1));
  const alvo = meus[Math.floor(rng() * meus.length)];
  const g = new Chess();
  try { for (let i = 0; i < alvo; i++) g.move(l.lance[i]); } catch { return null; }
  const fen = g.fen();
  const certo = new Chess(fen).move(l.lance[alvo]).san;
  const outros = g.moves().filter((m) => m !== certo);
  const erradas: string[] = [];
  while (erradas.length < 2 && outros.length) erradas.push(outros.splice(Math.floor(rng() * outros.length), 1)[0]);
  const opcoes = [certo, ...erradas];
  for (let i = opcoes.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [opcoes[i], opcoes[j]] = [opcoes[j], opcoes[i]]; }
  return { licaoId: l.id, titulo: l.titulo, fen, certo, opcoes, lado: l.lado };
}
/** Quantos flashes ainda dá para fazer hoje (fim claro: 5 por dia). */
export function flashRestantes(s: KV, dia: string): number {
  const e = lerJSON<{ dia: string; n: number }>(s, FLASH_KEY, { dia: '', n: 0 });
  return FLASH_POR_DIA - (e.dia === dia ? e.n : 0);
}
export function contarFlash(s: KV, dia: string): number {
  const usados = FLASH_POR_DIA - flashRestantes(s, dia) + 1;
  gravarJSON(s, FLASH_KEY, { dia, n: usados });
  return FLASH_POR_DIA - usados;
}

// ---- Ciclo 9: "Lembra a ideia?" (teste de memória e espaçamento; Cepeda et al., 2006) ----
export const QUIZ_KEY = 'xt.c.quiz';
export interface Quiz { licaoId: string; titulo: string; certa: string; opcoes: string[] }
/** Ideia certa de uma lição feita + 2 ideias de lições de outras trilhas. */
export function gerarQuiz(licoes: readonly LicaoMin[], prog: Prog, rng: () => number): Quiz | null {
  const feitas = licoes.filter((l) => prog[l.id] > 0 && l.ideias.length);
  if (!feitas.length) return null;
  const l = feitas[Math.floor(rng() * feitas.length)];
  const certa = l.ideias[Math.floor(rng() * l.ideias.length)];
  const pool = licoes.filter((x) => x.trilha !== l.trilha).flatMap((x) => x.ideias).filter((i) => i !== certa);
  const erradas: string[] = [];
  while (erradas.length < 2 && pool.length) { const i = pool.splice(Math.floor(rng() * pool.length), 1)[0]; if (!erradas.includes(i)) erradas.push(i); }
  const opcoes = [certa, ...erradas];
  for (let i = opcoes.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [opcoes[i], opcoes[j]] = [opcoes[j], opcoes[i]]; }
  return { licaoId: l.id, titulo: l.titulo, certa, opcoes };
}
export const quizFeitoHoje = (s: KV, dia: string): boolean => lerJSON<{ dia: string }>(s, QUIZ_KEY, { dia: '' }).dia === dia;
export const marcarQuiz = (s: KV, dia: string): void => gravarJSON(s, QUIZ_KEY, { dia });

// ---- Ciclo 10a: trilha foco da semana (intenção de implementação; Gollwitzer, 1999) ----
export const FOCO_KEY = 'xt.c.foco';
export function lerFoco(s: KV, agora: Date): string | null {
  const e = lerJSON<{ semana: string; trilha: string }>(s, FOCO_KEY, { semana: '', trilha: '' });
  return e.semana === semanaDe(agora) && e.trilha ? e.trilha : null;
}
export const escolherFoco = (s: KV, agora: Date, trilha: string): void => gravarJSON(s, FOCO_KEY, { semana: semanaDe(agora), trilha });

// ---- Ciclo 10b: meu motivo (propósito pessoal lembrado; motivação intrínseca, Deci e Ryan, 2000) ----
export const MOTIVO_KEY = 'xt.c.motivo';
export const MOTIVOS = ['Vencer meus amigos', 'Jogar torneios', 'Treinar a cabeça', 'Me divertir', 'Chegar a mestre'] as const;
export function lerMotivo(s: KV): string | null { const m = lerJSON<string>(s, MOTIVO_KEY, ''); return (MOTIVOS as readonly string[]).includes(m) ? m : null; }
export const escolherMotivo = (s: KV, m: string): void => gravarJSON(s, MOTIVO_KEY, (MOTIVOS as readonly string[]).includes(m) ? m : '');

// ---- Ciclo 11a: resumo da semana passada (reflexão e feedback periódico; Hattie e Timperley, 2007) ----
export function resumoSemanaPassada(sem: Semana, caderno: readonly Anotacao[], agora: Date): { estrelas: number; ideias: number } | null {
  const fim = semanaDe(agora);
  const ini = semanaDe(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 7));
  const ideias = caderno.filter((a) => a.dia >= ini && a.dia < fim).length;
  return sem.anterior > 0 || ideias > 0 ? { estrelas: sem.anterior, ideias } : null;
}

// ---- Ciclo 11b: linhas perfeitas seguidas na prática (feedback imediato de domínio; "flow", Csikszentmihalyi, 1990) ----
export const proximaSequencia = (atual: number, perfeita: boolean): number => (perfeita ? atual + 1 : 0);

// ---- Ciclo 11c: hora de revisar (curva do esquecimento; Ebbinghaus, 1885; espaçamento) ----
export const DATAS_KEY = 'xt.c.datas';
export const REVISAR_DIAS = 14;
export function registrarData(s: KV, id: string, agora: number): void { gravarJSON(s, DATAS_KEY, { ...lerJSON<Record<string, number>>(s, DATAS_KEY, {}), [id]: agora }); }
/** Lições feitas há mais de 14 dias, a mais antiga primeiro. */
export function paraRevisar<T extends LicaoMin>(licoes: readonly T[], prog: Prog, datas: Record<string, number>, agora: number): T[] {
  const lim = agora - REVISAR_DIAS * 86_400_000;
  return licoes.filter((l) => prog[l.id] > 0 && typeof datas[l.id] === 'number' && datas[l.id] < lim).sort((a, b) => datas[a.id] - datas[b.id]);
}
