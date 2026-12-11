import { describe, expect, it } from 'vitest';
import { CHANCES, abrirBau, bauDisponivel, cartasDeAbertura, lerAlbum, sortearCarta, type CartaMestre } from './album';
import { CARTAS_MESTRE } from '../content/cartasMestre';
import { LICOES } from '../content/escola';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const C: CartaMestre[] = [
  { id: 'c1', raridade: 'comum', titulo: '', texto: '' },
  { id: 'r1', raridade: 'rara', titulo: '', texto: '' },
  { id: 'e1', raridade: 'epica', titulo: '', texto: '' },
];

describe('álbum e baú de estudo', () => {
  it('chances somam 100 e as cartas de mestre têm ids únicos e textos', () => {
    expect(Object.values(CHANCES).reduce((a, b) => a + b, 0)).toBe(100);
    expect(new Set(CARTAS_MESTRE.map((c) => c.id)).size).toBe(CARTAS_MESTRE.length);
    for (const r of ['comum', 'rara', 'epica']) expect(CARTAS_MESTRE.some((c) => c.raridade === r)).toBe(true);
    for (const c of CARTAS_MESTRE) expect(c.texto.length).toBeGreaterThan(20);
  });
  it('cartas de abertura vêm só das trilhas de abertura, gambito e armadilha', () => {
    const cs = cartasDeAbertura(LICOES);
    expect(cs.length).toBeGreaterThanOrEqual(30);
    expect(cs.every((c) => !c.licaoId.startsWith('fund-') && !c.licaoId.startsWith('es-'))).toBe(true);
    expect(cs.find((c) => c.licaoId === 'ar-pastor')?.raridade).toBe('comum');
  });
  it('sorteio respeita as faixas de chance', () => {
    expect(sortearCarta(C, [], () => 0)?.id).toBe('c1');
    expect(sortearCarta(C, [], () => 0.71)?.id).toBe('r1');
    expect(sortearCarta(C, [], () => 0.96)?.id).toBe('e1');
  });
  it('sem a raridade sorteada disponível, sorteia entre as que faltam', () => {
    expect(sortearCarta(C, ['c1'], () => 0)?.id).toBe('r1');
    expect(sortearCarta(C, ['c1', 'r1'], () => 0)?.id).toBe('e1');
    expect(sortearCarta(C, ['c1', 'r1', 'e1'], () => 0)).toBeNull();
  });
  it('baú: só com a aula fechada e uma vez por dia', () => {
    const s = mem();
    expect(abrirBau(s, C, '2026-12-11', false, () => 0)).toBeNull();
    const r = abrirBau(s, C, '2026-12-11', true, () => 0);
    expect(r?.carta?.id).toBe('c1');
    expect(abrirBau(s, C, '2026-12-11', true, () => 0)).toBeNull();
    expect(bauDisponivel(lerAlbum(s), '2026-12-12', true)).toBe(true);
    expect(abrirBau(s, C, '2026-12-12', true, () => 0)?.carta?.id).toBe('r1');
    expect(lerAlbum(s).mestre).toEqual(['c1', 'r1']);
  });
  it('coleção completa: baú abre sem carta e não quebra', () => {
    const s = mem();
    s.setItem('xt.album', JSON.stringify({ mestre: ['c1', 'r1', 'e1'], ultimoBau: '' }));
    expect(abrirBau(s, C, '2026-12-11', true)?.carta).toBeNull();
    s.setItem('xt.album', 'lixo');
    expect(lerAlbum(s)).toEqual({ mestre: [], ultimoBau: '' });
  });
});
