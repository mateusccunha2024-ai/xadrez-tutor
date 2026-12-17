import { describe, expect, it } from 'vitest';
import { chegaNoEnvio, normalizarEnvio, normalizarTrocas, podeEnviarAte, rotuloMotivo, taxaDoEnvio } from '../../online/economia';
import { ENVIO_PADRAO, TROCAS_PADRAO, liquidoEnvio, pontosDe, taxaEnvio } from '../../../server/src/economia/trocas';
import { SKINS } from '../../../server/src/economia/skins';
import { pontos, requisitosTroca, resumoItens } from './Trocas';
import { erroValor, textoEnvio } from './Envio';

const comum = SKINS.find((s) => s.r === 'comum')!.id;
const raro = SKINS.find((s) => s.r === 'raro')!.id;
const epico = SKINS.find((s) => s.r === 'epico')!.id;

describe('trocas no app', () => {
  it('conta os pontos de cada lado igual ao servidor', () => {
    for (const lado of [[comum, comum, comum], [raro], [epico, comum], [raro, raro, raro]]) {
      expect(pontos(lado, 3)).toBe(pontosDe(lado, 3));
    }
    expect(pontos([comum, comum, comum], 3)).toBe(pontos([raro], 3));
    expect(pontos([raro, raro, raro], 3)).toBe(pontos([epico], 3));
  });

  it('resume itens repetidos', () => {
    expect(resumoItens([comum, comum, raro])).toMatch(/x2, /);
  });

  it('normaliza a resposta e descarta propostas e amigos malformados', () => {
    const t = normalizarTrocas({
      aberto: true, regras: TROCAS_PADRAO, podeUsar: true, fichas: 2.7, trocaveis: { [comum]: 2, x: 0, y: 'a' },
      amigos: [{ id: 'a1', apelido: 'Ana', liberadoEm: 5 }, { id: 'b', apelido: 'Bia' }],
      propostas: [
        { id: 'p1', deApelido: 'Ana', paraApelido: 'Eu', da: [comum], pede: [raro], estado: 'aberta', criado: 1, expira: 2, minha: false },
        { id: 'p2', deApelido: 'Ana', paraApelido: 'Eu', da: [], pede: [raro], estado: 'aberta', criado: 1, expira: 2, minha: false },
        { id: 'p3', deApelido: 'Ana', paraApelido: 'Eu', da: [comum], pede: [raro], estado: 'sumiu', criado: 1, expira: 2, minha: true },
      ],
    })!;
    expect(t.fichas).toBe(2);
    expect(t.trocaveis).toEqual({ [comum]: 2 });
    expect(t.amigos.map((a) => a.id)).toEqual(['a1']);
    expect(t.propostas.map((p) => p.id)).toEqual(['p1']);
    expect(normalizarTrocas({ aberto: true })).toBeNull();
    expect(requisitosTroca(t)).toContain(`nível ${TROCAS_PADRAO.nivelMin}`);
  });
});

describe('enviar moedas no app', () => {
  it('mostra a mesma taxa e o mesmo valor que chega do servidor', () => {
    for (const v of [10, 19, 20, 21, 99, 100, 333, 500]) {
      expect(taxaDoEnvio(v, ENVIO_PADRAO.taxaPct)).toBe(taxaEnvio(v, ENVIO_PADRAO.taxaPct));
      expect(chegaNoEnvio(v, ENVIO_PADRAO.taxaPct)).toBe(liquidoEnvio(v, ENVIO_PADRAO.taxaPct));
    }
  });

  const painel = normalizarEnvio({
    aberto: true, regras: ENVIO_PADRAO, podeUsar: true, disponivel: 800, travadas: 0, enviadoHoje: 450, enviadoSemana: 1000, recebidoHoje: 0,
    saldo: 900, moedasGanhas: 800, frases: { presente: 'Presente' }, envios: [
      { id: 'e1', enviado: true, apelido: 'Ana', valor: 100, liquido: 95, msg: 'presente', estado: 'feito', em: 1 },
      { id: 'e2', enviado: false, apelido: 'Bia', valor: 100, liquido: 95, msg: 'xingamento', estado: 'feito', em: 1 },
    ],
  })!;

  it('normaliza e respeita os limites do dia e da semana', () => {
    expect(painel.envios.map((e) => e.id)).toEqual(['e1']);
    expect(painel.frases.presente).toBe('Presente');
    expect(podeEnviarAte(painel)).toBe(ENVIO_PADRAO.porDia - 450);
    expect(podeEnviarAte({ ...painel, disponivel: 20 })).toBe(20);
  });

  it('valida o valor antes de mostrar a confirmação', () => {
    expect(erroValor(0, painel)).toMatch(/Digite/);
    expect(erroValor(ENVIO_PADRAO.minimo - 1, painel)).toMatch(/mínimo/);
    expect(erroValor(ENVIO_PADRAO.porDia, painel)).toMatch(/até/);
    expect(erroValor(30, painel)).toBeNull();
    expect(erroValor(30, { ...painel, disponivel: 0 })).toMatch(/não tem moedas/);
  });

  it('escreve os comprovantes e o extrato', () => {
    expect(textoEnvio(painel.envios[0])).toBe('Você enviou 100 moedas para Ana; chegaram 95.');
    expect(textoEnvio({ ...painel.envios[0], enviado: false })).toBe('Ana enviou 95 moedas para você.');
    expect(textoEnvio({ ...painel.envios[0], estado: 'estornado' })).toMatch(/voltaram/);
    expect(rotuloMotivo('envio:para:Ana')).toBe('Moedas enviadas para Ana');
    expect(rotuloMotivo('envio:volta:Ana')).toBe('Envio para Ana voltou');
    expect(rotuloMotivo('envio:de:Ana:presente')).toBe('Moedas de Ana (Presente)');
  });
});
