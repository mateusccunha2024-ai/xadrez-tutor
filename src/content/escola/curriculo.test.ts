import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { AREAS, NIVEIS, PARTIDAS_MESTRE, type Exercicio } from './index';

const todos = (): Exercicio[] => NIVEIS.flatMap((n) => n.licoes.flatMap((l) => [l.demo, ...l.exercicios]));

describe('Escola H1: currículo em 8 níveis', () => {
  it('tem 8 níveis com faixas de rating contínuas até o nível mestre', () => {
    expect(NIVEIS.map((n) => n.nome)).toEqual(['Peão', 'Cavalo', 'Bispo', 'Torre', 'Dama', 'Rei', 'Mestre', 'Grande Mestre']);
    expect(NIVEIS.map((n) => [n.de, n.ate])).toEqual([[0, 800], [800, 1100], [1100, 1400], [1400, 1700], [1700, 1900], [1900, 2100], [2100, 2300], [2300, null]]);
    NIVEIS.forEach((n, i) => expect(n.n).toBe(i + 1));
  });
  it('cada nível tem lições completas: objetivo, explicação, demonstração, 5–10 exercícios e partida temática', () => {
    const ids = new Set<string>();
    for (const n of NIVEIS) {
      expect(n.licoes.length, `nível ${n.n}`).toBeGreaterThanOrEqual(3);
      for (const l of n.licoes) {
        expect(ids.has(l.id), `id repetido ${l.id}`).toBe(false); ids.add(l.id);
        expect(l.nivel).toBe(n.n);
        expect(l.objetivo.length).toBeGreaterThan(10);
        expect(l.explicacao.length).toBeGreaterThanOrEqual(2);
        expect(l.demoNota.length).toBeGreaterThan(10);
        expect(l.exercicios.length, l.id).toBeGreaterThanOrEqual(5);
        expect(l.exercicios.length, l.id).toBeLessThanOrEqual(10);
        expect(AREAS.some((a) => a.id === l.area)).toBe(true);
        expect(() => new Chess(l.partida.fen), `${l.id} partida`).not.toThrow();
        expect(new Chess(l.partida.fen).turn()).toBe(l.partida.lado);
        expect(l.partida.foco.length).toBeGreaterThan(5);
      }
    }
  });
  it('toda posição é legal e toda solução é uma linha legal; "mate em N" termina em xeque-mate', () => {
    const vistos = new Set<string>();
    for (const e of todos()) {
      expect(vistos.has(e.id), `id repetido ${e.id}`).toBe(false); vistos.add(e.id);
      const g = new Chess(e.fen);
      expect(g.isGameOver(), `${e.id} já acabou`).toBe(false);
      expect(e.solucao.length, e.id).toBeGreaterThanOrEqual(1);
      for (const san of e.solucao) {
        let ok = true;
        try { g.move(san); } catch { ok = false; }
        expect(ok, `${e.id}: lance ilegal ${san}`).toBe(true);
      }
      if (/^mate\d$/.test(e.tema)) {
        expect(g.isCheckmate(), `${e.id} deveria terminar em mate`).toBe(true);
        expect(e.solucao.length, e.id).toBe(2 * Number(e.tema[4]) - 1);
      }
    }
  });
  it('cobre as cinco áreas do radar e vários temas', () => {
    const areas = new Set(todos().map((e) => e.area));
    for (const a of AREAS) expect(areas.has(a.id), a.id).toBe(true);
    expect(new Set(todos().map((e) => e.tema)).size).toBeGreaterThanOrEqual(10);
  });
  it('o nível 6 traz partidas de Morphy, Capablanca, Alekhine e Tal (linhas legais)', () => {
    const nomes = PARTIDAS_MESTRE.map((p) => `${p.brancas} ${p.pretas}`).join(' | ');
    for (const n of ['Morphy', 'Capablanca', 'Alekhine', 'Tal']) expect(nomes).toContain(n);
    for (const p of PARTIDAS_MESTRE) {
      const g = new Chess();
      for (const san of p.lances) { let ok = true; try { g.move(san); } catch { ok = false; } expect(ok, `${p.id}: ${san}`).toBe(true); }
      expect(p.lances.length, p.id).toBeGreaterThanOrEqual(10);
    }
  });
});
