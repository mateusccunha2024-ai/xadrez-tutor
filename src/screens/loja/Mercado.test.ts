import { describe, expect, it } from 'vitest';
import { liquidoVenda, normalizarMercado, rotuloMotivo } from '../../online/economia';
import { MERCADO_PADRAO, liquidoDe } from '../../../server/src/economia/mercado';
import { textoRequisitos, passosAnunciar } from './Mercado';
import { avisoPrecoBaixo, filtrarAnuncios, PRECO_MAX_LEILAO, precoLeilaoValido } from './leilaoTextos';
import { anuncioMaisBarato, passosPedido } from './PedidosCompra';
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

  it('a conta do app bate com a do servidor; preço sugerido é a média ou a referência, sem teto', () => {
    for (const p of [50, 55, 99, 1000, 14_999]) expect(liquidoVenda(p, 10)).toBe(liquidoDe(p, 10));
    expect(precoSugerido({ regras, medias: {} }, { id: 'a', r: 'raro' })).toBe(150);
    expect(precoSugerido({ regras, medias: { a: { media: 180, vendas: 3 } } }, { id: 'a', r: 'raro' })).toBe(180);
    expect(precoSugerido({ regras, medias: { a: { media: 99_999, vendas: 1 } } }, { id: 'a', r: 'raro' })).toBe(99_999);
    for (const p of [1, 49, 15_001, PRECO_MAX_LEILAO]) expect(precoLeilaoValido(p)).toBe(true);
    for (const p of [0, 1.5, Number.NaN, PRECO_MAX_LEILAO + 1]) expect(precoLeilaoValido(p)).toBe(false);
  });

  it('textos: requisitos e histórico de moedas', () => {
    expect(textoRequisitos({ regras })).toBe('Para usar o leilão: 13 anos ou mais, nível 3, 3 partidas online e e-mail cadastrado.');
    expect(textoRequisitos({ regras: { ...regras, diasMin: 7 } })).toBe('Para usar o leilão: 13 anos ou mais, nível 3, conta com 7 dias, 3 partidas online e e-mail cadastrado.');
    expect(textoRequisitos({ regras: { ...regras, partidasMin: 1, exigeEmail: false } })).toBe('Para usar o leilão: 13 anos ou mais, nível 3 e 1 partida online.');
    expect(rotuloMotivo('mercado:venda:x', () => 'Menta')).toBe('Venda no Leilão: Menta');
    expect(rotuloMotivo('mercado:compra:x')).toBe('Compra no Leilão: x');
    expect(rotuloMotivo('mercado:anuncio:x', () => 'Menta')).toBe('Anúncio no Leilão: Menta');
    expect(rotuloMotivo('mercado:pedido:x', () => 'Menta')).toBe('Pedido de compra: Menta');
    expect(rotuloMotivo('mercado:reembolso:x', () => 'Menta')).toBe('Pedido de compra devolvido: Menta');
  });
});

describe('passo a passo para anunciar', () => {
  it('quatro passos, com a taxa, a porcentagem e a duração do servidor', () => {
    const p = passosAnunciar({ taxaAnuncio: 5, taxaPct: 10, duracaoH: 48 });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/aba Vender aqui no Leilão/);
    expect(p[1]).toMatch(/preço em Gold que você quiser/);
    expect(p[1]).not.toMatch(/faixa/);
    expect(p[2]).toMatch(/Custa 5 Gold/);
    expect(p[3]).toMatch(/menos 10%/);
    expect(p[3]).toMatch(/48 horas/);
  });
  it('pedidos de compra: passos com as regras do servidor', () => {
    const p = passosPedido({ taxaAnuncio: 5, taxaPct: 10, duracaoH: 48 });
    expect(p).toHaveLength(5);
    expect(p[1]).not.toMatch(/faixa/);
    expect(p[2]).toMatch(/mais 5 Gold/);
    expect(p[3]).toMatch(/48 horas/);
    expect(p[4]).toMatch(/menos 10%/);
  });
});

describe('Leilão: busca, raridade e ordem', () => {
  const an = (id: string, itemId: string, raridade: 'comum' | 'raro', preco: number, expira: number) => ({ id, apelido: 'X', itemId, raridade, preco, expira });
  const lista = [an('1', 'Dragão Azul', 'raro', 300, 3), an('2', 'Menta', 'comum', 80, 1), an('3', 'dragao verde', 'comum', 120, 2)];
  it('mais barato primeiro por padrão; caro e novos mudam a ordem', () => {
    expect(filtrarAnuncios(lista, { busca: '', raridade: 'todas', ordem: 'barato' }).map((a) => a.id)).toEqual(['2', '3', '1']);
    expect(filtrarAnuncios(lista, { busca: '', raridade: 'todas', ordem: 'caro' }).map((a) => a.id)).toEqual(['1', '3', '2']);
    expect(filtrarAnuncios(lista, { busca: '', raridade: 'todas', ordem: 'novos' }).map((a) => a.id)).toEqual(['1', '3', '2']);
  });
  it('busca sem acento e sem maiúscula, junto com a raridade', () => {
    expect(filtrarAnuncios(lista, { busca: ' DRAGÃO ', raridade: 'todas', ordem: 'barato' }).map((a) => a.id)).toEqual(['3', '1']);
    expect(filtrarAnuncios(lista, { busca: 'dragao', raridade: 'raro', ordem: 'barato' }).map((a) => a.id)).toEqual(['1']);
    expect(filtrarAnuncios(lista, { busca: 'nada', raridade: 'todas', ordem: 'barato' })).toEqual([]);
  });
  it('pedido: aponta o anúncio mais barato do mesmo item pelo preço oferecido ou menos', () => {
    const v = [an('a', 'Menta', 'comum', 90, 1), an('b', 'Menta', 'comum', 70, 1), an('c', 'Outro', 'comum', 10, 1)];
    expect(anuncioMaisBarato(v, 'Menta', 100)?.id).toBe('b');
    expect(anuncioMaisBarato(v, 'Menta', 60)).toBeUndefined();
  });
  it('normaliza pedidos e descarta os malformados', () => {
    const m = normalizarMercado({
      ...base,
      pedidos: [{ id: 'p1', apelido: 'Ana', itemId: 'a', raridade: 'raro', preco: 200, liquido: 180, expira: 1 }, { id: 'p2', apelido: 'Bia', itemId: 'a', raridade: 'raro', preco: 200, liquido: 300, expira: 1 }],
      meusPedidos: [{ id: 'p3', apelido: 'Eu', itemId: 'b', raridade: 'comum', preco: 60, liquido: 54, expira: 1, estado: 'ativo' }, { id: 'p4', apelido: 'Eu', itemId: 'b', raridade: 'comum', preco: 60, liquido: 54, expira: 1, estado: 'sumiu' }],
    })!;
    expect(m.pedidos.map((p) => p.id)).toEqual(['p1']);
    expect(m.meusPedidos.map((p) => p.id)).toEqual(['p3']);
    expect(normalizarMercado(base)!.pedidos).toEqual([]);
  });
});

describe('leilão: aviso de preço baixo', () => {
  const r = { taxaAnuncio: 5, taxaPct: 10 };
  it('avisa quando a taxa leva tudo ou a venda não paga o anúncio', () => {
    expect(avisoPrecoBaixo(1, r)).toBe('Com esse preço você não recebe nada: os 10% do jogo levam tudo, e anunciar custa 5 Gold.');
    expect(avisoPrecoBaixo(5, r)).toBe('Com esse preço você recebe 4 Gold e paga 5 Gold para anunciar, então a venda não dá lucro.');
  });
  it('não avisa em preço normal ou inválido', () => {
    expect(avisoPrecoBaixo(7, r)).toBeNull();
    expect(avisoPrecoBaixo(150, r)).toBeNull();
    expect(avisoPrecoBaixo(0, r)).toBeNull();
  });
});
