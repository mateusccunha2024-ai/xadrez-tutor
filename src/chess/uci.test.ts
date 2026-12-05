import { describe, expect, it } from 'vitest';
import { parseBestMove, parseInfo } from './uci';

describe('parseInfo', () => {
  it('lê score cp e pv', () => {
    const r = parseInfo('info depth 12 seldepth 18 multipv 1 score cp 34 nodes 100 nps 5 pv e2e4 e7e5 g1f3');
    expect(r).toEqual({ depth: 12, scoreCp: 34, mate: null, pv: ['e2e4', 'e7e5', 'g1f3'] });
  });
  it('lê mate', () => {
    expect(parseInfo('info depth 5 score mate -2 pv h5f7')).toEqual({ depth: 5, scoreCp: null, mate: -2, pv: ['h5f7'] });
  });
  it('ignora sem score e bounds', () => {
    expect(parseInfo('info string NNUE enabled')).toBeNull();
    expect(parseInfo('info depth 3 currmove e2e4')).toBeNull();
    expect(parseInfo('info depth 8 score cp 20 lowerbound pv e2e4')).toBeNull();
    expect(parseInfo('info depth 8 score cp 20 upperbound pv e2e4')).toBeNull();
    expect(parseInfo('bestmove e2e4')).toBeNull();
  });
  it('aceita sem pv', () => {
    expect(parseInfo('info depth 1 score cp -15')?.pv).toEqual([]);
  });
});

describe('parseBestMove', () => {
  it('com ponder', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toEqual({ bestMove: 'e2e4', ponder: 'e7e5' });
  });
  it('sem ponder', () => {
    expect(parseBestMove('bestmove g1f3')).toEqual({ bestMove: 'g1f3' });
  });
  it('(none)', () => {
    expect(parseBestMove('bestmove (none)')).toEqual({ bestMove: null });
  });
  it('outra linha', () => {
    expect(parseBestMove('readyok')).toBeNull();
  });
});
