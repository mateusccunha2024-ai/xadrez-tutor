import { describe, expect, it } from 'vitest';
import { abrirSozinho, andar, GUIAS_CENTRAL, guiasDaRota, lerVistos, marcarVistos, posicaoBalao, TUTORIAL_KEY } from './logica';
import { GUIAS } from './guias';
import { mesclarChave } from '../platform/sincMerge';
import { sincroniza } from '../platform/contaProgresso';

const kv = (inicial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(inicial));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('já vi', () => {
  it('começa vazio e aguenta valor quebrado', () => {
    expect(lerVistos(kv()).size).toBe(0);
    expect(lerVistos(kv({ [TUTORIAL_KEY]: '{{' })).size).toBe(0);
    expect(lerVistos(kv({ [TUTORIAL_KEY]: 'null' })).size).toBe(0);
  });
  it('marca sem duplicar', () => {
    const s = kv();
    marcarVistos(s, ['tour', 'liga']);
    marcarVistos(s, ['liga']);
    expect([...lerVistos(s)]).toEqual(['liga', 'tour']);
  });
  it('vai para a conta e o merge une os dois aparelhos', () => {
    expect(sincroniza(TUTORIAL_KEY)).toBe(true);
    const r = mesclarChave(TUTORIAL_KEY, '{"vistos":["tour","liga"]}', '{"vistos":["tour","baus"]}', 1, 2)!;
    expect([...lerVistos(kv({ [TUTORIAL_KEY]: r }))].sort()).toEqual(['baus', 'liga', 'tour']);
  });
});

describe('o que abre sozinho', () => {
  const tour = new Set(['tour']);
  it('o tour vem antes de tudo, e só no Início', () => {
    expect(abrirSozinho('/', {}, new Set(), false)).toEqual(['tour']);
    expect(abrirSozinho('/rankings', {}, new Set(), false)).toEqual([]);
  });
  it('não emenda o guia do Início no tour', () => {
    expect(abrirSozinho('/', {}, tour, true)).toEqual([]);
    expect(abrirSozinho('/', {}, tour, false)).toEqual(['missoes']);
  });
  it('só os guias ainda não vistos da tela', () => {
    expect(abrirSozinho('/online', {}, new Set(['tour', 'premove']), false)).toEqual(['rating']);
    expect(abrirSozinho('/play', {}, tour, false)).toEqual(['presencial', 'premove']);
    expect(abrirSozinho('/colecao', {}, new Set(['tour', 'baus']), false)).toEqual([]);
  });
  it('em Treinar depende da aba', () => {
    expect(guiasDaRota('/train', { aba: 'escola' })).toEqual(['escola']);
    expect(guiasDaRota('/train', {})).toEqual(['liga']);
    expect(guiasDaRota('/train', { aba: 'visao' })).toEqual([]);
    expect(guiasDaRota('/profile')).toEqual([]);
  });
});

describe('passos', () => {
  it('anda, volta e termina', () => {
    expect(andar(0, 1, 3)).toBe(1);
    expect(andar(0, -1, 3)).toBe(0);
    expect(andar(2, 1, 3)).toBeNull();
  });
  it('o tour tem de 4 a 6 passos e todo guia da central tem passos', () => {
    expect(GUIAS.tour.passos.length).toBeGreaterThanOrEqual(4);
    expect(GUIAS.tour.passos.length).toBeLessThanOrEqual(6);
    for (const g of GUIAS_CENTRAL) expect(GUIAS[g.id].passos.length).toBeGreaterThan(0);
  });
});

describe('posição do balão', () => {
  const j = { w: 360, h: 800 }, b = { w: 300, h: 200 };
  it('centro sem alvo', () => expect(posicaoBalao(null, b, j)).toEqual({ left: 30, top: 300 }));
  it('abaixo quando cabe', () => expect(posicaoBalao({ left: 100, top: 50, width: 100, height: 40 }, b, j).top).toBe(102));
  it('acima quando o alvo está na barra de baixo', () => expect(posicaoBalao({ left: 100, top: 740, width: 60, height: 50 }, b, j).top).toBe(528));
  it('nunca sai da janela', () => expect(posicaoBalao({ left: 340, top: 740, width: 20, height: 50 }, b, j).left).toBe(52));
});
