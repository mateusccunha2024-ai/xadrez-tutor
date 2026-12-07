import { describe, it, expect } from 'vitest';
import {
  aplicarAcao, descontarFila, filaDaConta, diaLocal, enfileirar, estadoInicial, marcarNivelVisto, metaCurta, multiplicadorCombo,
  nivelPorXp, parseJornada, podeEmpurrarMissoes, recompensaNivel, textoCombo, tipoParaServidor, xpParaNivel, NIVEL_MAX, TETO_XP_DIA, XP_ACAO, XP_PROVA_TENTATIVA, FILA_MAX,
} from './jornada';

const D1 = new Date(2026, 0, 10, 12);
const D2 = new Date(2026, 0, 11, 12);

describe('curva de nível (espelha o servidor)', () => {
  it('nível 1 = 0, depois base 100 + passo 50', () => {
    expect(xpParaNivel(1)).toBe(0);
    expect(xpParaNivel(2)).toBe(100);
    expect(xpParaNivel(3)).toBe(250);
    expect(xpParaNivel(4)).toBe(450);
    expect(xpParaNivel(NaN)).toBe(0);
    expect(xpParaNivel(9999)).toBe(xpParaNivel(NIVEL_MAX));
  });
  it('nivelPorXp calcula faltam e pct', () => {
    expect(nivelPorXp(0)).toMatchObject({ nivel: 1, faltam: 100, pct: 0 });
    expect(nivelPorXp(100)).toMatchObject({ nivel: 2, xpNoNivel: 0, xpDoNivel: 150, faltam: 150 });
    expect(nivelPorXp(175)).toMatchObject({ nivel: 2, pct: 50 });
    expect(nivelPorXp(-5).nivel).toBe(1);
    expect(nivelPorXp(NaN).xp).toBe(0);
  });
  it('nível máximo não tem próximo', () => {
    const i = nivelPorXp(1e9);
    expect(i).toMatchObject({ nivel: NIVEL_MAX, faltam: null, xpProximo: null, pct: 100 });
    expect(metaCurta(1e9)).toMatchObject({ faltam: null, proxima: null });
  });
});

describe('recompensas e metas', () => {
  it('recompensa cresce e marca marcos de 5 em 5', () => {
    expect(recompensaNivel(2).marco).toBe(false);
    expect(recompensaNivel(5)).toMatchObject({ marco: true, moedas: 35 });
    expect(recompensaNivel(1).nivel).toBe(2);
    expect(recompensaNivel(1000).nivel).toBe(NIVEL_MAX);
    expect(recompensaNivel(100).moedas).toBeLessThanOrEqual(200);
  });
  it('meta curta diz quanto falta', () => {
    const m = metaCurta(210);
    expect(m).toMatchObject({ nivel: 2, proximo: 3, faltam: 40 });
    expect(m.texto).toBe('Faltam 40 XP para o nível 3');
    expect(m.proxima?.nivel).toBe(3);
  });
});

describe('combo', () => {
  it('multiplicador sobe e tem teto 2x', () => {
    expect([0, 4, 5, 9, 10, 19, 20, 500].map(multiplicadorCombo)).toEqual([1, 1, 1.25, 1.25, 1.5, 1.5, 2, 2]);
  });
  it('texto de combo só a partir de 3', () => {
    expect(textoCombo(2)).toBe('');
    expect(textoCombo(3)).toBe('3 acertos seguidos');
    expect(textoCombo(5)).toContain('x1,25');
  });
});

const constNivel = (x: number) => nivelPorXp(x).nivel;
describe('aplicarAcao', () => {
  it('lição rende XP fixo e entra na fila com a sequência do dia', () => {
    const r = aplicarAcao(estadoInicial(), 'licao', true, D1);
    expect(r.xp).toBe(XP_ACAO.licao);
    expect(r.estado.fila).toEqual([{ tipo: 'licao', n: 1, conta: '' }, { tipo: 'sequencia', n: 1, conta: '' }]);
    expect(r.estado.seqDia).toBe(diaLocal(D1));
    const r2 = aplicarAcao(r.estado, 'licao', true, D1);
    expect(r2.estado.fila).toEqual([{ tipo: 'licao', n: 2, conta: '' }, { tipo: 'sequencia', n: 1, conta: '' }]);
  });
  it('acerto sobe o combo; erro zera e não dá XP', () => {
    let e = estadoInicial();
    for (let i = 0; i < 5; i++) e = aplicarAcao(e, 'exercicio', true, D1).estado;
    expect(e.combo).toBe(5);
    expect(e.melhorCombo).toBe(5);
    const r = aplicarAcao(e, 'exercicio', true, D1);
    expect(r.mult).toBe(1.25);
    expect(r.xp).toBe(Math.round(XP_ACAO.exercicio * 1.25));
    const erro = aplicarAcao(r.estado, 'puzzle', false, D1);
    expect(erro.xp).toBe(0);
    expect(erro.estado.combo).toBe(0);
    expect(erro.estado.melhorCombo).toBe(6);
    expect(erro.estado.fila.some((i) => i.tipo === 'puzzle')).toBe(false);
  });
  it('prova reprovada rende pouco e não tem combo', () => {
    const r = aplicarAcao(estadoInicial(), 'prova', false, D1);
    expect(r.xp).toBe(XP_PROVA_TENTATIVA);
    expect(r.estado.fila.some((i) => i.tipo === 'prova')).toBe(false); // reprovada não vale como missão
    expect(aplicarAcao(estadoInicial(), 'prova', true, D1, 0, 'c1').estado.fila.some((i) => i.tipo === 'prova' && i.conta === 'c1')).toBe(true);
    expect(aplicarAcao(estadoInicial(), 'prova', true, D1).xp).toBe(XP_ACAO.prova);
  });
  it('partida rende XP mas não vai para a fila (servidor conta)', () => {
    const r = aplicarAcao(estadoInicial(), 'partida', true, D1);
    expect(r.xp).toBe(XP_ACAO.partida);
    expect(r.estado.fila).toEqual([{ tipo: 'sequencia', n: 1, conta: '' }]);
  });
  it('teto diário corta o XP mas continua contando para missões', () => {
    let e: ReturnType<typeof estadoInicial> = { ...estadoInicial(), dia: diaLocal(D1), xpHoje: TETO_XP_DIA - 10, xp: 1000, seqDia: diaLocal(D1) };
    const r = aplicarAcao(e, 'licao', true, D1);
    expect(r.xp).toBe(10);
    expect(r.teto).toBe(true);
    e = r.estado;
    const r2 = aplicarAcao(e, 'licao', true, D1);
    expect(r2.xp).toBe(0);
    expect(r2.estado.fila.find((i) => i.tipo === 'licao')?.n).toBe(2);
    // novo dia zera o teto
    expect(aplicarAcao(r2.estado, 'licao', true, D2).xp).toBe(XP_ACAO.licao);
  });
  it('detecta subida de nível com recompensas de cada nível cruzado', () => {
    const e = { ...estadoInicial(), xp: 95 };
    const r = aplicarAcao(e, 'licao', true, D1);
    expect(r.subiu).toMatchObject({ de: 1, para: 2 });
    expect(r.subiu?.recompensas).toHaveLength(1);
    const grande = aplicarAcao({ ...estadoInicial(), xp: 0 }, 'prova', true, D1);
    expect(grande.subiu).toBeNull();
  });
  it('XP do servidor conta só para o nível', () => {
    const r = aplicarAcao({ ...estadoInicial(), xp: 0 }, 'licao', true, D1, 90);
    expect(r.subiu).toMatchObject({ de: constNivel(90), para: constNivel(120) });
    expect(r.estado.xp).toBe(30);
  });
  it('não muda o estado de entrada', () => {
    const e = estadoInicial();
    aplicarAcao(e, 'licao', true, D1);
    expect(e).toEqual(estadoInicial());
  });
});

describe('tipoParaServidor', () => {
  it('mapeia ações e ignora erros e partida', () => {
    expect(tipoParaServidor('licao', true)).toBe('licao');
    expect(tipoParaServidor('prova', false)).toBeNull();
    expect(tipoParaServidor('prova', true)).toBe('prova');
    expect(tipoParaServidor('revisao', true)).toBe('exercicio');
    expect(tipoParaServidor('exercicio', false)).toBeNull();
    expect(tipoParaServidor('puzzle', true)).toBe('puzzle');
    expect(tipoParaServidor('puzzle', false)).toBeNull();
    expect(tipoParaServidor('partida', true)).toBeNull();
  });
});

describe('fila', () => {
  it('junta tipos iguais da mesma conta, ignora n inválido e limita o tamanho', () => {
    let f = enfileirar([], 'exercicio', 2, 'a');
    f = enfileirar(f, 'exercicio', 3, 'a');
    expect(f).toEqual([{ tipo: 'exercicio', n: 5, conta: 'a' }]);
    expect(enfileirar(f, 'exercicio', 1, 'b')).toHaveLength(2);
    expect(enfileirar(f, 'licao', 0)).toEqual(f);
    expect(enfileirar(f, 'licao', -1)).toEqual(f);
    const muitos = Array.from({ length: FILA_MAX + 5 }, (_, i) => ({ tipo: 'licao' as const, n: i + 1, conta: 'a' }));
    expect(enfileirar(muitos, 'prova').length).toBeLessThanOrEqual(FILA_MAX);
  });
  it('descontar remove o que foi enviado só daquela conta', () => {
    const f = [{ tipo: 'exercicio' as const, n: 5, conta: 'a' }, { tipo: 'licao' as const, n: 1, conta: 'a' }, { tipo: 'licao' as const, n: 1, conta: 'b' }];
    expect(descontarFila(f, 'exercicio', 3, 'a')[0]).toEqual({ tipo: 'exercicio', n: 2, conta: 'a' });
    expect(descontarFila(f, 'licao', 1, 'a')).toHaveLength(2);
    expect(descontarFila(f, 'licao', 1, 'b').some((i) => i.conta === 'b')).toBe(false);
  });
  it('filaDaConta descarta outras contas e tudo se não há conta', () => {
    const f = [{ tipo: 'licao' as const, n: 1, conta: 'a' }, { tipo: 'licao' as const, n: 1, conta: 'b' }, { tipo: 'puzzle' as const, n: 1, conta: '' }];
    expect(filaDaConta(f, 'a')).toEqual([{ tipo: 'licao', n: 1, conta: 'a' }]);
    expect(filaDaConta(f, '')).toEqual([]);
  });
});

describe('persistência (parse)', () => {
  it('lixo vira estado inicial', () => {
    expect(parseJornada(null)).toEqual(estadoInicial());
    expect(parseJornada('{nao json')).toEqual(estadoInicial());
    expect(parseJornada('42')).toEqual(estadoInicial());
    expect(parseJornada('null')).toEqual(estadoInicial());
  });
  it('sanitiza campos e fila', () => {
    const e = parseJornada(JSON.stringify({ xp: 300.7, combo: -4, dia: 5, nivelVisto: 99, fila: [{ tipo: 'licao', n: 2 }, { tipo: 'hack', n: 3 }, null, { tipo: 'puzzle', n: 0 }] }));
    expect(e.xp).toBe(300);
    expect(e.combo).toBe(0);
    expect(e.dia).toBe('');
    expect(e.nivelVisto).toBe(99);
    expect(e.fila).toEqual([{ tipo: 'licao', n: 2, conta: '' }]);
    expect(parseJornada(JSON.stringify({ xp: 1 })).fila).toEqual([]);
  });
  it('marcarNivelVisto só sobe', () => {
    const e = marcarNivelVisto(estadoInicial(), 4);
    expect(e.nivelVisto).toBe(4);
    expect(marcarNivelVisto(e, 2).nivelVisto).toBe(4);
  });
});

describe('guarda-corpos', () => {
  it('tilt desliga o empurrão de missões', () => {
    const t = 1_000_000;
    const derrotas = [1, 2, 3].map((i) => ({ t: t - i * 1000, k: 'derrota' as const }));
    expect(podeEmpurrarMissoes([], t)).toBe(true);
    expect(podeEmpurrarMissoes(derrotas, t)).toBe(false);
    expect(podeEmpurrarMissoes(derrotas, t, t + 5000)).toBe(true);
  });
});
