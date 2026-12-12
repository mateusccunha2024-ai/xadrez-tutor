import { describe, it, expect } from 'vitest';
import { aulaAtual, casasDoFen, partesSaudacao, resumoMissoes } from './inicio';
import { estadoVazio } from '../train/escolaMetodoDados';
import { NIVEIS } from '../../content/escola';
import type { MissaoServidor } from '../../online/economia';

describe('nova Início: lógica dos cartões', () => {
  it('separa saudação e frase do Clever Hans', () => {
    expect(partesSaudacao('Boa tarde, Ana! 3 dias seguidos. Vamos manter a sequência?')).toEqual({ oi: 'Boa tarde, Ana', frase: '3 dias seguidos. Vamos manter a sequência?' });
    expect(partesSaudacao('Oi')).toEqual({ oi: 'Oi', frase: '' });
  });

  it('casas do FEN: posição inicial vista pelas brancas e pelas pretas', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const b = casasDoFen(fen, 'white');
    expect(b).toHaveLength(64);
    expect(b[0]).toEqual({ escura: false, peca: 'bR' }); // a8 clara
    expect(b[4].peca).toBe('bK');
    expect(b[60].peca).toBe('wK'); // e1
    expect(b[56]).toEqual({ escura: true, peca: 'wR' }); // a1 escura
    expect(b.filter((c) => c.peca).length).toBe(32);
    const p = casasDoFen(fen, 'black');
    expect(p[0]).toEqual({ escura: false, peca: 'wR' }); // h1 clara no canto de cima
    expect(p[3].peca).toBe('wK');
  });

  it('FEN quebrado não derruba: casas vazias', () => {
    expect(casasDoFen('xx', 'white').every((c) => c.peca === null)).toBe(true);
  });

  it('aula atual: começa na 1ª lição do nível 1, com progresso', () => {
    const a = aulaAtual(estadoVazio());
    expect(a).not.toBeNull();
    expect(a!.nivel).toBe(NIVEIS[0].n);
    expect(a!.id).toBe(NIVEIS[0].licoes[0].id);
    expect(a!.posicao).toBe(1);
    expect(a!.feitas).toBe(0);
    expect(a!.total).toBe(NIVEIS[0].licoes.length);
    const e = estadoVazio();
    e.licoes[NIVEIS[0].licoes[0].id] = 1;
    const b = aulaAtual(e)!;
    expect(b.feitas).toBe(1);
    expect(b.posicao).toBe(2);
  });

  it('resumo das missões do dia', () => {
    const m = (meta: number, progresso: number, resgatada = false): MissaoServidor => ({ id: String(meta * 10 + progresso), texto: '', evento: '', meta, progresso, resgatada, pronta: false, recompensa: { moedas: 0, xp: 0 } });
    expect(resumoMissoes({ dia: '', semana: '', diarias: [m(3, 3), m(2, 2, true), m(5, 1)], semanais: [] })).toEqual({ feitas: 2, total: 3, resgatar: 1 });
    expect(resumoMissoes(null)).toEqual({ feitas: 0, total: 0, resgatar: 0 });
  });
});
