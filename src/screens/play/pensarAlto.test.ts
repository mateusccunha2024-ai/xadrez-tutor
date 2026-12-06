import { describe, expect, it } from 'vitest';
import { comentarExplicacao, temasCitados, temasDoLance, textoAvaliacao } from './pensarAlto';

describe('pensar alto', () => {
  it('acha palavras-chave sem acento', () => {
    expect(temasCitados('Vou atacar o cavalo e controlar o centro')).toEqual(expect.arrayContaining(['ataque', 'centro']));
    expect(temasCitados('quero defender o peão e dar xeque')).toEqual(expect.arrayContaining(['defesa', 'xeque']));
    expect(temasCitados('vou trocar as damas')).toContain('troca');
    expect(temasCitados('hmm')).toEqual([]);
  });
  it('temas do lance: e4 ocupa o centro', () => {
    const ini = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(temasDoLance(ini, 'e2e4')).toContain('centro');
    expect(temasDoLance(ini, 'g1f3')).toContain('desenvolvimento');
  });
  it('temas do lance: xeque e troca', () => {
    expect(temasDoLance('4k3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d8')).toContain('xeque');
    expect(temasDoLance('rnbqkbnr/ppp1pppp/8/3p4/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3', 'c4d5')).toContain('troca');
  });
  it('temas do lance: ataque e defesa', () => {
    // cavalo c3-e4 ataca a dama em d6 (valor maior)
    expect(temasDoLance('4k3/8/3q4/8/8/2N5/8/4K3 w - - 0 1', 'c3e4')).toContain('ataque');
    // cavalo atacado pelo peão foge
    expect(temasDoLance('4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1', 'e4g3')).toContain('defesa');
  });
  it('lance inválido não quebra', () => { expect(temasDoLance('x', 'e2e4')).toEqual([]); });
  it('comentário compara com o motor', () => {
    const c = comentarExplicacao({ texto: 'quero controlar o centro', temasMotor: ['centro', 'ataque'], cp: 20, mate: null });
    expect(c).toMatch(/Boa!.*controle do centro/);
    expect(c).toMatch(/ataque/);
    expect(c).toMatch(/equilibrada/);
    expect(comentarExplicacao({ texto: 'vou dar xeque', temasMotor: ['centro'], cp: 0, mate: null })).toMatch(/outra ideia/);
    expect(comentarExplicacao({ texto: 'não sei', temasMotor: [], cp: null, mate: null })).toMatch(/Não achei um plano/);
    expect(comentarExplicacao({ texto: '  ', temasMotor: [], cp: null, mate: null })).toMatch(/Não ouvi/);
  });
  it('texto da avaliação', () => {
    expect(textoAvaliacao(300, null)).toMatch(/bem melhor/);
    expect(textoAvaliacao(-300, null)).toMatch(/apuros/);
    expect(textoAvaliacao(null, -2)).toMatch(/mate contra/);
  });
});
