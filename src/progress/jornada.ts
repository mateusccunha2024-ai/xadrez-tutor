/**
 * Jornada (Fase M3): XP, nível do jogador, combo, metas curtas. Tudo PURO (sem rede, sem DOM).
 * A curva de nível espelha a do servidor (`server/src/economia/catalogo.ts`: base 100, passo 50, nível máx. 100).
 * Moedas e baú são autoridade do servidor: aqui o cliente só calcula XP local e fila de eventos para enviar.
 *
 * Retenção saudável: teto diário de XP, sem urgência falsa, sem contagem regressiva, sem moeda inventada no cliente,
 * e o tilt (src/progress/tilt.ts) silencia qualquer empurrão de missões.
 */
import { avaliarTilt, type EventoTilt } from './tilt';

export const JORNADA_KEY = 'xt.jornada';
export const NIVEL_MAX = 100;
export const CURVA = { base: 100, passo: 50 } as const;
/** Teto de XP local por dia: depois disso a ação ainda conta nas missões, mas não rende mais XP (estudo, não maratona). */
export const TETO_XP_DIA = 800;

export type AcaoJornada = 'licao' | 'exercicio' | 'prova' | 'revisao' | 'puzzle' | 'partida';
/** Tipos que o app pode declarar ao servidor (partida e vitória o servidor conta sozinho). */
/** bot/botv: partida terminada / vitória contra o computador (contam nos Rankings; o servidor limita por dia). */
export type TipoMissaoCliente = 'licao' | 'exercicio' | 'prova' | 'puzzle' | 'sequencia' | 'bot' | 'botv' | 'perfeita';

export const XP_ACAO: Record<AcaoJornada, number> = { licao: 30, exercicio: 6, prova: 50, revisao: 6, puzzle: 8, partida: 20 };
/** Prova reprovada ainda rende um pouco: tentar é estudar. */
export const XP_PROVA_TENTATIVA = 15;
/** Acertos em que um erro zera o combo. Só estas ações têm combo. */
const COM_COMBO: readonly AcaoJornada[] = ['exercicio', 'revisao', 'puzzle'];

/** XP total necessário para ALCANÇAR o nível n (nível 1 = 0). Igual ao servidor. */
export function xpParaNivel(n: number): number {
  const k = Math.max(1, Math.min(NIVEL_MAX, Math.floor(Number.isFinite(n) ? n : 1))) - 1;
  return CURVA.base * k + (CURVA.passo * k * (k - 1)) / 2;
}

export interface InfoNivel { nivel: number; xp: number; xpNoNivel: number; xpDoNivel: number; xpProximo: number | null; faltam: number | null; pct: number }
export function nivelPorXp(xp: number): InfoNivel {
  const x = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let n = 1;
  while (n < NIVEL_MAX && x >= xpParaNivel(n + 1)) n++;
  const ini = xpParaNivel(n);
  const prox = n >= NIVEL_MAX ? null : xpParaNivel(n + 1);
  const doNivel = prox === null ? 0 : prox - ini;
  return { nivel: n, xp: x, xpNoNivel: x - ini, xpDoNivel: doNivel, xpProximo: prox, faltam: prox === null ? null : prox - x, pct: prox === null ? 100 : Math.round(((x - ini) / doNivel) * 100) };
}

/** Recompensa prevista do nível. As moedas são só o catálogo para a rota futura do servidor: o cliente NÃO credita. */
export interface RecompensaNivel { nivel: number; moedas: number; marco: boolean; rotulo: string }
export function recompensaNivel(n: number): RecompensaNivel {
  const nivel = Math.max(2, Math.min(NIVEL_MAX, Math.floor(n)));
  const marco = nivel % 5 === 0;
  return { nivel, moedas: Math.min(200, 10 + nivel * 5), marco, rotulo: marco ? `Selo especial do nível ${nivel}` : `Selo do nível ${nivel}` };
}

/** Multiplicador de XP pelo combo de acertos seguidos (teto 2x, para não premiar maratona). */
export function multiplicadorCombo(combo: number): number {
  if (combo >= 20) return 2;
  if (combo >= 10) return 1.5;
  if (combo >= 5) return 1.25;
  return 1;
}

/** `conta` = id da conta que estudava quando o evento nasceu ('' = sem conta). Só a mesma conta envia o item. */
export interface ItemFila { tipo: TipoMissaoCliente; n: number; conta: string }
export interface JornadaEstado {
  xp: number;
  combo: number;
  melhorCombo: number;
  /** Dia (AAAA-MM-DD local) do contador xpHoje. */
  dia: string;
  xpHoje: number;
  /** Dia em que o evento "sequencia" já foi enfileirado. */
  seqDia: string;
  /** Maior nível já mostrado na tela "Subiu de nível!". */
  nivelVisto: number;
  fila: ItemFila[];
}
export const estadoInicial = (): JornadaEstado => ({ xp: 0, combo: 0, melhorCombo: 0, dia: '', xpHoje: 0, seqDia: '', nivelVisto: 1, fila: [] });

export const diaLocal = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const num = (v: unknown, min = 0, max = 1e9): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : min);
const TIPOS_FILA: readonly TipoMissaoCliente[] = ['licao', 'exercicio', 'prova', 'puzzle', 'sequencia', 'bot', 'botv', 'perfeita'];
export const FILA_MAX = 40;

export function parseJornada(raw: string | null): JornadaEstado {
  const base = estadoInicial();
  if (!raw) return base;
  try {
    const j = JSON.parse(raw) as Partial<JornadaEstado> | null;
    if (!j || typeof j !== 'object') return base;
    const xp = num(j.xp);
    return {
      xp,
      combo: num(j.combo, 0, 10_000),
      melhorCombo: num(j.melhorCombo, 0, 10_000),
      dia: typeof j.dia === 'string' ? j.dia : '',
      xpHoje: num(j.xpHoje),
      seqDia: typeof j.seqDia === 'string' ? j.seqDia : '',
      nivelVisto: Math.max(1, num(j.nivelVisto, 1, NIVEL_MAX)),
      fila: Array.isArray(j.fila)
        ? j.fila.filter((i): i is ItemFila => !!i && TIPOS_FILA.includes((i as ItemFila).tipo) && typeof (i as ItemFila).n === 'number' && (i as ItemFila).n > 0).map((i) => ({ tipo: i.tipo, n: Math.min(1000, Math.floor(i.n)), conta: typeof i.conta === 'string' ? i.conta : '' })).slice(-FILA_MAX)
        : [],
    };
  } catch { return base; }
}

/** Soma o item à fila juntando com outro do mesmo tipo e da mesma conta (não cresce sem limite). */
export function enfileirar(fila: readonly ItemFila[], tipo: TipoMissaoCliente, n = 1, conta = ''): ItemFila[] {
  if (!(n > 0)) return [...fila];
  const out = fila.map((i) => ({ ...i }));
  const ex = out.find((i) => i.tipo === tipo && i.conta === conta);
  if (ex) ex.n = Math.min(1000, ex.n + Math.floor(n));
  else out.push({ tipo, n: Math.min(1000, Math.floor(n)), conta });
  return out.slice(-FILA_MAX);
}
/** Tira da fila o que foi enviado (ou descartado) daquela conta. */
export function descontarFila(fila: readonly ItemFila[], tipo: TipoMissaoCliente, n: number, conta = ''): ItemFila[] {
  return fila.map((i) => (i.tipo === tipo && i.conta === conta ? { ...i, n: i.n - n } : { ...i })).filter((i) => i.n > 0);
}
/** Mantém só os itens da conta logada (troca/saída de conta descarta o resto). */
export const filaDaConta = (fila: readonly ItemFila[], conta: string): ItemFila[] => (conta ? fila.filter((i) => i.conta === conta).map((i) => ({ ...i })) : []);

export interface SubiuNivel { de: number; para: number; recompensas: RecompensaNivel[] }
export interface ResultadoAcao {
  estado: JornadaEstado;
  /** XP ganho agora (já com combo e teto). */
  xp: number;
  /** Multiplicador aplicado (1 = sem combo). */
  mult: number;
  combo: number;
  /** Bateu o teto diário: ação conta nas missões, mas sem XP. */
  teto: boolean;
  subiu: SubiuNivel | null;
}

/** Evento da ação para o servidor (null = o servidor não aceita do cliente ou o aluno errou). */
export function tipoParaServidor(acao: AcaoJornada, ok: boolean): TipoMissaoCliente | null {
  if (acao === 'licao') return 'licao';
  if (acao === 'prova') return ok ? 'prova' : null; // reprovada rende um pouco de XP, mas não vale como missão
  if (acao === 'exercicio' || acao === 'revisao') return ok ? 'exercicio' : null;
  if (acao === 'puzzle') return ok ? 'puzzle' : null;
  return null; // partida: o servidor conta no fim da partida online
}

const subida = (de: number, para: number): SubiuNivel => ({ de, para, recompensas: Array.from({ length: para - de }, (_, i) => recompensaNivel(de + 1 + i)) });

/** Aplica uma ação: XP com combo, teto diário, fila para o servidor e eventual subida de nível. */
/** `extra` = XP que o servidor já deu (missões resgatadas): entra só na conta do nível, não no XP local. */
export function aplicarAcao(e: JornadaEstado, acao: AcaoJornada, ok: boolean, agora: Date, extra = 0, conta = ''): ResultadoAcao {
  const hoje = diaLocal(agora);
  let s: JornadaEstado = { ...e, fila: [...e.fila] };
  if (s.dia !== hoje) s = { ...s, dia: hoje, xpHoje: 0 };

  let combo = s.combo;
  if (COM_COMBO.includes(acao)) combo = ok ? combo + 1 : 0;
  const mult = ok && COM_COMBO.includes(acao) ? multiplicadorCombo(combo) : 1;
  const base = acao === 'prova' ? (ok ? XP_ACAO.prova : XP_PROVA_TENTATIVA) : ok ? XP_ACAO[acao] : 0;
  const bruto = Math.round(base * mult);
  const xp = Math.max(0, Math.min(bruto, TETO_XP_DIA - s.xpHoje));
  const teto = bruto > 0 && xp < bruto;

  const tipo = tipoParaServidor(acao, ok);
  if (tipo) s.fila = enfileirar(s.fila, tipo, 1, conta);
  if (s.seqDia !== hoje && (tipo || acao === 'partida')) { s.seqDia = hoje; s.fila = enfileirar(s.fila, 'sequencia', 1, conta); }

  const antes = nivelPorXp(s.xp + extra).nivel;
  s.xp += xp;
  s.xpHoje += xp;
  s.combo = combo;
  s.melhorCombo = Math.max(s.melhorCombo, combo);
  const depois = nivelPorXp(s.xp + extra).nivel;
  const subiu = depois > antes ? subida(antes, depois) : null;
  return { estado: s, xp, mult, combo, teto, subiu };
}

/** Marca o nível como já comemorado (depois de mostrar a tela "Subiu de nível!"). */
export const marcarNivelVisto = (e: JornadaEstado, nivel: number): JornadaEstado => ({ ...e, nivelVisto: Math.max(e.nivelVisto, Math.min(NIVEL_MAX, nivel)) });

export interface MetaCurta { nivel: number; proximo: number | null; faltam: number | null; pct: number; texto: string; proxima: RecompensaNivel | null }
/** "faltam 40 XP para o nível 7" + a recompensa que vem junto. Nada de relógio ou escassez. */
export function metaCurta(xp: number): MetaCurta {
  const i = nivelPorXp(xp);
  if (i.faltam === null) return { nivel: i.nivel, proximo: null, faltam: null, pct: 100, texto: 'Nível máximo! Você chegou ao topo.', proxima: null };
  const proxima = recompensaNivel(i.nivel + 1);
  return { nivel: i.nivel, proximo: i.nivel + 1, faltam: i.faltam, pct: i.pct, texto: `Faltam ${i.faltam} XP para o nível ${i.nivel + 1}`, proxima };
}

/** Texto curto de combo para o leitor de tela / selo. */
export function textoCombo(combo: number): string {
  if (combo < 3) return '';
  const m = multiplicadorCombo(combo);
  return m > 1 ? `${combo} acertos seguidos, XP x${String(m).replace('.', ',')}` : `${combo} acertos seguidos`;
}

// ---------------------------------------------------------------- guarda-corpos

/** Pode mostrar empurrões de missão? Não se o detector de tilt está pedindo pausa. */
export function podeEmpurrarMissoes(eventos: readonly EventoTilt[], agora: number, silenciadoAte?: number): boolean {
  return avaliarTilt(eventos, { agora, silenciadoAte }) === null;
}
