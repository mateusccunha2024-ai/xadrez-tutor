import { describe, expect, it } from 'vitest';
import { liquidoVenda, normalizarMercado, rotuloMotivo } from '../../online/economia';
import { MERCADO_PADRAO, liquidoDe } from '../../../server/src/economia/mercado';
import { textoRequisitos, passosAnunciar } from './Mercado';
import { precoSugerido } from './VenderMercado';

const regras = { ...MERCADO_PADRAO } as const;
const base = {
  aberto: true, regras, podeUsar: true, motivo: null, mensagem: null, comprasHoje: 0, vendiveis: { a: 1, b: 0 }, saldo: 100, moedasGanhas: 80,
  anuncios: [{ id: 'abc123', apelido: 'Ana', itemId: 'a', raridade: 'raro', preco: 200, expira: 1 }, { id: 'x', apelido: 'Bia', itemId: 'a', raridade: 'ouro', preco: 10, expira: 1 }],
  meus: [{ id: 'def456', apelido: 'Eu', itemId: 'b', raridade: 'comum', preco: 60, expira: 1, estado: 'ativo', liquido: 54 }, { id: 'zzz', estado: 'sumiu' }],
  medias: { a: { media: 180, vendas: 3 }, b: { media: 'x' } },
};

describe('mercado no app', () => {
  it('normaliza a resposta do servidor e descarta o que veio errado', () => {
    const m = normalizarMercado(base)!;
    expect(m.anuncios.map((a) => a.id)).toEqual(['abc123']);
    expect(m.meus.map((a) => a.id)).toEqual(['def456']);
    expect(m.vendiveis).toEqual({ a: 1 });
    expect(m.medias).toEqual({ a: { media: 180, vendas: 3 } });
    expect(normalizarMercado({ ...base, regras: {} })).toBeNull();
    expect(normalizarMercado(null)).toBeNull();
  });

  it('a conta do app bate com a do servidor e o preço sugerido fica na faixa', () => {
    for (const p of [50, 55, 99, 1000, 14_999]) expect(liquidoVenda(p, 10)).toBe(liquidoDe(p, 10));
    expect(precoSugerido({ regras, medias: {} }, { id: 'a', r: 'raro' })).toBe(150);
    expect(precoSugerido({ regras, medias: { a: { media: 180, vendas: 3 } } }, { id: 'a', r: 'raro' })).toBe(180);
    expect(precoSugerido({ regras, medias: { a: { media: 99_999, vendas: 1 } } }, { id: 'a', r: 'raro' })).toBe(900);
  });

  it('textos: requisitos e histórico de moedas', () => {
    expect(textoRequisitos({ regras })).toBe('Para usar o mercado: 13 anos ou mais, nível 10, conta com 7 dias, 3 partidas online e e-mail cadastrado.');
    expect(rotuloMotivo('mercado:venda:x', () => 'Menta')).toBe('Venda no mercado: Menta');
    expect(rotuloMotivo('mercado:compra:x')).toBe('Compra no mercado: x');
    expect(rotuloMotivo('mercado:anuncio:x', () => 'Menta')).toBe('Anúncio no mercado: Menta');
  });
});

describe('passo a passo para anunciar', () => {
  it('cinco passos, com a taxa, a porcentagem e a duração do servidor', () => {
    const p = passosAnunciar({ taxaAnuncio: 5, taxaPct: 10, duracaoH: 48 });
    expect(p).toHaveLength(5);
    expect(p[0]).toMatch(/Coleção/);
    expect(p[1]).toMatch(/Vender no mercado/);
    expect(p[3]).toMatch(/Custa 5 Gold/);
    expect(p[4]).toMatch(/menos 10%/);
    expect(p[4]).toMatch(/48 horas/);
  });
});
