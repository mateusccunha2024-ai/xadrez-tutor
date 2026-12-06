import { describe, expect, it } from 'vitest';
import {
  aval, avalTexto, compararComMelhor, descreverAcao, explainBest, explainRefutation, motivosDoLance, moveFacts, nomeGanho,
} from './explain';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('moveFacts / motivos', () => {
  it('xeque-mate', () => {
    const f = moveFacts('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')!;
    expect(f.mate).toBe(true);
    expect(motivosDoLance(f)[0]).toBe('dá xeque-mate');
    expect(explainBest('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toMatch(/^Ra8# é o melhor porque dá xeque-mate/);
  });
  it('garfo de cavalo', () => {
    const f = moveFacts('3k3r/8/8/4N3/8/8/8/4K3 w - - 0 1', 'e5f7')!;
    expect(f.garfo?.alvos.sort()).toEqual(['k', 'r']);
    expect(motivosDoLance(f).join(' ')).toMatch(/garfo: o cavalo ataca/);
  });
  it('ganha material (captura de peça solta)', () => {
    const fen = '4k3/8/8/8/4n2R/8/8/4K3 w - - 0 1';
    const f = moveFacts(fen, 'h4e4')!;
    expect(f.captured).toBe('n');
    expect(f.gain).toBe(3);
    expect(explainBest(fen, 'h4e4')).toMatch(/captura o cavalo/);
  });
  it('cravada relativa', () => {
    const f = moveFacts('3q2k1/8/5n2/8/8/8/3B4/6K1 w - - 0 1', 'd2g5')!;
    expect(f.cravada).toMatchObject({ cravada: 'n', alvo: 'q', absoluta: false });
    expect(motivosDoLance(f).join(' ')).toMatch(/crava o cavalo diante da dama/);
  });
  it('espeto (rei na frente, dama atrás) com ganho pela variante', () => {
    const fen = '4q3/8/4k3/8/8/8/8/K6R w - - 0 1';
    const f = moveFacts(fen, 'h1e1', ['h1e1', 'e6d5', 'e1e8'])!;
    expect(f.espeto).toEqual({ frente: 'k', atras: 'q' });
    expect(f.gain).toBe(9);
  });
  it('ataque descoberto', () => {
    const f = moveFacts('4q1k1/8/8/8/4N3/8/8/4R1K1 w - - 0 1', 'e4c5')!;
    expect(f.descoberto).toMatchObject({ alvo: 'q' });
  });
  it('salva a dama ameaçada', () => {
    const f = moveFacts('4k3/8/8/3p4/4Q3/8/8/4K3 w - - 0 1', 'e4h4')!;
    expect(f.salva).toBe('q');
    expect(motivosDoLance(f).join(' ')).toMatch(/salva a dama/);
  });
  it('ameaça de mate', () => {
    const f = moveFacts('6k1/5ppp/8/8/8/8/8/5RK1 w - - 0 1', 'f1d1')!;
    expect(f.ameacaMate).toBe(true);
    expect(motivosDoLance(f).join(' ')).toMatch(/ameaça dar mate/);
  });
  it('desenvolve e centraliza', () => {
    expect(motivosDoLance(moveFacts(START, 'g1f3')!).join(' ')).toMatch(/desenvolve o cavalo/);
    expect(motivosDoLance(moveFacts(START, 'e2e4')!).join(' ')).toMatch(/centro/);
  });
  it('roque', () => {
    const f = moveFacts('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1')!;
    expect(f.castle).toBe(true);
    expect(motivosDoLance(f).join(' ')).toMatch(/roque/);
  });
  it('peão passado', () => {
    const f = moveFacts('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')!;
    expect(f.pecaPassado).toBe(true);
    expect(motivosDoLance(f).join(' ')).toMatch(/peão passado/);
  });
  it('lance ilegal devolve null e texto de segurança', () => {
    expect(moveFacts(START, 'e2e5')).toBeNull();
    expect(explainBest(START, 'e2e5')).toMatch(/Não consegui/);
  });
  it('lance quieto tem frase genérica', () => {
    expect(explainBest('4k3/8/8/8/8/8/P7/4K3 w - - 0 1', 'e1d1')).toMatch(/lance mais sólido/);
  });
});

describe('comparação com o melhor', () => {
  const best = { cp: 50, mate: null };
  it('traduz a diferença', () => {
    expect(compararComMelhor(best, { cp: 40, mate: null })).toMatch(/quase igual/);
    expect(compararComMelhor(best, { cp: 0, mate: null })).toMatch(/um pouco pior/);
    expect(compararComMelhor(best, { cp: -100, mate: null })).toBe('perde um peão');
    expect(compararComMelhor(best, { cp: -300, mate: null })).toBe('perde uma peça');
    expect(compararComMelhor(best, { cp: -900, mate: null })).toMatch(/muito material/);
  });
  it('mate', () => {
    expect(compararComMelhor(best, { cp: null, mate: -3 })).toMatch(/deixa mate/);
    expect(compararComMelhor({ cp: null, mate: 2 }, { cp: 300, mate: null })).toMatch(/escapar o mate/);
    expect(compararComMelhor({ cp: null, mate: 2 }, { cp: null, mate: 4 })).toMatch(/demora/);
  });
  it('textos de avaliação', () => {
    expect(avalTexto({ cp: 40, mate: null })).toBe('+0,4');
    expect(avalTexto({ cp: -120, mate: null })).toBe('−1,2');
    expect(avalTexto({ cp: null, mate: 3 })).toBe('mate em 3');
    expect(avalTexto({ cp: null, mate: -2 })).toBe('leva mate em 2');
    expect(aval({ cp: 10, mate: null })).toBe(10);
  });
  it('nomeGanho', () => {
    expect([1, 2, 3, 5, 9].map(nomeGanho)).toEqual(['um peão', 'dois peões', 'uma peça', 'a torre', 'a dama']);
  });
});

describe('refutação', () => {
  const fen = '4k3/8/8/8/7q/8/8/K2R4 w - - 0 1';
  it('mostra a resposta que pune o lance', () => {
    expect(explainRefutation(fen, 'd1d4', ['h4d4'])).toBe('Depois de Rd4, a dama preta toma a torre em d4 com xeque e ganha a torre.');
  });
  it('xeque na resposta', () => {
    expect(descreverAcao('7k/8/8/8/7q/8/8/K7 b - - 0 1', 'h4e1')).toBe('a dama preta vai para e1 com xeque');
  });
  it('sem resposta do motor', () => {
    expect(explainRefutation(fen, 'd1d4', [])).toMatch(/Depois de Rd4/);
  });
  it('mate na resposta', () => {
    const t = explainRefutation('3r2k1/8/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a3', ['d8d1']);
    expect(t).toBe('Depois de Ra3, a torre preta vai para d1 dando xeque-mate e a partida acaba.');
  });
});
