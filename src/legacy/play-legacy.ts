import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import '../ui/style.css';

import { Chess, type Square } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';

import { Engine } from '../chess/engine';
import { LEVELS, EVAL_DEPTH } from '../chess/levels';
import { evalBarPercent, formatEval, toWhitePerspective } from '../chess/eval';

type Color = 'w' | 'b';
type Analysis = Awaited<ReturnType<Engine['analyze']>>;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const statusEl = $<HTMLParagraphElement>('status');
const evalFill = $<HTMLDivElement>('evalFill');
const evalText = $<HTMLSpanElement>('evalText');
const levelSel = $<HTMLSelectElement>('level');
const colorSel = $<HTMLSelectElement>('color');
const hintBtn = $<HTMLButtonElement>('hint');
const undoBtn = $<HTMLButtonElement>('undo');
const hintText = $<HTMLParagraphElement>('hintText');

const LEVEL_KEY = 'xt.level';
const COLOR_KEY = 'xt.color';

for (const lv of LEVELS) {
  const opt = document.createElement('option');
  opt.value = String(lv.id);
  opt.textContent = lv.nome;
  levelSel.append(opt);
}
levelSel.value = localStorage.getItem(LEVEL_KEY) ?? String(LEVELS[0].id);
colorSel.value = localStorage.getItem(COLOR_KEY) ?? 'w';

const game = new Chess();
let player: Color = colorSel.value === 'b' ? 'b' : 'w';
let busy = false;
let lastAnalysis: { fen: string; result: Analysis } | null = null;
let engineReady = false;
let engineFailed = false;
let gen = 0; // muda a cada nova partida/desfazer; descarta respostas antigas do motor

const engine = new Engine(new URL('engine/stockfish-19-lite-single.js', document.baseURI).href);

const board: Api = Chessground($('board'), {
  orientation: player === 'w' ? 'white' : 'black',
  movable: { free: false, color: undefined, showDests: true },
  premovable: { enabled: false },
  animation: { duration: 200 },
  drawable: { enabled: true },
  events: { move: onUserMove },
});

function currentLevel() {
  return LEVELS.find((l) => String(l.id) === levelSel.value) ?? LEVELS[0];
}

function legalDests(): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const m of game.moves({ verbose: true })) {
    const list = dests.get(m.from as Key) ?? [];
    list.push(m.to as Key);
    dests.set(m.from as Key, list);
  }
  return dests;
}

function lastMoveKeys(): Key[] | undefined {
  const h = game.history({ verbose: true });
  const m = h[h.length - 1];
  return m ? [m.from as Key, m.to as Key] : undefined;
}

function syncBoard() {
  const turn = game.turn();
  const canMove = engineReady && !busy && !game.isGameOver() && turn === player;
  board.set({
    fen: game.fen(),
    turnColor: turn === 'w' ? 'white' : 'black',
    check: game.inCheck(),
    lastMove: lastMoveKeys(),
    movable: { color: canMove ? (player === 'w' ? 'white' : 'black') : undefined, dests: canMove ? legalDests() : new Map() },
  });
  hintBtn.disabled = !canMove;
  undoBtn.disabled = busy || game.history().length < 2;
}

function gameOverText(): string | null {
  if (game.isCheckmate()) return game.turn() === player ? 'Xeque-mate. O computador venceu.' : 'Xeque-mate! Você venceu.';
  if (game.isStalemate()) return 'Empate por afogamento.';
  if (game.isThreefoldRepetition()) return 'Empate por repetição.';
  if (game.isInsufficientMaterial()) return 'Empate: material insuficiente.';
  if (game.isDraw()) return 'Empate.';
  return null;
}

function setStatus() {
  const over = gameOverText();
  if (over) statusEl.textContent = over;
  else if (engineFailed) statusEl.textContent = 'O motor de xadrez parou. Feche e abra o app de novo.';
  else if (!engineReady) statusEl.textContent = 'Carregando o motor…';
  else if (game.turn() === player) statusEl.textContent = game.inCheck() ? 'Sua vez — você está em xeque!' : 'Sua vez.';
  else statusEl.textContent = 'O computador está pensando…';
}

function showEval(a: Analysis, fenTurn: Color) {
  const w = toWhitePerspective({ scoreCp: a.scoreCp, mate: a.mate }, fenTurn);
  const pct = evalBarPercent(w.scoreCp, w.mate);
  evalFill.style.width = `${pct}%`;
  evalText.textContent = formatEval(w.scoreCp, w.mate);
}

async function evaluate() {
  const fen = game.fen();
  if (game.isGameOver() || !engineReady) return;
  let result: Analysis;
  try {
    result = await engine.analyze(fen, { depth: EVAL_DEPTH, skill: 20 });
  } catch {
    return engineError();
  }
  if (fen !== game.fen()) return; // posição mudou durante a análise
  lastAnalysis = { fen, result };
  showEval(result, fen.split(' ')[1] as Color);
}

function applyUci(uci: string): boolean {
  try {
    game.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] ?? 'q' });
    return true;
  } catch {
    return false;
  }
}

function engineError() {
  engineFailed = true;
  engineReady = false;
  busy = false;
  syncBoard();
  statusEl.textContent = 'O motor de xadrez parou. Feche e abra o app de novo.';
}

async function botMove() {
  if (game.isGameOver() || game.turn() === player || !engineReady) return;
  const myGen = gen;
  busy = true;
  setStatus();
  syncBoard();
  const lv = currentLevel();
  const fen = game.fen();
  let moved = false;
  try {
    const r = await engine.analyze(fen, { depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill });
    if (myGen !== gen) return; // partida mudou: ignora a resposta antiga
    if (fen === game.fen() && r.bestMove) moved = applyUci(r.bestMove);
  } catch {
    if (myGen === gen) engineError();
    return;
  }
  busy = false;
  if (!moved) {
    syncBoard();
    statusEl.textContent = 'O computador não encontrou um lance. Comece uma nova partida.';
    return;
  }
  afterMove();
}

function afterMove() {
  lastAnalysis = null;
  hintText.textContent = '';
  board.setAutoShapes([]);
  syncBoard();
  setStatus();
  if (game.isGameOver()) return;
  if (game.turn() === player) {
    void evaluate();
  } else {
    void botMove();
  }
}

function onUserMove(orig: Key, dest: Key) {
  // Promoção automática para dama nesta etapa.
  if (!applyUci(`${orig}${dest}`)) {
    syncBoard();
    return;
  }
  afterMove();
}

async function showHint() {
  if (game.turn() !== player || busy) return;
  hintText.textContent = 'Procurando a melhor jogada…';
  if (!lastAnalysis || lastAnalysis.fen !== game.fen()) await evaluate();
  const best = lastAnalysis?.fen === game.fen() ? lastAnalysis.result.bestMove : null;
  if (!best) {
    hintText.textContent = 'Sem dica para esta posição.';
    return;
  }
  const from = best.slice(0, 2) as Key;
  const to = best.slice(2, 4) as Key;
  const piece = game.get(from as Square);
  const names: Record<string, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
  board.setAutoShapes([{ orig: from, dest: to, brush: 'green' }]);
  hintText.textContent = `Dica: ${piece ? names[piece.type] : 'peça'} de ${from} para ${to}.`;
}

function newGame() {
  if (!engineReady) return;
  gen++;
  busy = false;
  player = colorSel.value === 'b' ? 'b' : 'w';
  localStorage.setItem(COLOR_KEY, player);
  game.reset();
  board.set({ orientation: player === 'w' ? 'white' : 'black' });
  evalFill.style.width = '50%';
  evalText.textContent = '0.0';
  afterMove();
}

function undo() {
  if (busy || !engineReady) return;
  gen++;
  // Volta o lance do computador e o seu.
  game.undo();
  if (game.turn() !== player) game.undo();
  afterMove();
}

$('newGame').addEventListener('click', newGame);
hintBtn.addEventListener('click', () => void showHint());
undoBtn.addEventListener('click', undo);
levelSel.addEventListener('change', () => localStorage.setItem(LEVEL_KEY, levelSel.value));

syncBoard();
engine
  .init()
  .then(() => {
    engineReady = true;
    afterMove();
  })
  .catch(() => {
    engineFailed = true;
    statusEl.textContent = 'Não foi possível carregar o motor de xadrez.';
  });
