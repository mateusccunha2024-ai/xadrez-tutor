import { describe, expect, it } from 'vitest';
import { proximoMarco, textoResultadoCompartilhar, urgenciaQueda, quemTePassou, seloTop, variacaoPosicao, temBonusDoDia, textoParabens, ligaTemNovidade, metaDaSemana, progressoSubida, avisoFechamento, categoriaDosTipos, diasParaVirar, DIVISOES, novoRecorde, rivalDaLiga, textoCompartilhar, fraseLiga, fraseQuaseLa, mensagemQuaseLa, rotuloValor, textoResultado, zonaLiga, type Liga } from './ranking';

describe('ranking (cliente)', () => {
  it('rótulos com singular/plural e rating', () => {
    expect(rotuloValor('bots', 'semana', 1)).toBe('1 vitória');
    expect(rotuloValor('moedas', 'geral', 1500)).toBe('1.500 moedas');
    expect(rotuloValor('jogador', 'geral', 1520)).toBe('1.520 de rating');
    expect(rotuloValor('jogador', 'semana', 32)).toBe('+32 de rating');
  });
  it('quase lá', () => {
    expect(fraseQuaseLa({ cat: 'escola', periodo: 'semana', eu: { pos: 4, valor: 50, faltaParaSubir: 11 } })).toBe('Faltam 11 pontos para você subir para o 3º.');
    expect(fraseQuaseLa({ cat: 'jogador', periodo: 'semana', eu: { pos: 2, valor: 5, faltaParaSubir: 1 } })).toBe('Faltam 1 ponto de rating para você subir para o 1º.');
    expect(fraseQuaseLa({ cat: 'bots', periodo: 'geral', eu: { pos: 1, valor: 9, faltaParaSubir: null } })).toMatch(/1º lugar/);
    expect(fraseQuaseLa({ cat: 'bots', periodo: 'geral', eu: null })).toBeNull();
  });
  it('dias até a semana virar', () => {
    expect(diasParaVirar('2026-12-07', Date.parse('2026-12-07T12:00:00Z'))).toBe(7);
    expect(diasParaVirar('2026-12-07', Date.parse('2026-12-13T12:00:00Z'))).toBe(1);
  });
});

describe('quase lá', () => {
  const base = { cat: 'escola' as const, periodo: 'semana' as const, top: [{ pos: 3, apelido: 'Ana', valor: 60 }, { pos: 4, apelido: 'Eu', valor: 55, eu: true }], perto: [] };
  it('categoria pelos tipos enviados', () => {
    expect(categoriaDosTipos(['bot', 'botv'])).toBe('bots');
    expect(categoriaDosTipos(['licao'])).toBe('escola');
    expect(categoriaDosTipos(['bot'])).toBe('partidas');
    expect(categoriaDosTipos(['puzzle', 'sequencia'])).toBe('escola');
    expect(categoriaDosTipos(['sequencia'])).toBeNull();
    expect(temBonusDoDia(['licao', 'sequencia'])).toBe(true);
    expect(temBonusDoDia(['licao'])).toBe(false);
  });
  it('entrou, subiu, falta pouco, falta muito', () => {
    expect(mensagemQuaseLa({ ...base, eu: { pos: 4, valor: 55, faltaParaSubir: 6 } }, null)).toBe('Você entrou no ranking Escola da semana em 4º!');
    expect(mensagemQuaseLa({ ...base, eu: { pos: 4, valor: 55, faltaParaSubir: 6 } }, 7)).toBe('Você subiu para 4º no ranking Escola da semana!');
    expect(mensagemQuaseLa({ ...base, eu: { pos: 4, valor: 55, faltaParaSubir: 6 } }, 4)).toBe('Escola: faltam 6 pontos para passar Ana.');
    expect(mensagemQuaseLa({ ...base, eu: { pos: 4, valor: 55, faltaParaSubir: 99 } }, 4)).toBeNull();
    expect(mensagemQuaseLa({ ...base, eu: { pos: 1, valor: 99, faltaParaSubir: null } }, 2)).toMatch(/subiu para 1º.*Ninguém/);
    expect(mensagemQuaseLa({ ...base, eu: null }, 4)).toBeNull();
  });
});

describe('liga (cliente)', () => {
  const g = (pos: number, total = 30, zonaQueda: number | null = 25, faltaSubir = 0) => ({ linhas: [], total, pos, valor: 10, faltaSubir, zonaQueda });
  const l = (div: number, grupo: any, escudos = 0): Liga => ({ div, nome: DIVISOES[div], melhor: DIVISOES[div], escudos, semana: '2026-12-07', sobem: 7, descem: 5, ultimo: null, grupo });
  it('zonas', () => {
    expect(zonaLiga(l(1, g(3)))).toBe('subida');
    expect(zonaLiga(l(1, g(27)))).toBe('queda');
    expect(zonaLiga(l(1, g(12)))).toBe('meio');
    expect(zonaLiga(l(1, null))).toBeNull();
  });
  it('frases: alvo claro, saída na queda', () => {
    expect(fraseLiga(l(0, null))).toMatch(/para entrar num grupo/);
    expect(fraseLiga(l(1, g(3)))).toMatch(/liga Bispo/);
    expect(fraseLiga(l(5, g(1)))).toMatch(/topo/);
    expect(fraseLiga(l(2, g(27, 30, 25, 12), 1))).toMatch(/Faltam 12 pontos.*escudo/);
    expect(fraseLiga(l(2, g(27, 30, 25, 1)))).toMatch(/Faltam 1 ponto para.*zona de queda/);
  });
  it('resultado da semana', () => {
    const u = { semana: 's', pos: 2, total: 20, pontos: 50, bau: true, de: 1, para: 2 };
    expect(textoResultado({ ...u, mov: 'subiu' }).titulo).toBe('Você subiu para a liga Bispo!');
    expect(textoResultado({ ...u, mov: 'escudo', para: 1 }).titulo).toMatch(/escudo/);
    expect(textoResultado({ ...u, mov: 'caiu', para: 0 }).texto).toMatch(/Uma boa semana/);
  });
});

describe('liga extras', () => {
  const lg = (linhas: any[], pos: number | null): Liga => ({ div: 1, nome: 'Cavalo', melhor: 'Cavalo', escudos: 0, semana: '2026-12-07', sobem: 7, descem: 5, ultimo: null, grupo: { linhas, total: linhas.length, pos, valor: linhas.find((x) => x.eu)?.valor ?? 0, faltaSubir: 0, zonaQueda: null } });
  it('rival = quem está logo acima', () => {
    const l = lg([{ pos: 1, apelido: 'A', valor: 50 }, { pos: 2, apelido: 'B', valor: 30 }, { pos: 3, apelido: 'Eu', valor: 22, eu: true }], 3);
    expect(rivalDaLiga(l)).toEqual({ apelido: 'B', diferenca: 8 });
    expect(rivalDaLiga(lg([{ pos: 1, apelido: 'Eu', valor: 5, eu: true }], 1))).toBeNull();
  });
  it('urgência só nas últimas 24 h; compartilhar; recorde', () => {
    expect(avisoFechamento('2026-12-07', Date.parse('2026-12-10T12:00:00Z'))).toBeNull();
    expect(avisoFechamento('2026-12-07', Date.parse('2026-12-13T22:00:00Z'))).toBe('Faltam 5 h para a liga fechar.');
    expect(textoCompartilhar(lg([{ pos: 2, apelido: 'Eu', valor: 40, eu: true }], 2))).toMatch(/2º na liga Cavalo.*40 pontos/);
    expect(novoRecorde(50, 40)).toBe(50);
    expect(novoRecorde(30, 40)).toBeNull();
    expect(novoRecorde(30, 0)).toBeNull();
  });
});

describe('liga: progresso e meta', () => {
  const lg = (pos: number | null, valor: number, faltaSubir: number, ultimo: any = null) => ({ sobem: 7, ultimo, grupo: { linhas: [], total: 20, pos, valor, faltaSubir, zonaQueda: null } });
  it('barra até a zona de subida', () => {
    expect(progressoSubida(lg(10, 30, 10))).toBe(0.75);
    expect(progressoSubida(lg(3, 30, 0))).toBe(1);
    expect(progressoSubida({ sobem: 7, grupo: null })).toBe(0);
  });
  it('meta em lições/vitórias', () => {
    expect(metaDaSemana(lg(10, 30, 12))).toBe('Meta: 2 lições (ou 3 vitórias) e você entra na zona de subida.');
    expect(metaDaSemana(lg(10, 30, 4))).toBe('Meta: 1 lição (ou 1 vitória) e você entra na zona de subida.');
    expect(metaDaSemana(lg(2, 30, 0))).toBeNull();
  });
  it('novidade: resultado não visto ou baú por abrir', () => {
    const u = { semana: 's1', bau: false };
    expect(ligaTemNovidade({ ultimo: u as any }, 's1')).toBe(false);
    expect(ligaTemNovidade({ ultimo: u as any }, null)).toBe(true);
    expect(ligaTemNovidade({ ultimo: { ...u, bau: true } as any }, 's1')).toBe(true);
    expect(ligaTemNovidade({ ultimo: null }, null)).toBe(false);
  });
});

describe('parabéns', () => {
  it('texto', () => {
    expect(textoParabens([])).toBeNull();
    expect(textoParabens(['Ana'])).toBe('Ana te deu parabéns esta semana!');
    expect(textoParabens(['Ana', 'Beto', 'Ana'])).toBe('Ana e Beto te deram parabéns esta semana!');
    expect(textoParabens(['A', 'B', 'C', 'D'])).toBe('A, B e mais 2 te deram parabéns esta semana!');
  });
});

describe('variação de posição', () => {
  it('positivo quando sobe', () => {
    expect(variacaoPosicao(10, 7)).toBe(3);
    expect(variacaoPosicao(5, 8)).toBe(-3);
    expect(variacaoPosicao(undefined, 3)).toBeNull();
  });
});

describe('selo e quem te passou', () => {
  it('selo top', () => {
    expect(seloTop(1, 10)).toBeNull();
    expect(seloTop(1, 200)).toBe('Top 1%');
    expect(seloTop(9, 100)).toBe('Top 10%');
    expect(seloTop(60, 100)).toBeNull();
  });
  it('te passou', () => {
    expect(quemTePassou({ pos: 3 }, { pos: 4, rival: { apelido: 'Ana', diferenca: 4 } })).toBe('Ana te passou! Faltam 5 pontos para recuperar o lugar.');
    expect(quemTePassou({ pos: 4 }, { pos: 3, rival: { apelido: 'Ana', diferenca: 4 } })).toBeNull();
    expect(quemTePassou(null, { pos: 4, rival: { apelido: 'Ana', diferenca: 4 } })).toBeNull();
  });
});

describe('marcos, compartilhar resultado e urgência', () => {
  it('próximo marco', () => {
    expect(proximoMarco(880)).toEqual({ marco: 1000, falta: 120 });
    expect(proximoMarco(0)).toEqual({ marco: 100, falta: 100 });
    expect(proximoMarco(99999)).toBeNull();
  });
  it('compartilhar resultado', () => {
    expect(textoResultadoCompartilhar({ semana: 's', pos: 2, total: 20, pontos: 9, bau: true, de: 1, para: 2, mov: 'subiu' })).toMatch(/liga Bispo/);
  });
  it('urgência só no último dia, na queda e sem escudo', () => {
    const l: Liga = { div: 2, nome: 'Bispo', melhor: 'Bispo', escudos: 0, semana: '2026-12-07', sobem: 7, descem: 5, ultimo: null, grupo: { linhas: [], total: 30, pos: 28, valor: 1, faltaSubir: 30, zonaQueda: 25 } };
    expect(urgenciaQueda(l, Date.parse('2026-12-13T20:00:00Z'))).toBe(true);
    expect(urgenciaQueda(l, Date.parse('2026-12-09T20:00:00Z'))).toBe(false);
    expect(urgenciaQueda({ ...l, escudos: 1 }, Date.parse('2026-12-13T20:00:00Z'))).toBe(false);
  });
});
