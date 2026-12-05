import { describe, expect, it } from 'vitest';
import { deleteStudy, fenAt, fenFromPlacement, loadStudies, parseImport, pgnOf, placementFromFen, playAt, saveStudy, squareFromPoint, validateBuilt } from './logic';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('tabuleiro de análise', () => {
  it('importa FEN e PGN, com erro amigável', () => {
    expect(parseImport(START)).toMatchObject({ ok: true, sans: [] });
    const p = parseImport('1. e4 e5 2. Nf3 Nc6');
    expect(p).toMatchObject({ ok: true, sans: ['e4', 'e5', 'Nf3', 'Nc6'] });
    expect(parseImport('lixo qualquer').ok).toBe(false);
    expect(parseImport('8/8/8/8/8/8/8/8 w - - 0 1').ok).toBe(false);
    expect(parseImport('   ').ok).toBe(false);
  });
  it('navega e joga cortando o resto', () => {
    const s = ['e4', 'e5', 'Nf3'];
    expect(fenAt(START, s, 0)).toBe(START);
    expect(fenAt(START, s, 2)).toContain('4p3/4P3');
    expect(playAt(START, s, 1, 'c7', 'c5')?.sans).toEqual(['e4', 'c5']);
    expect(playAt(START, s, 1, 'a1', 'a5')).toBeNull();
    expect(pgnOf(START, s)).toContain('1. e4 e5 2. Nf3');
  });
  it('estudos: salvar, abrir e apagar', () => {
    const st = mem();
    const l = saveStudy('Meu estudo', '1. e4 e5', st, 1);
    expect(loadStudies(st)).toHaveLength(1);
    expect(deleteStudy(l[0]!.id, st)).toHaveLength(0);
    expect(loadStudies({ getItem: () => 'x{', setItem: () => {} })).toEqual([]);
  });
  it('montar posição valida', () => {
    const p = placementFromFen(START);
    expect(p.get('e1')).toBe('K');
    expect(validateBuilt(fenFromPlacement(p, 'w'))).toBeNull();
    p.delete('e1');
    expect(validateBuilt(fenFromPlacement(p, 'w'))).toMatch(/rei/);
    const q = placementFromFen('8/8/8/8/8/8/8/K6k w - - 0 1');
    q.set('a8', 'P');
    expect(validateBuilt(fenFromPlacement(q, 'w'))).toMatch(/Peões/);
    const c = placementFromFen('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1');
    expect(validateBuilt(fenFromPlacement(c, 'w'))).toMatch(/xeque/);
  });
  it('casa pelo clique', () => {
    const r = { left: 0, top: 0, width: 80, height: 80 };
    expect(squareFromPoint(5, 5, r, 'white')).toBe('a8');
    expect(squareFromPoint(5, 5, r, 'black')).toBe('h1');
    expect(squareFromPoint(90, 5, r, 'white')).toBeNull();
  });
});
