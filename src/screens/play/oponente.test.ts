import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { motorDeBrinquedo, type PedidoMotor } from '../../bots/testkit';
import { BOTS_LIGA } from '../../bots/liga';
import { PERSONALIDADES } from '../../bots/personalities';
import { LEVELS } from '../../chess/levels';
import { forcaDoPerfil } from '../../bots/forca';
import { MAIA_RATINGS, parseOpponent, opponentName, opponentRating, type Opponent } from './state';
import { lanceDoOponente, resolverOponente, type DependenciasMotor } from './oponente';

const FEN = new Chess().fen();
const ctx = { fen: FEN, historico: [FEN], plies: 0 };

/** Dependências falsas que registram QUEM foi chamado e com que parâmetros. */
function espiao(maiaFalha = false) {
  const chamadas: { quem: string; pedido?: PedidoMotor; rating?: number }[] = [];
  const motor = motorDeBrinquedo();
  const dep: DependenciasMotor = {
    stockfish: async () => ({
      analyze: async (fen, o) => { chamadas.push({ quem: 'stockfish', pedido: { fen, ...o } }); return motor.analyze(fen, o); },
    }),
    maia: async (rating) => {
      if (maiaFalha) throw new Error('modelo indisponível');
      return { pickMove: async () => { chamadas.push({ quem: 'maia', rating }); return { uci: 'e2e4', probs: [{ uci: 'e2e4', p: 1 }] }; } };
    },
  };
  return { dep, chamadas };
}

const todos = (): Opponent[] => [
  ...LEVELS.map((l) => ({ kind: 'stockfish', level: l.id }) as Opponent),
  ...MAIA_RATINGS.map((rating) => ({ kind: 'maia', rating }) as Opponent),
  ...PERSONALIDADES.map((p) => ({ kind: 'persona', id: p.id }) as Opponent),
  ...BOTS_LIGA.map((p) => ({ kind: 'persona', id: p.id }) as Opponent),
];

describe('oponente escolhido = motor executado', () => {
  it('Maia executa a rede Maia do rating escolhido, nunca o Stockfish', async () => {
    for (const rating of MAIA_RATINGS) {
      const { dep, chamadas } = espiao();
      const r = await lanceDoOponente({ kind: 'maia', rating }, dep, ctx);
      expect(r).toMatchObject({ motor: 'maia', reserva: false });
      expect(chamadas).toEqual([{ quem: 'maia', rating }]);
    }
  });

  it('cada nível do Stockfish usa depth/skill/movetime do próprio nível', async () => {
    for (const lv of LEVELS) {
      const { dep, chamadas } = espiao();
      const r = await lanceDoOponente({ kind: 'stockfish', level: lv.id }, dep, ctx, () => 0.99);
      expect(r.motor).toBe('stockfish');
      expect(chamadas.every((c) => c.quem === 'stockfish')).toBe(true);
      expect(chamadas[0].pedido).toMatchObject({ depth: lv.depth, skill: lv.skill, movetimeMs: lv.movetimeMs });
    }
  });

  it('cada personalidade e cada bot da Liga executa o PRÓPRIO perfil (e só ele)', async () => {
    for (const o of todos().filter((x) => x.kind === 'persona')) {
      const res = resolverOponente(o)!;
      const p = res.personalidade!;
      const { dep, chamadas } = espiao();
      await lanceDoOponente(o, dep, ctx, () => 0.99);
      expect(chamadas.length).toBeGreaterThan(0);
      expect(chamadas.every((c) => c.quem === 'stockfish')).toBe(true);
      const f = forcaDoPerfil(p.rating, res.perfil!.ajustes);
      expect(chamadas[0].pedido).toMatchObject({ depth: p.depth, skill: p.skill, movetimeMs: p.movetimeMs });
      expect(chamadas[0].pedido!.multiPv).toBe(Math.min(f.multiPv, 20));
    }
  });

  it('o que a tela mostra (nome, rating) vem do mesmo objeto que gera o perfil', () => {
    for (const o of todos()) {
      const r = resolverOponente(o)!;
      expect(r.nome).toBe(opponentName(o));
      expect(r.rating).toBe(opponentRating(o));
      if (r.personalidade) { expect(r.nome).toContain(r.personalidade.nome); expect(r.perfil!.rating).toBe(r.rating); }
      if (o.kind === 'maia') { expect(r.maia).toBe(o.rating); expect(r.nome).toContain(String(o.rating)); }
      if (o.kind === 'stockfish') { expect(r.nivel).toBe(o.level); expect(r.perfil!.rating).toBe(r.rating); }
    }
  });

  it('trocar de oponente em sequência nunca reaproveita o motor/perfil do anterior', async () => {
    const { dep, chamadas } = espiao();
    const sequencia: Opponent[] = [
      { kind: 'stockfish', level: 8 }, { kind: 'maia', rating: 1100 }, { kind: 'persona', id: 'pipo' },
      { kind: 'persona', id: 'liga-100' }, { kind: 'maia', rating: 1900 }, { kind: 'persona', id: 'vera' }, { kind: 'stockfish', level: 1 },
    ];
    const vistos: string[] = [];
    for (const o of sequencia) {
      chamadas.length = 0;
      const r = await lanceDoOponente(o, dep, ctx, () => 0.99);
      const esperado = resolverOponente(o)!;
      expect(r.motor).toBe(esperado.motor);
      if (esperado.motor === 'maia') expect(chamadas).toEqual([{ quem: 'maia', rating: esperado.maia }]);
      else {
        expect(chamadas[0].pedido).toMatchObject({ depth: esperado.perfil!.ajustes?.depth ?? chamadas[0].pedido!.depth });
        vistos.push(`${esperado.nome}:${chamadas[0].pedido!.depth}:${chamadas[0].pedido!.skill}`);
      }
    }
    expect(new Set(vistos).size).toBe(vistos.length);
  });

  it('estado persistido: salvar e reabrir devolve o mesmo oponente e o mesmo motor', () => {
    for (const o of todos()) {
      const volta = parseOpponent(JSON.stringify(o));
      expect(volta).toEqual(o);
      expect(resolverOponente(volta)).toEqual(resolverOponente(o));
    }
  });

  it('persona desconhecida: erro (nunca outro bot no lugar); estado corrompido volta ao Stockfish 1 de forma visível', async () => {
    const { dep, chamadas } = espiao();
    const fantasma: Opponent = { kind: 'persona', id: 'nao-existe' };
    expect(resolverOponente(fantasma)).toBeNull();
    await expect(lanceDoOponente(fantasma, dep, ctx)).rejects.toThrow();
    expect(chamadas).toHaveLength(0);
    expect(parseOpponent(JSON.stringify(fantasma))).toEqual({ kind: 'stockfish', level: 1 });
    expect(parseOpponent('lixo')).toEqual({ kind: 'stockfish', level: 1 });
  });

  it('amigo não tem motor', async () => {
    const { dep } = espiao();
    expect(resolverOponente({ kind: 'amigo' })!.motor).toBeNull();
    await expect(lanceDoOponente({ kind: 'amigo' }, dep, ctx)).rejects.toThrow();
  });

  it('Maia que falha: reserva explícita (reserva: true), nunca silenciosa', async () => {
    const { dep, chamadas } = espiao(true);
    const r = await lanceDoOponente({ kind: 'maia', rating: 1500 }, dep, ctx, () => 0.99);
    expect(r).toMatchObject({ motor: 'stockfish', reserva: true });
    expect(chamadas.every((c) => c.quem === 'stockfish')).toBe(true);
  });
});
