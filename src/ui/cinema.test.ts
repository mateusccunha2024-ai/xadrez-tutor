import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { DURACAO_CENA, enquadrar, gerarEstilhacos, gerarFaiscas, gerarPoeira, intensidadeEmissao, lanceUnico, lerCena, rotuloCena, sementeCena, vibracao } from './cinema';

function jogar(fen: string, san: string): { antes: string; depois: string; de: string; para: string } {
  const c = new Chess(fen);
  const m = c.move(san);
  return { antes: fen, depois: c.fen(), de: m.from, para: m.to };
}
const INICIO = new Chess().fen();

describe('lerCena', () => {
  it('lance simples', () => {
    const j = jogar(INICIO, 'e4');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.tipo).toBe('lance');
    expect(c.captura).toBe(false);
    expect(c.roque).toBe(false);
  });

  it('captura com a cor da peça capturada', () => {
    const j = jogar('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'exd5');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.tipo).toBe('captura');
    expect(c.corCapturada).toBe('b');
  });

  it('en passant conta como captura', () => {
    const j = jogar('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', 'exf6');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.captura).toBe(true);
    expect(c.corCapturada).toBe('b');
  });

  it('xeque marca a casa do rei', () => {
    const j = jogar('rnbqkbnr/ppppp1pp/8/5p2/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qh5+');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.tipo).toBe('xeque');
    expect(c.rei).toBe('e8');
  });

  it('mate do pastor: rei mateado e rei vencedor', () => {
    const j = jogar('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7#');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.tipo).toBe('mate');
    expect(c.captura).toBe(true);
    expect(c.rei).toBe('e8');
    expect(c.reiVencedor).toBe('e1');
  });

  it('promoção vence xeque e captura na prioridade (abaixo só do mate)', () => {
    const j = jogar('3r4/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'exd8=Q');
    const c = lerCena(j.antes, j.depois, j.de, j.para);
    expect(c.tipo).toBe('promocao');
    expect(c.promocao).toBe(true);
    expect(c.captura).toBe(true);
  });

  it('roque', () => {
    const j = jogar('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O');
    expect(lerCena(j.antes, j.depois, j.de, j.para).roque).toBe(true);
  });

  it('sem posição anterior: não inventa captura', () => {
    const c = lerCena(null, INICIO, 'e2', 'e4');
    expect(c.captura).toBe(false);
    expect(c.tipo).toBe('lance');
  });

  it('FEN inválida não quebra', () => {
    expect(lerCena(null, 'lixo', 'e2', 'e4').tipo).toBe('lance');
  });
});

describe('semente procedural', () => {
  it('é estável para a mesma cena e muda quando a sequência muda', () => {
    const j = jogar(INICIO, 'e4');
    const cena = lerCena(j.antes, j.depois, j.de, j.para);
    expect(sementeCena(cena, 7)).toBe(sementeCena(cena, 7));
    expect(sementeCena(cena, 7)).not.toBe(sementeCena(cena, 8));
    expect(sementeCena(cena, 7)).not.toBe(sementeCena({ ...cena, para: 'd4' }, 7));
  });
});

describe('bloom emissivo', () => {
  it('prioriza mate, promoção, xeque e captura sem brilho excessivo no lance comum', () => {
    const j = jogar(INICIO, 'e4');
    const cena = lerCena(j.antes, j.depois, j.de, j.para);
    expect(intensidadeEmissao(cena)).toBe(0.5);
    expect(intensidadeEmissao({ ...cena, captura: true })).toBe(0.72);
    expect(intensidadeEmissao({ ...cena, promocao: true })).toBe(0.95);
    expect(intensidadeEmissao({ ...cena, tipo: 'xeque' })).toBe(0.82);
    expect(intensidadeEmissao({ ...cena, tipo: 'mate' })).toBe(1);
  });
});

describe('ritmo das cenas', () => {
  it('momentos mais importantes duram mais', () => {
    const d = DURACAO_CENA;
    expect(d.lance).toBeLessThan(d.captura);
    expect(d.captura).toBeLessThan(d.xeque);
    expect(d.xeque).toBeLessThan(d.promocao);
    expect(d.promocao).toBeLessThan(d.mate);
  });
  it('vibra só em momentos de impacto', () => {
    expect(vibracao('lance')).toEqual([]);
    expect(vibracao('mate').length).toBeGreaterThan(0);
  });
});

describe('partículas', () => {
  const fixo = () => 0.5;
  it('gera a quantidade pedida, com gravidade puxando para baixo na média', () => {
    const e = gerarEstilhacos(10, fixo);
    expect(e).toHaveLength(10);
    const media = e.reduce((s, x) => s + x.dy, 0) / e.length;
    expect(media).toBeGreaterThan(0);
  });
  it('faíscas sobem dentro da casa', () => {
    const f = gerarFaiscas(8, fixo);
    expect(f).toHaveLength(8);
    for (const x of f) { expect(x.x).toBeGreaterThanOrEqual(15); expect(x.x).toBeLessThanOrEqual(85); expect(x.sobe).toBeGreaterThan(0); }
  });
});

describe('origemNaCasa', () => {
  it('conta a partir do canto do tabuleiro, em casas', async () => {
    const { origemNaCasa } = await import('./board-logic');
    expect(origemNaCasa('a8', 'white')).toBe('50% 50%');
    expect(origemNaCasa('e1', 'white', 50, 88)).toBe('450% 788%');
    expect(origemNaCasa('e1', 'black')).toBe('350% 50%');
  });
});

describe('enquadrar', () => {
  it('rei no centro: câmera não desloca', () => {
    expect(enquadrar(50, 50, 1.2)).toEqual({ tx: 0, ty: 0 });
  });
  it('rei na borda: desloca até o limite, sem mostrar fundo', () => {
    const e = enquadrar(56.25, 6.25, 1.2);
    expect(e.ty).toBe(10);
    expect(e.tx).toBe(-7.5);
  });
});

describe('lanceUnico', () => {
  it('aceita a posição seguinte', () => {
    const j = jogar(INICIO, 'e4');
    expect(lanceUnico(j.antes, j.depois, j.de, j.para)).toBe(true);
  });
  it('recusa salto de vários lances (navegação na análise)', () => {
    const c = new Chess(INICIO); c.move('e4'); c.move('e5'); const m = c.move('Nf3');
    expect(lanceUnico(INICIO, c.fen(), m.from, m.to)).toBe(false);
  });
  it('aceita subpromoção', () => {
    const j = jogar('8/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'e8=N');
    expect(lanceUnico(j.antes, j.depois, j.de, j.para)).toBe(true);
  });
  it('FEN inválida: falso', () => {
    expect(lanceUnico('lixo', INICIO, 'e2', 'e4')).toBe(false);
  });
});

describe('legenda e poeira', () => {
  it('rótulo por cena; mate não tem (tem título)', () => {
    const j = jogar('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'exd5');
    expect(rotuloCena(lerCena(j.antes, j.depois, j.de, j.para))).toBe('Captura');
    const m = jogar('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7#');
    expect(rotuloCena(lerCena(m.antes, m.depois, m.de, m.para))).toBeNull();
    expect(rotuloCena(lerCena(INICIO, INICIO, 'e2', 'e4'))).toBeNull();
  });
  it('poeira sobe', () => {
    for (const p of gerarPoeira(6, () => 0.5)) expect(p.dy).toBeLessThan(0);
  });
});

describe('avisos do tabuleiro', () => {
  it('peça pendurada: atacada e sem defensor', async () => {
    const { pecasPenduradas } = await import('./board-logic');
    // cavalo branco em e5 atacado pelo cavalo de c6 e sem defensor
    expect(pecasPenduradas('r1bqkbnr/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 3', 'white')).toEqual(['e5']);
    // defendido pelo peão d4: não está pendurado
    expect(pecasPenduradas('r1bqkbnr/pppp1ppp/2n5/4N3/3PP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 3', 'white')).toEqual([]);
    expect(pecasPenduradas('lixo', 'white')).toEqual([]);
  });
  it('alvos de captura da peça selecionada', async () => {
    const { alvosDeCaptura } = await import('./board-logic');
    expect(alvosDeCaptura('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4')).toEqual(['d5']);
    expect(alvosDeCaptura(INICIO, 'e2')).toEqual([]);
  });
});
