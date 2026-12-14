import { describe, expect, it, vi } from 'vitest';
import { GameCore, novoEstado, type Hooks } from '../src/online/game-core';
import { valeRating } from '../src/online/par';
import { migrarRating, ratingDoPool } from '../src/online/migrar-rating';
import type { ContaRec } from '../src/online/conta';
import type { Ritmo } from '../src/online/protocol';

function partida(ritmo: Ritmo = '10+0') {
  const hooks: Hooks = {
    send: vi.fn(), salvar: vi.fn(async () => {}), agendar: vi.fn(async () => {}), aoTerminar: vi.fn(async () => undefined),
    criarRevanche: vi.fn(async () => ''), bloqueou: vi.fn(async () => false),
  };
  const j = (id: string) => ({ id, apelido: id, rating: 100, rd: 350, vol: 0.06 });
  const core = new GameCore(novoEstado({ id: 'x', ritmo, valendo: true, brancas: j('a'), pretas: j('b'), criadoEm: 0 }), hooks);
  return { core, hooks };
}
async function comecar(ritmo: Ritmo = '10+0', lances: string[] = []) {
  const p = partida(ritmo);
  await p.core.conectar('b', 0);
  await p.core.conectar('p', 0);
  for (const [i, uci] of lances.entries()) await p.core.mensagem(i % 2 ? 'p' : 'b', JSON.stringify({ t: 'lance', uci }), 1000 * (i + 1));
  return p;
}

describe('inatividade', () => {
  it('um alarme só, no menor entre o relógio e 1 minuto', async () => {
    const { core } = await comecar();
    expect(core.proximoPrazo()).toBe(60_000);
    expect(core.estado(50_000).inativoMs).toBe(10_000);
  });
  it('sem lance de resposta: empate e não mexe no rating', async () => {
    for (const lances of [[], ['e2e4']]) {
      const { core } = await comecar('10+0', lances);
      await core.alarme(lances.length * 1000 + 60_000);
      expect(core.s.fim).toEqual({ resultado: '1/2-1/2', motivo: 'inatividade' });
      expect(valeRating(core.s)).toBe(false);
    }
  });
  it('depois da resposta: ganha quem esperava', async () => {
    const brancasParadas = await comecar('10+0', ['e2e4', 'e7e5']);
    await brancasParadas.core.alarme(62_000);
    expect(brancasParadas.core.s.fim).toEqual({ resultado: '0-1', motivo: 'inatividade' });
    expect(valeRating(brancasParadas.core.s)).toBe(true);
    const pretasParadas = await comecar('10+0', ['e2e4', 'e7e5', 'g1f3']);
    await pretasParadas.core.alarme(63_000);
    expect(pretasParadas.core.s.fim).toEqual({ resultado: '1-0', motivo: 'inatividade' });
  });
  it('antes do minuto nada acontece; diária não tem inatividade', async () => {
    const { core } = await comecar('10+0', ['e2e4', 'e7e5']);
    await core.alarme(61_000);
    expect(core.s.fim).toBeUndefined();
    const d = await comecar('1d');
    await d.core.alarme(120_000);
    expect(d.core.s.fim).toBeUndefined();
    expect(d.core.estado(1).inativoMs).toBeUndefined();
  });
});

const conta = (x: Partial<ContaRec>) => ({ id: 'a', apelido: 'a', rating: 1500, rd: 350, vol: 0.06, partidas: 0, historico: [], ...x }) as ContaRec;
const todos = (c: ContaRec) => (['bullet', 'blitz', 'rapida', 'diaria'] as const).map((p) => Math.round(ratingDoPool(c, p).rating));
const jogo = (ritmo: Ritmo) => ({ ritmo, valendo: true }) as ContaRec['historico'][number];

describe('migração: um rating por ritmo', () => {
  it('quem nunca jogou começa em 100 em todos', () => {
    const c = migrarRating(conta({}));
    expect(todos(c)).toEqual([100, 100, 100, 100]);
    expect(c.rating).toBe(100);
  });
  it('histórico completo: o rating vai para o ritmo mais jogado', () => {
    const c = migrarRating(conta({ rating: 1700, rd: 90, partidas: 3, historico: [jogo('10+0'), jogo('10+0'), jogo('3+2')] }));
    expect(todos(c)).toEqual([100, 100, 1700, 100]);
    expect(c.rating).toBe(100);
    expect(c.ratingAntigo?.rating).toBe(1700);
    expect(c.pools?.rapida?.partidas).toBe(2);
  });
  it('sem o ritmo de todas as partidas: vai para a Blitz', () => {
    const c = migrarRating(conta({ rating: 1620, rd: 80, partidas: 200, historico: [jogo('1+0')] }));
    expect(todos(c)).toEqual([100, 1620, 100, 100]);
    expect(c.rating).toBe(1620);
  });
  it('ritmos já registrados ficam, e o antigo vale como Blitz', () => {
    const c = migrarRating(conta({ rating: 1580, rd: 100, pools: { rapida: { rating: 1800, rd: 60, vol: 0.06, partidas: 9 } } }));
    expect(todos(c)).toEqual([100, 1580, 1800, 100]);
    expect(migrarRating(c).pools?.blitz?.rating).toBe(1580);
  });
});

describe('Glicko na partida e na conta', () => {
  it('começo de partida valendo traz a previsão (+/−) e marca provisório; some depois do 2º lance', async () => {
    const { core } = await comecar();
    const e = core.estado(0);
    expect(e.previsao?.b.vitoria).toBeGreaterThan(0);
    expect(e.previsao?.b.derrota).toBeLessThanOrEqual(0);
    expect(e.provisorio).toEqual({ b: true, p: true });
    const depois = await comecar('10+0', ['e2e4', 'e7e5']);
    expect(depois.core.estado(3000).previsao).toBeUndefined();
  });
  it('RD do ritmo sobe com o tempo sem jogar (só quando há data da última partida)', () => {
    const c = { pools: { blitz: { rating: 500, rd: 60, vol: 0.06, partidas: 40, em: 0 } } } as Pick<ContaRec, 'pools'>;
    expect(ratingDoPool(c, 'blitz').rd).toBe(60);
    expect(ratingDoPool(c, 'blitz', 10 * 7 * 86400_000).rd).toBeGreaterThan(110);
    expect(ratingDoPool(c, 'blitz', 10 * 7 * 86400_000).rating).toBe(500);
    expect(ratingDoPool(c, 'bullet', 1e12).rd).toBe(350);
  });
});
