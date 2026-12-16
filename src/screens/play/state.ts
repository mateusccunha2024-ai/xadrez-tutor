// Lógica de estado da tela Jogar (pura, sem DOM): partida, adversários, dica socrática, resultado.
import { ehDeLivro } from '../../analysis/livro';
import { Chess, type Move } from 'chess.js';
import { LEVELS } from '../../chess/levels';
import { sanPt } from '../../coach';
import { personalidadePorId } from '../../bots/personalities';
import { classifyMove, cpLossFromScores, hangingPieces, mateThreat, scoreToCp, PIECE_VALUE, type Classificacao } from '../../analysis';
import { toWhitePerspective } from '../../chess/eval';

export type Side = 'w' | 'b';
export type MaiaRating = 1100 | 1500 | 1900;
export const MAIA_RATINGS: readonly MaiaRating[] = [1100, 1500, 1900];

export type Opponent =
  | { kind: 'stockfish'; level: number }
  | { kind: 'maia'; rating: MaiaRating }
  /** Bot com personalidade (src/bots/personalities.ts). */
  | { kind: 'persona'; id: string }
  /** Duas pessoas no mesmo aparelho: sem motor, sem dica, sem rating. */
  | { kind: 'amigo' };

/** Rating aproximado de cada nível do Stockfish (para o cálculo do rating do aluno). */
/** Força proporcional por nível (o motor joga com src/bots/forca.ts a partir deste rating). */
export const STOCKFISH_RATING: Record<number, number> = { 1: 300, 2: 600, 3: 900, 4: 1200, 5: 1500, 6: 1800, 7: 2300, 8: 3200 };

/** Rating do adversário; 0 para partida entre amigos (marcador: não entra no Elo). */
export function opponentRating(o: Opponent): number {
  if (o.kind === 'amigo') return 0;
  if (o.kind === 'persona') return personalidadePorId(o.id)?.rating ?? 1000;
  return o.kind === 'maia' ? o.rating : STOCKFISH_RATING[o.level] ?? 1000;
}

/** Chave estável do adversário (desbloqueio de tabuleiros por vitória). */
export function opponentKey(o: Opponent): string | undefined {
  if (o.kind === 'amigo') return undefined;
  if (o.kind === 'persona') return `bot-${o.id}`;
  return o.kind === 'maia' ? `maia${o.rating}` : `sf${o.level}`;
}

export function opponentName(o: Opponent): string {
  if (o.kind === 'amigo') return 'Amigo (mesmo aparelho)';
  if (o.kind === 'persona') { const p = personalidadePorId(o.id); return p ? `${p.avatar} ${p.nome} (${p.rating})` : 'Bot'; }
  if (o.kind === 'maia') return `Bot humano ${o.rating}`;
  const lv = LEVELS.find((l) => l.id === o.level);
  return `Computador · ${lv ? lv.nome : `nível ${o.level}`}`;
}

export function parseOpponent(raw: string | null): Opponent {
  try {
    const o = JSON.parse(raw ?? '') as Opponent;
    if (o.kind === 'amigo') return { kind: 'amigo' };
    if (o.kind === 'persona' && typeof o.id === 'string' && personalidadePorId(o.id)) return { kind: 'persona', id: o.id };
    if (o.kind === 'maia' && MAIA_RATINGS.includes(o.rating)) return o;
    if (o.kind === 'stockfish' && LEVELS.some((l) => l.id === o.level)) return o;
  } catch { /* usa o padrão */ }
  return { kind: 'stockfish', level: 1 };
}

export interface LegalMove { from: string; to: string; promotion?: string; san: string; text: string; uci: string }

export type Outcome =
  | { over: false }
  | { over: true; result: 0 | 0.5 | 1; reason: 'mate' | 'afogamento' | 'repeticao' | 'material' | 'regra' | 'desistencia'; text: string };

/**
 * Partida em andamento. O contador `gen` muda a cada desfazer/nova partida/abandono:
 * respostas assíncronas (motor, Maia) guardam o `gen` de quando começaram e são descartadas se mudou.
 */
export class PlayGame {
  readonly chess: Chess;
  gen = 0;
  resigned = false;
  /** Quem desistiu (só importa na partida entre amigos). */
  resignedSide: Side | null = null;
  hints = 0;
  /** O Maia falhou e o Stockfish respondeu no lugar: já avisamos nesta partida. */
  reservaAvisada = false;
  undos = 0;
  /** Professor ao vivo (F2): só contra bots; a partida deixa de valer rating. */
  live = false;
  /** Id da partida diária (F11), se for uma. */
  daily: string | null = null;
  /** Quantos lances o professor ao vivo fez o aluno voltar. */
  takebacks = 0;
  readonly startedAt: number;
  readonly player: Side;

  constructor(player: Side, readonly opponent: Opponent, now = Date.now()) {
    this.player = opponent.kind === 'amigo' ? 'w' : player;
    this.chess = new Chess();
    this.startedAt = now;
  }

  get fen(): string { return this.chess.fen(); }
  get turn(): Side { return this.chess.turn(); }
  get plies(): number { return this.chess.history().length; }
  /** Partida entre duas pessoas no mesmo aparelho. */
  get friend(): boolean { return this.opponent.kind === 'amigo'; }
  get isPlayerTurn(): boolean { return (this.friend || this.turn === this.player) && !this.outcome().over; }
  get botTurn(): boolean { return !this.friend && this.turn !== this.player && !this.outcome().over; }

  /** FENs em ordem cronológica, incluindo a inicial (entrada do Maia). */
  fenHistory(): string[] {
    const replay = new Chess();
    const out = [replay.fen()];
    for (const m of this.chess.history({ verbose: true }) as Move[]) { replay.move(m.san); out.push(replay.fen()); }
    return out;
  }

  uciMoves(): string[] {
    return (this.chess.history({ verbose: true }) as Move[]).map((m) => m.from + m.to + (m.promotion ?? ''));
  }

  lastMove(): [string, string] | undefined {
    const h = this.chess.history({ verbose: true }) as Move[];
    const m = h[h.length - 1];
    return m ? [m.from, m.to] : undefined;
  }

  dests(): Map<string, string[]> {
    const d = new Map<string, string[]>();
    if (!this.isPlayerTurn) return d;
    for (const m of this.chess.moves({ verbose: true }) as Move[]) {
      const list = d.get(m.from) ?? [];
      if (!list.includes(m.to)) list.push(m.to);
      d.set(m.from, list);
    }
    return d;
  }

  /** Lista de lances legais em texto (alternativa ao tabuleiro). Notação em português. */
  legalMoves(): LegalMove[] {
    if (!this.isPlayerTurn) return [];
    return (this.chess.moves({ verbose: true }) as Move[])
      .map((m) => ({ from: m.from, to: m.to, promotion: m.promotion, san: m.san, text: sanPt(m.san), uci: m.from + m.to + (m.promotion ?? '') }))
      .sort((a, b) => a.text.localeCompare(b.text, 'pt'));
  }

  /** Lance do aluno. Devolve o lance ou null (ilegal / fora da vez). */
  playerMove(from: string, to: string, promotion?: string): Move | null {
    if (!this.isPlayerTurn) return null;
    return this.apply(from, to, promotion);
  }

  /** Lance do bot em UCI (promoção padrão = dama). */
  botMove(uci: string): Move | null {
    if (!this.botTurn) return null;
    return this.apply(uci.slice(0, 2), uci.slice(2, 4), uci[4]);
  }

  /** Refaz lances UCI já jogados (retomar partida diária). Para no primeiro ilegal. */
  replay(ucis: readonly string[]): void {
    for (const u of ucis) if (!this.apply(u.slice(0, 2), u.slice(2, 4), u[4])) break;
  }

  /** Professor ao vivo: desfaz só o lance do aluno (a vez do bot ainda não foi jogada). */
  takeBack(): boolean {
    if (this.friend || !this.botTurn || this.plies < 1) return false;
    this.chess.undo();
    this.gen++;
    this.takebacks++;
    return true;
  }

  private apply(from: string, to: string, promotion?: string): Move | null {
    try {
      return this.chess.move({ from, to, promotion });
    } catch {
      return null;
    }
  }

  get canUndo(): boolean {
    if (this.daily) return false;
    if (this.friend) return !this.outcome().over && this.plies >= 1;
    return this.isPlayerTurn && this.plies >= (this.player === 'w' ? 2 : 3);
  }

  /** Desfaz o último lance do bot e o seu (entre amigos, só o último lance). */
  undo(): boolean {
    if (!this.canUndo) return false;
    this.chess.undo();
    if (!this.friend) this.chess.undo();
    this.gen++;
    this.undos++;
    return true;
  }

  resign(): void {
    if (this.outcome().over) return;
    this.resigned = true;
    this.resignedSide = this.friend ? this.turn : this.player;
    this.gen++;
  }

  outcome(): Outcome {
    if (this.friend) return this.friendOutcome();
    if (this.resigned) return { over: true, result: 0, reason: 'desistencia', text: 'Você desistiu da partida.' };
    const c = this.chess;
    if (c.isCheckmate()) {
      const win = c.turn() !== this.player;
      return { over: true, result: win ? 1 : 0, reason: 'mate', text: win ? 'Xeque-mate! Você venceu.' : 'Xeque-mate. Você perdeu desta vez.' };
    }
    if (c.isStalemate()) return { over: true, result: 0.5, reason: 'afogamento', text: 'Empate por afogamento.' };
    if (c.isThreefoldRepetition()) return { over: true, result: 0.5, reason: 'repeticao', text: 'Empate por repetição.' };
    if (c.isInsufficientMaterial()) return { over: true, result: 0.5, reason: 'material', text: 'Empate: material insuficiente.' };
    if (c.isDraw()) return { over: true, result: 0.5, reason: 'regra', text: 'Empate pela regra dos 50 lances.' };
    return { over: false };
  }

  /** Resultado entre amigos: sempre do ponto de vista das brancas (1 = brancas venceram). */
  private friendOutcome(): Outcome {
    const c = this.chess;
    if (this.resigned) {
      const white = this.resignedSide === 'b';
      return { over: true, result: white ? 1 : 0, reason: 'desistencia', text: white ? 'As pretas desistiram. Brancas venceram!' : 'As brancas desistiram. Pretas venceram!' };
    }
    if (c.isCheckmate()) {
      const white = c.turn() === 'b';
      return { over: true, result: white ? 1 : 0, reason: 'mate', text: white ? 'Xeque-mate! Brancas venceram.' : 'Xeque-mate! Pretas venceram.' };
    }
    if (c.isStalemate()) return { over: true, result: 0.5, reason: 'afogamento', text: 'Empate por afogamento.' };
    if (c.isThreefoldRepetition()) return { over: true, result: 0.5, reason: 'repeticao', text: 'Empate por repetição.' };
    if (c.isInsufficientMaterial()) return { over: true, result: 0.5, reason: 'material', text: 'Empate: material insuficiente.' };
    if (c.isDraw()) return { over: true, result: 0.5, reason: 'regra', text: 'Empate pela regra dos 50 lances.' };
    return { over: false };
  }

  /** Partida só vale rating se o aluno não pediu dica e não é entre amigos. */
  get rated(): boolean { return !this.friend && !this.live && this.hints === 0; }

  /** Minutos jogados (mínimo 1, máximo 60). */
  minutes(now = Date.now()): number {
    return Math.min(60, Math.max(1, Math.round((now - this.startedAt) / 60000)));
  }
}

export function nextSeed(): Side {
  return Math.random() < 0.5 ? 'w' : 'b';
}

// ---------- dica socrática ----------

export type HintStep = 'pergunta' | 'peca' | 'seta';

export interface HintView {
  step: HintStep;
  text: string;
  options: { id: string; label: string }[];
  highlight?: string;
  arrow?: { from: string; to: string };
}

const PIECE_NAME: Record<string, string> = { p: 'um peão', n: 'um cavalo', b: 'um bispo', r: 'uma torre', q: 'a dama', k: 'o rei' };

/** Dica em 3 passos: primeiro pergunta, depois mostra a peça, só no fim a seta. */
export function hintView(step: HintStep, fen: string, bestUci: string): HintView {
  const from = bestUci.slice(0, 2);
  const to = bestUci.slice(2, 4);
  if (step === 'pergunta') {
    return {
      step,
      text: 'Antes da dica: o que o adversário está ameaçando? Alguma peça sua está sozinha ou algum lance dele te incomoda?',
      options: [{ id: 'peca', label: 'Já olhei, mostre a peça' }, { id: 'cancel', label: 'Vou pensar mais' }],
    };
  }
  const chess = new Chess(fen);
  const piece = chess.get(from as never);
  if (step === 'peca') {
    return {
      step,
      text: `Boa. Olhe ${piece ? PIECE_NAME[piece.type] : 'a peça'} na casa destacada. Para onde ela poderia ir?`,
      options: [{ id: 'seta', label: 'Mostrar a seta' }, { id: 'cancel', label: 'Quero tentar sozinho' }],
      highlight: from,
    };
  }
  let san = `${from}-${to}`;
  try { san = sanPt(chess.move({ from, to, promotion: bestUci[4] }).san); } catch { /* mantém coordenadas */ }
  return { step, text: `Uma boa ideia é ${san}. Veja a seta no tabuleiro.`, options: [{ id: 'cancel', label: 'Entendi' }], highlight: from, arrow: { from, to } };
}

/** Próximo passo conforme a opção escolhida; null = fechar a dica. */
export function hintAdvance(step: HintStep, option: string): HintStep | null {
  if (option === 'cancel') return null;
  if (step === 'pergunta' && option === 'peca') return 'peca';
  if (step === 'peca' && option === 'seta') return 'seta';
  return step;
}

// ---------- professor ao vivo (F2) ----------

const NOME_PECA: Record<string, string> = { p: 'um peão', n: 'um cavalo', b: 'um bispo', r: 'uma torre', q: 'a dama', k: 'o rei' };

/** Aviso curto ANTES do lance do aluno: mate em 1 do bot ou peça sua pendurada. null = nada a dizer. */
export function liveWarning(fen: string, player: Side): string | null {
  const opp: Side = player === 'w' ? 'b' : 'w';
  // Mate em 1 do adversário: vira a vez só na FEN (sem alterar a posição real).
  try {
    const parts = fen.split(' ');
    parts[1] = opp; parts[3] = '-';
    if (!new Chess(fen).inCheck()) {
      const threats = mateThreat(parts.join(' '));
      if (threats.length > 0) return 'Cuidado: o adversário ameaça dar xeque-mate no próximo lance.';
    }
  } catch { /* FEN sem rei em xeque válido: ignora */ }
  const hang = hangingPieces(fen, player).filter((f) => f.tipo === 'pecaPendurada').sort((a, b) => PIECE_VALUE[b.peca] - PIECE_VALUE[a.peca]);
  if (hang.length > 0) {
    const h = hang[0];
    return `Atenção: ${NOME_PECA[h.peca]} sua em ${h.casas[0]} está ${h.motivo === 'sem-defesa' ? 'sem defesa' : 'atacada por uma peça menor'}.`;
  }
  return null;
}

/** Fala do professor depois do lance do aluno; null = lance aceitável (não interrompe). */
export function liveVerdict(c: Classificacao, melhorSan?: string): string | null {
  const dica = melhorSan ? ` O motor preferia ${sanPt(melhorSan)}.` : '';
  if (c === 'capivarada') return `Opa, esse lance foi uma capivarada: joga fora a vantagem.${dica}`;
  if (c === 'erro') return `Esse lance é um erro.${dica}`;
  return null;
}

interface Placar { scoreCp: number | null; mate: number | null }

/**
 * Classifica o lance do aluno comparando a análise ANTES (vez do aluno) e DEPOIS (vez do adversário).
 * Placares são de quem joga em cada FEN.
 */
export function liveClassify(antes: Placar, depois: Placar, mover: Side, fenDepois?: string): { cls: Classificacao; loss: number } {
  if (fenDepois && ehDeLivro(fenDepois)) return { cls: 'otimo', loss: 0 };
  const turnoDepois: Side = mover === 'w' ? 'b' : 'w';
  const a = toWhitePerspective(antes, mover);
  const d = toWhitePerspective(depois, turnoDepois);
  const loss = cpLossFromScores(scoreToCp(a.scoreCp, a.mate), scoreToCp(d.scoreCp, d.mate), mover);
  return { cls: classifyMove(loss), loss };
}
