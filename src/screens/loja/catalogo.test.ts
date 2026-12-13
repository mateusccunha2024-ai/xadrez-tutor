import { describe, it, expect } from 'vitest';
import { catalogoLocal, estadoItem, montarVitrine, possuido, textoCompra } from './catalogo';
import { PADRAO } from '../../../server/src/economia/catalogo';
import { normalizarHistorico, normalizarLoja, rotuloMotivo } from '../../online/economia';
import { TITULOS, TITULOS_LOJA, tituloPorId } from '../../progress/titulos';
import { ACESSORIOS_LOJA, alternar, liberadosPorInventario, sanear } from '../../platform/acessorios';

describe('catálogo do app x catálogo padrão do servidor', () => {
  it('todo item da Loja do app existe no servidor, com o mesmo preço de referência', () => {
    const srv = new Map(PADRAO.itens.map((i) => [i.id, i]));
    for (const i of catalogoLocal()) {
      expect(srv.has(i.id), `${i.id} falta no servidor`).toBe(true);
      expect(srv.get(i.id)!.preco, i.id).toBe(i.precoLocal);
    }
  });
  it('todo item do servidor é reconhecido pelo app (nada à venda que o app não sabe mostrar)', () => {
    const ids = new Set(catalogoLocal().map((i) => i.id));
    for (const i of PADRAO.itens) expect(ids.has(i.id), `${i.id} desconhecido no app`).toBe(true);
  });
  it('títulos de loja são um grupo à parte: os 99 de mérito seguem só por mérito', () => {
    expect(TITULOS.length).toBe(99);
    expect(TITULOS.some((t) => t.grupo === 'Loja')).toBe(false);
    expect(TITULOS_LOJA.every((t) => t.grupo === 'Loja')).toBe(true);
    expect(tituloPorId('titulo-estrategista')?.nome).toBe('Estrategista');
    for (const t of TITULOS_LOJA) expect(t.id).toMatch(/^[a-z0-9-]{2,32}$/); // aceito por /online/titulo
  });
});

describe('vitrine e posse', () => {
  const local = catalogoLocal();
  it('com servidor: preço e disponibilidade são os dele; item tirado da loja some, salvo se já é seu', () => {
    const v = montarVitrine(local, [{ id: 'tema-neon', tipo: 'tema', nome: 'Neon', preco: 123 }], []);
    expect(v.map((i) => i.id)).toEqual(['tema-neon']);
    expect(v[0].preco).toBe(123);
    const v2 = montarVitrine(local, [], ['acc-capa']);
    expect(v2.map((i) => i.id)).toEqual(['acc-capa']);
  });
  it('sem servidor (sem conta): mostra tudo com preço de referência', () => {
    const v = montarVitrine(local, null, []);
    expect(v.length).toBe(local.length);
    expect(v.every((i) => i.preco > 0)).toBe(true);
  });
  it('bloqueio de posse: só é "possuído" o que está no inventário (ou é grátis/mérito)', () => {
    const tema = local.find((i) => i.id === 'tema-neon')!;
    const tab = local.find((i) => i.id === 'tab-oceano')!;
    const acc = local.find((i) => i.id === 'acc-gorro')!;
    const tit = local.find((i) => i.id === 'titulo-xeque-mate')!;
    const vazio = { inventario: [], earned: [] };
    for (const i of [tema, tab, acc, tit]) expect(possuido(i, vazio), i.id).toBe(false);
    for (const i of [tema, tab, acc, tit]) expect(possuido(i, { inventario: [i.id], earned: [] }), i.id).toBe(true);
    expect(possuido(tab, { inventario: [], earned: ['board:oceano'] })).toBe(true); // ganho por mérito
  });
  it('acessório de loja só equipa depois de comprado', () => {
    expect(alternar({}, 'gorro', liberadosPorInventario([]))).toEqual({});
    const lib = liberadosPorInventario(['acc-gorro']);
    expect(alternar({}, 'gorro', lib)).toEqual({ cabeca: 'gorro' });
    expect(sanear({ cabeca: 'gorro' }, [])).toEqual({}); // perdeu o item: sai do mascote
    expect([...new Set(ACESSORIOS_LOJA.map((a) => a.slot))].sort()).toEqual(['cabeca', 'cabelo', 'pescoco', 'rosto', 'roupa']);
  });
});

describe('estado do botão', () => {
  it('equipar, comprar, faltam moedas, entrar na conta', () => {
    expect(estadoItem({ possuido: true, logado: false, saldo: null, preco: 300 })).toEqual({ t: 'possuido' });
    expect(estadoItem({ possuido: false, logado: false, saldo: null, preco: 300 })).toEqual({ t: 'sem-conta' });
    expect(estadoItem({ possuido: false, logado: true, saldo: 299, preco: 300 })).toEqual({ t: 'sem-saldo', faltam: 1 });
    expect(estadoItem({ possuido: false, logado: true, saldo: 300, preco: 300 })).toEqual({ t: 'comprar' });
    expect(estadoItem({ possuido: false, logado: true, saldo: null, preco: 300 })).toEqual({ t: 'sem-saldo', faltam: 300 });
  });
  it('texto da compra', () => {
    expect(textoCompra('Gorro', 250, false)).toMatch(/Comprado/);
    expect(textoCompra('Gorro', 250, true)).toMatch(/Nada foi cobrado/);
  });
});

describe('respostas do servidor', () => {
  it('normalizarLoja ignora lixo', () => {
    const l = normalizarLoja({ itens: [{ id: 'a', tipo: 'tema', nome: 'A', preco: 10 }, { id: 5 }, null, { id: 'b', tipo: 'tema', preco: -1 }], pacotes: [{ productId: 'moedas_500', nome: '500', moedas: 500 }, { productId: 'x', moedas: 0 }], evento: null });
    expect(l?.itens.map((i) => i.id)).toEqual(['a']);
    expect(l?.pacotes.map((p) => p.productId)).toEqual(['moedas_500']);
    expect(normalizarLoja(null)).toBeNull();
  });
  it('histórico: entradas inválidas somem e o motivo fica legível', () => {
    const h = normalizarHistorico([{ em: 1, delta: -300, motivo: 'loja:tema-neon', saldo: 5 }, { em: 'x' }, null]);
    expect(h).toHaveLength(1);
    expect(rotuloMotivo('loja:tema-neon', () => 'Neon')).toBe('Compra na Loja: Neon');
    expect(rotuloMotivo('compra:moedas_500')).toBe('Compra de moedas');
    expect(rotuloMotivo('missao:d-licao-1')).toBe('Missão resgatada');
    expect(rotuloMotivo('Baú diário')).toBe('Baú diário');
  });
});
