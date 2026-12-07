import { describe, expect, it } from 'vitest';
import { diaFechado, feitosDe, lerAula, marcar, previaAmanha, PUZZLES_DA_AULA, AULA_KEY } from './aulaHoje';
import { ajustarFluxo, creditoPuzzle, LIMITE_FLUXO, msgQuaseAcerto, PASSO_FLUXO } from './fluxo';
import { faltaPara, infoDominio, lerDominio, listarDominio, registrarDominio, gravarDominio, type MapaDominio } from './dominio';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const D = (s: string) => new Date(`${s}T10:00:00`);
const DIA = 86_400_000;

describe('aula de hoje', () => {
  it('começa vazia e zera num dia novo', () => {
    const kv = mem();
    kv.setItem(AULA_KEY, JSON.stringify({ dia: '2026-12-06', feitos: ['licao'], puzzles: 3, comemorou: true }));
    expect(lerAula(kv, D('2026-12-07'))).toEqual({ dia: '2026-12-07', feitos: [], puzzles: 0, comemorou: false });
  });
  it('JSON corrompido não quebra', () => {
    const kv = mem(); kv.setItem(AULA_KEY, '{oops');
    expect(lerAula(kv, D('2026-12-07')).feitos).toEqual([]);
  });
  it('puzzles só contam depois de 3', () => {
    let e = lerAula(mem(), D('2026-12-07'));
    for (let i = 1; i < PUZZLES_DA_AULA; i++) e = marcar(e, 'puzzles');
    expect(e.feitos).not.toContain('puzzles');
    e = marcar(e, 'puzzles');
    expect(e.feitos).toEqual(['puzzles']);
    e = marcar(e, 'puzzles');
    expect(e.feitos).toEqual(['puzzles']);
  });
  it('fecha o dia só com todos os itens pedidos', () => {
    let e = lerAula(mem(), D('2026-12-07'));
    e = marcar(marcar(e, 'revisao'), 'licao');
    expect(diaFechado(e, ['revisao', 'licao', 'partida'])).toBe(false);
    expect(feitosDe(e, ['revisao', 'licao', 'partida'])).toBe(2);
    e = marcar(e, 'partida');
    expect(diaFechado(e, ['revisao', 'licao', 'partida'])).toBe(true);
    expect(diaFechado(e, [])).toBe(false);
  });
  it('prévia conta o que vence até o fim de amanhã', () => {
    const agora = D('2026-12-07');
    const amanha = D('2026-12-08').getTime();
    const depois = D('2026-12-10').getTime();
    expect(previaAmanha([amanha, amanha, depois], agora)).toContain('voltam 2 posições');
    expect(previaAmanha([amanha], agora)).toContain('volta 1 posição');
    expect(previaAmanha([depois], agora)).toContain('puzzles novos');
  });
});

describe('fluxo', () => {
  it('3 erros seguidos deixam mais fácil', () => {
    const r = ajustarFluxo([{ ok: true, ms: 1 }, { ok: false, ms: 1 }, { ok: false, ms: 1 }, { ok: false, ms: 1 }], 0);
    expect(r).toEqual({ desloc: -PASSO_FLUXO, motivo: 'facil' });
  });
  it('5 acertos rápidos deixam mais difícil, com limite', () => {
    const h = Array.from({ length: 5 }, () => ({ ok: true, ms: 5000 }));
    expect(ajustarFluxo(h, 0)).toEqual({ desloc: PASSO_FLUXO, motivo: 'dificil' });
    expect(ajustarFluxo(h, LIMITE_FLUXO).desloc).toBe(LIMITE_FLUXO);
  });
  it('acertos lentos não sobem', () => {
    const h = Array.from({ length: 5 }, () => ({ ok: true, ms: 60_000 }));
    expect(ajustarFluxo(h, 0).motivo).toBeNull();
  });
  it('crédito: dicas reduzem sem zerar; quase-acerto vale um pouco', () => {
    expect(creditoPuzzle({ errou: false, camadas: 0, passosCertos: 1 })).toBe(1);
    expect(creditoPuzzle({ errou: false, camadas: 1, passosCertos: 1 })).toBe(0.75);
    expect(creditoPuzzle({ errou: false, camadas: 3, passosCertos: 1 })).toBe(0.25);
    expect(creditoPuzzle({ errou: true, camadas: 0, passosCertos: 0 })).toBe(0);
    expect(creditoPuzzle({ errou: true, camadas: 0, passosCertos: 1 })).toBe(0.25);
  });
  it('mensagem de quase-acerto só em puzzles longos com algum acerto', () => {
    expect(msgQuaseAcerto(0, 3)).toBeNull();
    expect(msgQuaseAcerto(1, 1)).toBeNull();
    expect(msgQuaseAcerto(1, 3)).toContain('1 de 3');
  });
});

describe('mapa de domínio', () => {
  const t0 = D('2026-12-01').getTime();
  it('dominado exige 3 dias diferentes, não só volume', () => {
    let m: MapaDominio = {};
    for (let i = 0; i < 12; i++) m = registrarDominio(m, 'fork', true, t0 + i * 60_000);
    const mesmoDia = infoDominio('fork', m.fork, t0 + DIA / 2);
    expect(mesmoDia.nivel).toBe('firme');
    expect(faltaPara(mesmoDia)).toContain('2 dias diferentes');
    m = registrarDominio(m, 'fork', true, t0 + DIA);
    m = registrarDominio(m, 'fork', true, t0 + 2 * DIA);
    expect(infoDominio('fork', m.fork, t0 + 2 * DIA).nivel).toBe('dominado');
  });
  it('erros não contam dia e baixam o %', () => {
    let m: MapaDominio = {};
    for (let i = 0; i < 6; i++) m = registrarDominio(m, 'pin', false, t0 + i * DIA);
    const i = infoDominio('pin', m.pin, t0 + 6 * DIA);
    expect(i.diasCertos).toBe(0);
    expect(i.pct).toBeLessThan(30);
    expect(i.nivel).toBe('aprendendo');
  });
  it('lista ordena dominados primeiro e guarda no KV', () => {
    const kv = mem();
    gravarDominio(kv, 'pin', false, t0);
    for (let d = 0; d < 3; d++) for (let i = 0; i < 3; i++) gravarDominio(kv, 'fork', true, t0 + d * DIA + i);
    const lista = listarDominio(lerDominio(kv), t0 + 3 * DIA);
    expect(lista.map((x) => x.tema)).toEqual(['fork', 'pin']);
    expect(lista[0].nivel).toBe('dominado');
  });
  it('KV corrompido devolve vazio e tema vazio é ignorado', () => {
    const kv = mem(); kv.setItem('xt.dominio', 'x');
    expect(lerDominio(kv)).toEqual({});
    expect(registrarDominio({}, '', true, t0)).toEqual({});
  });
});
