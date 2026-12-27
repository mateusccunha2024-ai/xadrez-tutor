import { describe, expect, it } from 'vitest';
import { BOARD_MATERIALS, BOARD_MATERIAL_BY_ID, BOARDS, boardCss, getBoardMaterial, isBoardId } from './boards';
import { PIECE_SETS, applyCollection, earnedPrizes, newRewards, piecesCss, unlockedBoards, unlockedPieces, winStats, type GameLite } from './collection';
import { soundFor } from '../platform/sound';
import { parseSettings } from '../platform/settings';

const win = (opponentRating: number, extra: Partial<GameLite> = {}): GameLite => ({ result: 1, opponentRating, ...extra });

describe('tabuleiros', () => {
  it('tem ~10 modelos e cada SVG é uma imagem única 8x8 sem padrão repetido de casas', () => {
    expect(BOARDS.length).toBeGreaterThanOrEqual(10);
    for (const b of BOARDS) {
      const css = boardCss(b.id);
      if (b.id === 'tema') { expect(css).toBeNull(); continue; }
      const svg = decodeURIComponent(css!.slice('url("data:image/svg+xml,'.length, -2));
      expect(svg).toContain('viewBox="0 0 8 8"');
      expect(svg.match(/<rect x="\d" y="\d" width="1" height="1"\/>/g)!.length % 32).toBe(0);
    }
    expect(isBoardId('madeira')).toBe(true);
    expect(isBoardId('x')).toBe(false);
  });
  it('cada tabuleiro tem perfil de material 2.5D válido', () => {
    expect(BOARDS.every((b) => BOARD_MATERIAL_BY_ID[b.id] !== undefined)).toBe(true);
    for (const material of Object.values(BOARD_MATERIALS)) {
      for (const value of Object.values(material)) expect(value).toBeGreaterThanOrEqual(0);
      for (const value of Object.values(material)) expect(value).toBeLessThanOrEqual(1);
    }
    expect(getBoardMaterial('marmore')).toEqual(BOARD_MATERIALS.marble);
    expect(getBoardMaterial('contraste')).toEqual(BOARD_MATERIALS.highContrast);
    expect(getBoardMaterial('oceano').reflectivity).toBeGreaterThan(getBoardMaterial('madeira').reflectivity);
    expect(BOARD_MATERIALS.neon.emission).toBeGreaterThan(0);
    expect(BOARD_MATERIALS.highContrast.emission).toBe(0);
  });
});

describe('desbloqueios', () => {
  it('começa com 6 tabuleiros e 3 conjuntos (os originais já vêm liberados)', () => {
    expect(unlockedBoards([])).toEqual(['tema', 'classica', 'torneio', 'gelo', 'noite', 'madeira']);
    expect(unlockedPieces([])).toEqual(['cburnett', 'lume', 'cristal']);
  });
  it('vitória libera por chave; derrota, empate, amigo e sem rating não contam', () => {
    const g: GameLite[] = [win(500, { opponentKey: 'sf1' }), { result: 0, opponentRating: 800 }, { result: 0.5, opponentRating: 1300 }, win(0), win(800, { rated: false })];
    expect(earnedPrizes(g)).toEqual(['board:marmore']);
    expect(unlockedBoards(earnedPrizes(g))).toContain('marmore');
  });
  it('partida antiga sem chave usa o rating; 1100 e 1500 contam para os dois tipos', () => {
    expect([...winStats([win(1100)]).keys].sort()).toEqual(['maia1100', 'sf3']);
    expect(winStats([win(1900)]).keys.has('maia1900')).toBe(true);
  });
  it('chave distingue Stockfish 3 de Maia 1100', () => {
    expect([...winStats([win(1100, { opponentKey: 'maia1100' })]).keys]).toEqual(['maia1100']);
  });
  it('conjuntos de peças liberam por total de vitórias', () => {
    const g = Array.from({ length: 5 }, () => win(500, { opponentKey: 'sf1' }));
    expect(unlockedPieces(earnedPrizes(g))).toEqual(['cburnett', 'chessnut', 'lume', 'cristal']);
  });
  it('newRewards ignora o que já foi visto', () => {
    const g = [win(500, { opponentKey: 'sf1' }), win(800, { opponentKey: 'sf2' })];
    expect(newRewards(g, []).map((r) => r.id)).toEqual(['sf1', 'sf2']);
    expect(newRewards(g, ['sf1']).map((r) => r.id)).toEqual(['sf2']);
  });
  it('todo prêmio aponta para um item que existe', () => {
    for (const k of earnedPrizes(Array.from({ length: 40 }, (_, i) => win([500, 800, 1100, 1300, 1500, 1900][i % 6], { opponentKey: ['sf1', 'sf2', 'sf3', 'sf4', 'sf5', 'maia1100', 'maia1500', 'maia1900'][i % 8] })))) {
      const [kind, id] = k.split(':');
      expect(kind === 'board' ? BOARDS.some((b) => b.id === id) : PIECE_SETS.some((p) => p.id === id)).toBe(true);
    }
  });
  it('CSS das peças só para conjuntos externos', () => {
    expect(piecesCss('cburnett')).toBe('');
    expect(piecesCss('fantasy', './')).toContain('piece.knight.black{background-image:url("./pieces/fantasy/bN.svg")}');
  });
});

describe('settings da coleção e som', () => {
  it('aplica os parâmetros de material no root sem alterar a seleção de peças', () => {
    const vars = new Map<string, string>();
    const style = { setProperty: (key: string, value: string) => vars.set(key, value), removeProperty: (key: string) => vars.delete(key) };
    const doc = { documentElement: { style }, getElementById: () => null } as unknown as Document;
    applyCollection({ tabuleiro: 'marmore', pecas: 'cburnett' }, doc);
    expect(vars.get('--board-roughness')).toBe(String(BOARD_MATERIALS.marble.roughness));
    expect(vars.get('--board-relief')).toBe(String(BOARD_MATERIALS.marble.relief));
    expect(vars.get('--board-grain')).toBe(String(BOARD_MATERIALS.marble.grain));
    expect(vars.get('--board-reflectivity')).toBe(String(BOARD_MATERIALS.marble.reflectivity));
    expect(vars.get('--board-emission')).toBe(String(BOARD_MATERIALS.marble.emission));
    expect(vars.get('--board-emission-blur')).toBe(`${Math.round(BOARD_MATERIALS.marble.emission * 22)}px`);
  });
  it('sanitiza escolhas inválidas', () => {
    const s = parseSettings(JSON.stringify({ tabuleiro: 'marmore', pecas: '../x', somLance: 'alto', vistos: ['sf1', 'zzz', 3] }));
    expect(s).toMatchObject({ tabuleiro: 'marmore', pecas: 'cburnett', somLance: 'madeira', vistos: ['sf1'] });
    expect(parseSettings(null)).toMatchObject({ tabuleiro: 'tema', pecas: 'cburnett', somLance: 'madeira', vistos: [] });
  });
  it('tipo do som: lance, captura, xeque, sem mudança', () => {
    const a = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const b = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const c = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    const d = 'rnbqkbnr/ppp1pppp/8/8/3P4/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    expect(soundFor(null, a, false)).toBeNull();
    expect(soundFor(a, a, false)).toBeNull();
    expect(soundFor(a, b, false)).toBe('move');
    expect(soundFor(c, d, false)).toBe('move');
    expect(soundFor('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', c, false)).toBe('capture');
    expect(soundFor(a, b, true)).toBe('check');
  });
});
