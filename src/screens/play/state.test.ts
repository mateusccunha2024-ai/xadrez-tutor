import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { PlayGame, hintAdvance, hintView, opponentName, opponentRating, parseOpponent } from './state';

const sf = { kind: 'stockfish', level: 1 } as const;

describe('PlayGame', () => {
  it('só aceita lance do aluno na vez dele e ilegal volta null', () => {
    const g = new PlayGame('w', sf);
    expect(g.playerMove('e7', 'e5')).toBeNull();
    expect(g.playerMove('e2', 'e4')).not.toBeNull();
    expect(g.playerMove('d2', 'd4')).toBeNull(); // vez do bot
    expect(g.botMove('e7e5')).not.toBeNull();
    expect(g.plies).toBe(2);
  });

  it('desfazer remove o lance do bot e o do aluno e muda o gen', () => {
    const g = new PlayGame('w', sf);
    expect(g.canUndo).toBe(false);
    g.playerMove('e2', 'e4'); g.botMove('e7e5');
    const gen = g.gen;
    expect(g.undo()).toBe(true);
    expect(g.plies).toBe(0);
    expect(g.gen).toBe(gen + 1);
    expect(g.undo()).toBe(false);
  });

  it('com pretas não desfaz o primeiro lance do bot', () => {
    const g = new PlayGame('b', sf);
    g.botMove('e2e4');
    expect(g.canUndo).toBe(false);
    g.playerMove('e7', 'e5'); g.botMove('g1f3');
    expect(g.canUndo).toBe(true);
    g.undo();
    expect(g.plies).toBe(1);
  });

  it('resultado: mate, desistência e empate', () => {
    const g = new PlayGame('w', sf);
    for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4']] as const) { g.chess.move({ from: f, to: t }); }
    g.chess.move({ from: 'd8', to: 'h4' });
    expect(g.outcome()).toMatchObject({ over: true, result: 0, reason: 'mate' });

    const r = new PlayGame('w', sf);
    r.resign();
    expect(r.outcome()).toMatchObject({ over: true, result: 0, reason: 'desistencia' });
    expect(r.gen).toBe(1);

    const d = new PlayGame('w', sf);
    d.chess.load('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(d.outcome()).toMatchObject({ over: true, result: 0.5, reason: 'afogamento' });
  });

  it('promoção chega com a peça escolhida e a lista textual usa notação PT', () => {
    const g = new PlayGame('w', sf);
    g.chess.load('8/4P3/8/8/8/8/k7/4K3 w - - 0 1');
    const list = g.legalMoves();
    expect(list.some((m) => m.uci === 'e7e8n')).toBe(true);
    expect(list.some((m) => m.text.startsWith('R'))).toBe(true); // Rei (K -> R)
    expect(g.playerMove('e7', 'e8', 'n')?.promotion).toBe('n');
  });

  it('dests só na vez do aluno; fenHistory acompanha os lances', () => {
    const g = new PlayGame('w', sf);
    expect(g.dests().get('e2')).toContain('e4');
    g.playerMove('e2', 'e4');
    expect(g.dests().size).toBe(0);
    expect(g.fenHistory()).toHaveLength(2);
    expect(g.uciMoves()).toEqual(['e2e4']);
  });

  it('rated cai com dica; minutos têm piso 1', () => {
    const g = new PlayGame('w', sf, 0);
    expect(g.rated).toBe(true);
    g.hints++;
    expect(g.rated).toBe(false);
    expect(g.minutes(5_000)).toBe(1);
    expect(g.minutes(10 * 60_000)).toBe(10);
  });
});

describe('adversário', () => {
  it('rating e nome', () => {
    expect(opponentRating({ kind: 'maia', rating: 1500 })).toBe(1500);
    expect(opponentRating({ kind: 'stockfish', level: 5 })).toBe(1500);
    expect(opponentName({ kind: 'maia', rating: 1100 })).toBe('Bot humano 1100');
    expect(opponentName(sf)).toContain('Iniciante');
  });
  it('parseOpponent cai no padrão se inválido', () => {
    expect(parseOpponent('lixo')).toEqual(sf);
    expect(parseOpponent(JSON.stringify({ kind: 'maia', rating: 1234 }))).toEqual(sf);
    expect(parseOpponent(JSON.stringify({ kind: 'maia', rating: 1900 }))).toEqual({ kind: 'maia', rating: 1900 });
  });
});

describe('dica socrática', () => {
  const fen = new Chess().fen();
  it('pergunta primeiro, peça depois, seta só no fim', () => {
    const a = hintView('pergunta', fen, 'e2e4');
    expect(a.arrow).toBeUndefined();
    expect(a.highlight).toBeUndefined();
    const b = hintView('peca', fen, 'e2e4');
    expect(b.highlight).toBe('e2');
    expect(b.arrow).toBeUndefined();
    const c = hintView('seta', fen, 'g1f3');
    expect(c.arrow).toEqual({ from: 'g1', to: 'f3' });
    expect(c.text).toContain('Cf3');
  });
  it('avanço de passos', () => {
    expect(hintAdvance('pergunta', 'peca')).toBe('peca');
    expect(hintAdvance('peca', 'seta')).toBe('seta');
    expect(hintAdvance('peca', 'cancel')).toBeNull();
    expect(hintAdvance('seta', 'cancel')).toBeNull();
  });
});

describe('partida entre amigos', () => {
  const am = { kind: 'amigo' } as const;
  it('adversário: nome, rating marcador 0 e parse', () => {
    expect(opponentName(am)).toContain('Amigo');
    expect(opponentRating(am)).toBe(0);
    expect(parseOpponent(JSON.stringify(am))).toEqual(am);
  });
  it('os dois lados jogam, sem bot, sem rating', () => {
    const g = new PlayGame('b', am); // cor do aluno é ignorada
    expect(g.player).toBe('w');
    expect(g.botTurn).toBe(false);
    expect(g.rated).toBe(false);
    expect(g.playerMove('e2', 'e4')).not.toBeNull();
    expect(g.isPlayerTurn).toBe(true);
    expect(g.dests().get('e7')).toContain('e5');
    expect(g.playerMove('e7', 'e5')).not.toBeNull();
    expect(g.undo()).toBe(true); // desfaz só um lance
    expect(g.plies).toBe(1);
  });
  it('resultado: mate das pretas, desistência de quem está na vez', () => {
    const g = new PlayGame('w', am);
    for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) g.playerMove(f, t);
    expect(g.outcome()).toMatchObject({ over: true, result: 0, reason: 'mate', text: expect.stringContaining('Pretas') });
    const r = new PlayGame('w', am);
    r.playerMove('e2', 'e4');
    r.resign(); // vez das pretas: pretas desistem
    expect(r.outcome()).toMatchObject({ over: true, result: 1, reason: 'desistencia' });
  });
});

import { liveClassify, liveVerdict, liveWarning } from './state';

describe('professor ao vivo (F2)', () => {
  it('avisa de peça pendurada e de mate em 1', () => {
    // brancas: dama em h5 ameaça Qxf7#; vez das pretas = aluno preto
    const mate = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 5 4';
    expect(liveWarning(mate, 'b')).toMatch(/xeque-mate/);
    expect(liveWarning('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'w')).toBeNull();
    const pendurada = '4k3/8/8/8/3q4/8/8/R3K3 w - - 0 1'; // dama preta em d4 ataca a torre solta em a1
    expect(liveWarning(pendurada, 'w')).toMatch(/Atenção|Cuidado/);
  });

  it('classifica e fala só em erro/capivarada', () => {
    // antes +50 (brancas), depois -300 (vez das pretas ve +300 → placar do pretas = +300)
    const r = liveClassify({ scoreCp: 50, mate: null }, { scoreCp: 300, mate: null }, 'w');
    expect(r.cls).toBe('capivarada');
    expect(liveVerdict(r.cls, 'Nf3')).toMatch(/capivarada/);
    expect(liveVerdict('bom')).toBeNull();
    expect(liveClassify({ scoreCp: 50, mate: null }, { scoreCp: -45, mate: null }, 'w').cls).toBe('otimo');
  });
});
