import { describe, expect, it } from 'vitest';
import { MOVE_CLASS, MOVE_CLASS_ORDER, moveClassA11y } from './moves';
import { clampPercent, evalDescription, isPromotion, pieceAt, toAutoShapes } from './board-logic';
import { mascotSrc, EXPRESSIONS } from './Mascot';
import { matchRoute, parseHash } from '../app/router';
import { navItems, routes } from '../app/routes';
import fs from 'node:fs';

describe('classificação de lance', () => {
  it('cada classe tem ícone e rótulo distintos (nunca só cor)', () => {
    const icons = new Set(MOVE_CLASS_ORDER.map((k) => MOVE_CLASS[k].icon));
    const labels = new Set(MOVE_CLASS_ORDER.map((k) => MOVE_CLASS[k].label));
    expect(icons.size).toBe(5);
    expect(labels.size).toBe(5);
    expect(moveClassA11y('capivarada')).toBe('Capivarada (??)');
  });
});

describe('tabuleiro', () => {
  const fen = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1';
  it('lê peças do FEN', () => {
    expect(pieceAt(fen, 'e7')).toBe('P');
    expect(pieceAt(fen, 'a2')).toBe('k');
    expect(pieceAt(fen, 'd4')).toBeUndefined();
  });
  it('detecta promoção', () => {
    expect(isPromotion(fen, 'e7', 'e8')).toBe(true);
    expect(isPromotion(fen, 'e1', 'e2')).toBe(false);
    expect(isPromotion('4k3/8/8/8/8/8/p7/4K3 b - - 0 1', 'a2', 'a1')).toBe(true);
  });
  it('monta shapes e descrições', () => {
    expect(toAutoShapes([{ from: 'a1', to: 'a2' }], [{ square: 'c3', tone: 'red' }])).toEqual([
      { orig: 'c3', brush: 'red' }, { orig: 'a1', dest: 'a2', brush: 'green' },
    ]);
    expect(evalDescription('+2.0', 80)).toContain('brancas');
    expect(evalDescription('-2.0', 20)).toContain('pretas');
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent(NaN)).toBe(50);
  });
});

describe('mascote', () => {
  it('cada expressão tem SVG em public/brand', () => {
    for (const e of EXPRESSIONS) {
      expect(fs.existsSync('public/brand/clever-hans.png')).toBe(true);
      expect(mascotSrc(e, './')).toBe('./brand/clever-hans.png');
    }
    expect(fs.existsSync('public/brand/icon.svg')).toBe(true);
  });
});

describe('roteador', () => {
  it('interpreta o hash', () => {
    expect(parseHash('')).toEqual({ path: '/', query: {} });
    expect(parseHash('#/play/?lvl=3&c=b')).toEqual({ path: '/play', query: { lvl: '3', c: 'b' } });
  });
  it('rota desconhecida cai no início', () => {
    expect(matchRoute(routes, '/nada').path).toBe('/');
    expect(matchRoute(routes, '/design').path).toBe('/design');
  });
  it('barra inferior: Início · Treinar · Jogar · Liga · Perfil', () => {
    expect(navItems.map((n) => n.label)).toEqual(['Início', 'Treinar', 'Jogar', 'Liga', 'Perfil']);
    expect(navItems.map((n) => n.href)).toEqual(['#/', '#/train', '#/play', '#/rankings', '#/profile']);
    // fora da barra, mas continuam com rota e marcam uma aba
    expect(routes.find((r) => r.path === '/amigos')?.nav).toBe('profile');
    expect(routes.find((r) => r.path === '/assistir')?.nav).toBe('profile');
    expect(routes.find((r) => r.path === '/chesscom')?.nav).toBe('play');
    for (const n of navItems) expect(routes.some((r) => r.nav === n.key && '#' + r.path === n.href)).toBe(true);
  });
});

import { endMarks, squarePos } from './board-logic';
describe('efeitos do tabuleiro', () => {
  it('posição da casa nas duas orientações', () => {
    expect(squarePos('a1', 'white')).toEqual({ left: 0, top: 87.5 });
    expect(squarePos('a1', 'black')).toEqual({ left: 87.5, top: 0 });
  });
  it('marca mate e empate nos reis', () => {
    expect(endMarks('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toEqual([{ sq: 'e8', kind: 'vence' }, { sq: 'e1', kind: 'perde' }]);
    expect(endMarks('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').map((m) => m.kind)).toEqual(['empate', 'empate']);
    expect(endMarks('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toEqual([]);
  });
});
