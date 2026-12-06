import { describe, expect, it } from 'vitest';
import { corpoAtividade, erroAssistir, lerOpcaoAtividade, podeAssistir, relogioAssistir, salvarOpcaoAtividade, textoAtividade, textoResultado } from './atividade';

describe('atividade dos amigos', () => {
  it('textos', () => {
    expect(textoAtividade({ tipo: 'jogando', contra: 'Ana', ritmo: '3+2', ao_vivo: true, jogoId: 'x' })).toBe('Jogando contra Ana (3+2)');
    expect(textoAtividade({ tipo: 'jogando', contra: 'Ana', ritmo: '2d', ao_vivo: false })).toBe('Jogando contra Ana (2 dias)');
    expect(textoAtividade({ tipo: 'escola', nivel: 3, licao: 'Garfo' })).toBe('Treinando na Escola: Nível 3 — Garfo');
    expect(textoAtividade(undefined)).toBeUndefined();
  });
  it('só assiste partida ao vivo', () => {
    expect(podeAssistir({ atividade: { tipo: 'jogando', contra: 'A', ritmo: '5+0', ao_vivo: true, jogoId: 'abc' } })).toBe('abc');
    expect(podeAssistir({ atividade: { tipo: 'jogando', contra: 'A', ritmo: '1d', ao_vivo: false } })).toBeNull();
    expect(podeAssistir({ atividade: { tipo: 'escola', nivel: 1, licao: 'x' } })).toBeNull();
    expect(podeAssistir({})).toBeNull();
  });
  it('corpo do sinal', () => {
    expect(corpoAtividade(2, '  Mate   em 1 ')).toEqual({ nivel: 2, licao: 'Mate em 1' });
    expect(corpoAtividade(0, 'x')).toBeNull();
    expect(corpoAtividade(1, '  ')).toBeNull();
  });
  it('opção padrão ligada e persistida', () => {
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(lerOpcaoAtividade(kv)).toBe(true);
    salvarOpcaoAtividade(false, kv);
    expect(lerOpcaoAtividade(kv)).toBe(false);
    salvarOpcaoAtividade(true, kv);
    expect(lerOpcaoAtividade(kv)).toBe(true);
  });
});

describe('assistir', () => {
  it('relógio aproximado desconta só a vez e para no fim', () => {
    const e = { relogio: { b: 60_000, p: 50_000 }, vez: 'p' as const, ply: 6 };
    expect(relogioAssistir(e, 1000, 6000)).toEqual({ b: 60_000, p: 45_000 });
    expect(relogioAssistir({ ...e, fim: { resultado: '1-0', motivo: 'tempo' } }, 1000, 6000)).toEqual(e.relogio);
    expect(relogioAssistir({ ...e, ply: 0 }, 1000, 6000)).toEqual(e.relogio);
    expect(relogioAssistir({ ...e, relogio: { b: 1, p: 1000 } }, 0, 9000).p).toBe(0);
  });
  it('resultado e erros', () => {
    expect(textoResultado({ resultado: '1-0', motivo: 'xeque-mate' })).toBe('Brancas venceram por xeque-mate');
    expect(textoResultado({ resultado: '0-1', motivo: 'tempo' })).toBe('Pretas venceram por tempo esgotado');
    expect(textoResultado({ resultado: '1/2-1/2', motivo: 'repeticao' })).toBe('Empate (repetição)');
    expect(erroAssistir(404)).toMatch(/não está disponível/);
  });
});
