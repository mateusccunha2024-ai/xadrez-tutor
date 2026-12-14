import { describe, expect, it } from 'vitest';
import { abertos, decidirVoltar, PRIO, registrar, type Item, type Situacao } from './voltar';

const base: Situacao = { teclado: false, itens: [], naHome: true, podeVoltar: false, avisadoEm: 0, agora: 10_000 };
const camada: Item = { prio: PRIO.camada };
const outra: Item = { prio: PRIO.camada };
const guarda: Item = { prio: PRIO.guarda, pergunta: { titulo: 't', texto: 'x' } };
const tela: Item = { prio: PRIO.tela };
const d = (s: Partial<Situacao>) => decidirVoltar({ ...base, ...s });

describe('voltar do Android', () => {
  it('teclado vem antes de tudo', () => expect(d({ teclado: true, itens: [camada] }).acao).toBe('teclado'));
  it('camada > guarda > tela, em qualquer ordem de abertura', () => {
    expect(d({ itens: [camada, guarda, tela] })).toEqual({ acao: 'fechar', item: camada });
    expect(d({ itens: [guarda, tela], podeVoltar: true })).toEqual({ acao: 'perguntar', item: guarda });
    expect(d({ itens: [tela], podeVoltar: true })).toEqual({ acao: 'fechar', item: tela });
  });
  it('entre camadas fecha a última aberta', () => expect(d({ itens: [camada, outra] })).toEqual({ acao: 'fechar', item: outra }));
  it('sem nada aberto volta no histórico; sem histórico vai ao Início', () => {
    expect(d({ podeVoltar: true }).acao).toBe('historico');
    expect(d({ naHome: false }).acao).toBe('inicio');
  });
  it('no Início só sai no segundo toque dentro de 2 s', () => {
    expect(d({}).acao).toBe('avisar');
    expect(d({ avisadoEm: 9_000 }).acao).toBe('sair');
    expect(d({ avisadoEm: 7_000 }).acao).toBe('avisar');
  });
  it('registrar devolve a remoção', () => {
    const tirar = registrar(camada);
    expect(abertos()).toContain(camada);
    tirar();
    expect(abertos()).not.toContain(camada);
  });
});
