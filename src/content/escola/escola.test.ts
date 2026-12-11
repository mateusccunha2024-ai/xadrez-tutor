import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { LICOES, TRILHAS, licaoPorId } from './index';

describe('Escola: conteúdo', () => {
  it('ids únicos, trilhas válidas e campos preenchidos', () => {
    expect(new Set(LICOES.map((l) => l.id)).size).toBe(LICOES.length);
    const trilhas = new Set(TRILHAS.map((t) => t.id));
    for (const l of LICOES) {
      expect(trilhas.has(l.trilha), l.id).toBe(true);
      expect(l.titulo.length, l.id).toBeGreaterThan(2);
      expect(l.resumo.length, l.id).toBeGreaterThan(10);
      expect(l.ideias.length, `${l.id} ideias`).toBeGreaterThanOrEqual(3);
      expect(l.ideias.length, `${l.id} ideias`).toBeLessThanOrEqual(5);
      expect(Object.keys(l.notas).length, `${l.id} notas`).toBeGreaterThanOrEqual(2);
    }
  });
  it('quantidades mínimas por trilha', () => {
    const n = (t: string) => LICOES.filter((l) => l.trilha === t).length;
    expect(n('fundamentos')).toBeGreaterThanOrEqual(12);
    expect(n('aberturas-brancas') + n('aberturas-pretas')).toBeGreaterThanOrEqual(20);
    expect(n('gambitos')).toBeGreaterThanOrEqual(11);
    expect(n('estrategia')).toBeGreaterThanOrEqual(9);
    expect(n('armadilhas')).toBeGreaterThanOrEqual(10);
    expect(licaoPorId('ab-london')).toBeTruthy();
  });
  it('toda linha tem lances legais, tamanho certo e notas dentro da linha', () => {
    for (const l of LICOES) {
      const max = l.trilha === 'armadilhas' ? 24 : 14;
      expect(l.lance.length, `${l.id} tamanho`).toBeGreaterThanOrEqual(6);
      expect(l.lance.length, `${l.id} tamanho`).toBeLessThanOrEqual(max);
      const g = new Chess();
      for (const san of l.lance) {
        let ok = true;
        try { g.move(san); } catch { ok = false; }
        expect(ok, `${l.id}: lance ilegal ${san}`).toBe(true);
      }
      for (const k of Object.keys(l.notas)) expect(Number(k), `${l.id} nota fora`).toBeLessThan(l.lance.length);
    }
  });
});
