import { describe, expect, it } from 'vitest';
import { passarVez, respostaAmeaca, respostaPlano, respostaPorque } from './perguntas';

const INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('perguntas prontas ao Clever Hans', () => {
  it('passa a vez e limpa o en passant', () => {
    expect(passarVez('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2')?.split(' ').slice(1, 4)).toEqual(['b', 'KQkq', '-']);
  });

  it('ameaça: avisa o mate do pastor', () => {
    // brancas ameaçam Dxf7#; vez das pretas
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
    const r = respostaAmeaca(fen, 'b');
    expect(r.fala).toMatch(/mate/);
    expect(r.fala).toMatch(/Dxf7#/);
    expect(r.setas?.[0]).toMatchObject({ de: 'h5', para: 'f7' });
  });

  it('ameaça: em xeque, diz para sair do xeque', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(respostaAmeaca(fen, 'w').fala).toMatch(/xeque/);
  });

  it('ameaça: peça solta', () => {
    // cavalo branco em e5 atacado pelo peão d6 e sem defesa
    const fen = 'rnbqkbnr/ppp2ppp/3p4/4N3/8/8/PPPPPPPP/RNBQKB1R w KQkq - 0 3';
    expect(respostaAmeaca(fen, 'w').fala).toMatch(/cavalo em e5/);
  });

  it('ameaça: posição inicial é tranquila', () => {
    expect(respostaAmeaca(INICIO, 'w').fala).toMatch(/Nenhuma ameaça/);
  });

  it('plano: abertura pede o centro, depois desenvolvimento e roque', () => {
    expect(respostaPlano(INICIO, 'w').fala).toMatch(/centro/);
    const semDesenv = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    expect(respostaPlano(semDesenv, 'w').fala).toMatch(/Desenvolva/);
    const semRoque = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5';
    expect(respostaPlano(semRoque, 'w').fala).toMatch(/roque/);
  });

  it('plano: no final, traz o rei', () => {
    expect(respostaPlano('8/5k2/8/8/3P4/8/8/K7 w - - 0 40', 'w').fala).toMatch(/rei/);
  });

  it('porquê: captura, xeque, desenvolvimento e centro', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    expect(respostaPorque(fen, 'd5e4', 'w').fala).toMatch(/capturou seu peão/);
    expect(respostaPorque(INICIO.replace(' w ', ' b '), 'g8f6', 'w').fala).toMatch(/desenvolve/);
    expect(respostaPorque(INICIO.replace(' w ', ' b '), 'e7e5', 'w').fala).toMatch(/centro/);
    expect(respostaPorque(INICIO, 'e2e9', 'b').fala).toMatch(/Não consegui/);
  });
});
