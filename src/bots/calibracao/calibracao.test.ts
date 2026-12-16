import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { ajustarElo, eloDaPontuacao, esperado } from './elo';
import { rngSemente, misturar } from './semente';
import { jogarPartida, type Competidor, type Avaliador } from './partida';
import { agregar, executarPlano, fatia, planejar } from './torneio';
import { gerarRelatorio } from './relatorio';

const legais = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
const aleatorio = (id: string, anunciado: number): Competidor => ({
  id, nome: id, anunciado,
  async escolher(ctx, rng) { const l = legais(ctx.fen); return l.length ? l[Math.floor(rng() * l.length)] : null; },
});
const material: Avaliador = {
  async avaliar(fen) {
    const c = new Chess(fen); const v: Record<string, number> = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 };
    let s = 0; for (const r of c.board()) for (const p of r) if (p) s += (p.color === c.turn() ? 1 : -1) * v[p.type];
    return s;
  },
};

describe('elo', () => {
  it('pontuação 50% = 0 e simétrica', () => {
    expect(eloDaPontuacao(0.5)).toBeCloseTo(0, 5);
    expect(eloDaPontuacao(0.75)).toBeCloseTo(-eloDaPontuacao(0.25), 5);
    expect(esperado(0)).toBeCloseTo(0.5, 5);
  });
  it('ajuste ordena quem vence e tem média zero', () => {
    const jogos = [
      ...Array.from({ length: 8 }, () => ({ a: 'forte', b: 'meio', pontosA: 1 })),
      ...Array.from({ length: 8 }, () => ({ a: 'meio', b: 'fraco', pontosA: 1 })),
      { a: 'meio', b: 'forte', pontosA: 1 }, { a: 'fraco', b: 'meio', pontosA: 0.5 },
    ];
    const r = ajustarElo(jogos, ['forte', 'meio', 'fraco']);
    expect(r.forte.elo).toBeGreaterThan(r.meio.elo);
    expect(r.meio.elo).toBeGreaterThan(r.fraco.elo);
    expect((r.forte.elo + r.meio.elo + r.fraco.elo) / 3).toBeCloseTo(0, 0);
  });
});

describe('semente', () => {
  it('é reproduzível e misturar é estável', () => {
    const a = rngSemente(5), b = rngSemente(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(misturar(1, 2, 3)).toBe(misturar(1, 2, 3));
    expect(misturar(1, 2, 3)).not.toBe(misturar(3, 2, 1));
  });
});

describe('partida e torneio com bots de brinquedo', () => {
  const comp = [aleatorio('a', 500), aleatorio('b', 600), aleatorio('c', 700)];
  it('joga lances legais, termina e é determinística', async () => {
    const r1 = await jogarPartida(comp[0], comp[1], material, { maxPlies: 40, semente: 3 });
    const r2 = await jogarPartida(comp[0], comp[1], material, { maxPlies: 40, semente: 3 });
    expect({ ...r1, ms: 0 }).toEqual({ ...r2, ms: 0 });
    expect(r1.w.ilegais + r1.b.ilegais).toBe(0);
  });
  it('planejamento é reproduzível, alterna cores e fatias cobrem tudo', () => {
    const p = planejar(comp, { vizinhos: 2, jogosPorPar: 4, semente: 9 });
    expect(p).toEqual(planejar(comp, { vizinhos: 2, jogosPorPar: 4, semente: 9 }));
    expect(p.length).toBe(3 * 4); // pares (a,b),(a,c),(b,c)
    const brancas = p.filter((x) => x.a === 'a' && x.b === 'b').map((x) => x.aBrancas);
    expect(brancas.filter(Boolean).length).toBe(2);
    const partes = [0, 1, 2].flatMap((i) => fatia(p, i, 3));
    expect(partes.length).toBe(p.length);
  });
  it('agrega e gera relatório', async () => {
    const p = planejar(comp, { vizinhos: 2, jogosPorPar: 2, semente: 1 });
    const rs = await executarPlano(p, comp, material, undefined, 30);
    const ag = agregar(rs, comp);
    expect(ag.partidas).toBe(p.length);
    expect(ag.bots.map((b) => b.id).sort()).toEqual(['a', 'b', 'c']);
    const md = gerarRelatorio({ titulo: 'T', data: '2026-01-01', semente: 1, jogosPorPar: 2, vizinhos: 2, profundidadeRef: 0, motor: 'toy' }, ag);
    expect(md).toContain('não é rating oficial');
  }, 60000);
});
