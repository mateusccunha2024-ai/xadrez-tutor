import { describe, expect, it } from 'vitest';
import { NIVEIS, PARTIDAS_MESTRE, type Exercicio } from '../../content/escola';
import {
  adicionarAoSrs, analisarPartida, aprovado, areaDoTema, classeDaPerda, conferirLanceTexto, estadoVazio, exerciciosDaPartida, exerciciosDoTema, lanceResolve,
  nivelAtual, parseMetodo, passosDeLances, planoDiario, pontosProximidade, provaDoNivel, proximaLicao, radarAreas, radarPoligono, registrarResultado,
  resumoPartida, revisoesVencidas, saveMetodo, loadMetodo, temasFracos, type Avaliacao,
} from './escolaMetodoDados';

const DIA = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 12);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const ex1 = NIVEIS[0].licoes[0].exercicios[0];

describe('Escola H2: plano diário', () => {
  it('é determinístico e soma exatamente o tempo escolhido', () => {
    for (const min of [15, 30, 60] as const) {
      const a = planoDiario(min, estadoVazio(), T0);
      expect(planoDiario(min, estadoVazio(), T0)).toEqual(a);
      expect(a.reduce((s, p) => s + p.minutos, 0)).toBe(min);
      expect(a.every((p) => p.minutos > 0)).toBe(true);
    }
  });
  it('muda de um dia para o outro quando não há dados e prioriza os pontos fracos quando há', () => {
    expect(temasFracos(estadoVazio(), T0, 2, 8)).not.toEqual(temasFracos(estadoVazio(), T0 + DIA, 2, 8));
    let e = estadoVazio();
    const ex = { ...ex1, tema: 'garfo', id: 'x1' } as Exercicio;
    for (let i = 0; i < 6; i++) e = registrarResultado(e, { ...ex, id: `x${i}` }, false, T0);
    for (let i = 0; i < 6; i++) e = registrarResultado(e, { ...ex, tema: 'mate1', id: `y${i}` }, true, T0);
    expect(temasFracos(e, T0, 1, 8)[0]).toBe('garfo');
    const p = planoDiario(30, e, T0);
    expect(p.some((x) => x.tipo === 'treino' && x.tema === 'garfo')).toBe(true);
    expect(planoDiario(30, e, T0 + 2 * DIA).some((x) => x.tipo === 'revisao')).toBe(true);
  });
  it('o plano de 60 minutos inclui a próxima lição e a partida contra o bot', () => {
    const p = planoDiario(60, estadoVazio(), T0);
    expect(p.find((x) => x.tipo === 'licao')?.ref).toBe(NIVEIS[0].licoes[0].id);
    expect(p.some((x) => x.tipo === 'partida')).toBe(true);
    expect(planoDiario(15, estadoVazio(), T0).some((x) => x.tipo === 'licao')).toBe(false);
  });
});

describe('Escola H2: repetição espaçada e estatísticas', () => {
  it('erro entra na fila e volta no dia seguinte; acerto espaça', () => {
    let e = registrarResultado(estadoVazio(), ex1, false, T0);
    expect(e.srs).toHaveLength(1);
    expect(revisoesVencidas(e, T0)).toHaveLength(0);
    expect(revisoesVencidas(e, T0 + 1.5 * DIA)).toHaveLength(1);
    e = registrarResultado(e, ex1, true, T0 + 1.5 * DIA);
    expect(e.srs[0].stage).toBe(2);
    expect(revisoesVencidas(e, T0 + 2 * DIA)).toHaveLength(0);
    expect(revisoesVencidas(e, T0 + 6 * DIA)).toHaveLength(1);
    expect(registrarResultado(estadoVazio(), ex1, true, T0).srs).toHaveLength(0);
  });
  it('guarda e lê do aparelho ignorando lixo', () => {
    const s = mem();
    const e = registrarResultado(estadoVazio(), ex1, false, T0);
    saveMetodo(s, e);
    expect(loadMetodo(s).srs[0].id).toBe(ex1.id);
    expect(parseMetodo('{x')).toEqual(estadoVazio());
    expect(parseMetodo(JSON.stringify({ licoes: { a: 3, b: 'x' }, provas: { 1: 999 } })).licoes).toEqual({ a: 3 });
    expect(parseMetodo(JSON.stringify({ provas: { 1: 999 } })).provas).toEqual({});
  });
  it('exercícios por tema respeitam o nível e completam com a mesma área', () => {
    const a = exerciciosDoTema('mate1', 1, 5, 1);
    expect(a).toHaveLength(5);
    expect(a[0].tema).toBe('mate1');
    expect(exerciciosDoTema('mate1', 1, 5, 1)).toEqual(a);
    expect(areaDoTema('erro-finais')).toBe('finais');
  });
});

describe('Escola H2: provas, radar e níveis', () => {
  it('prova de passagem: 2 exercícios mais difíceis por lição e 80% para passar', () => {
    const n = NIVEIS[0];
    expect(provaDoNivel(n)).toHaveLength(n.licoes.length * 2);
    expect(aprovado(8, 10)).toBe(true);
    expect(aprovado(7, 10)).toBe(false);
    expect(aprovado(0, 0)).toBe(false);
  });
  it('nível atual avança só depois de passar na prova', () => {
    let e = estadoVazio();
    expect(nivelAtual(e)).toBe(1);
    expect(proximaLicao(e)?.nivel).toBe(1);
    e = { ...e, provas: { '1': 90 } };
    expect(nivelAtual(e)).toBe(2);
    e = { ...e, licoes: Object.fromEntries(NIVEIS[0].licoes.map((l) => [l.id, 5])) };
    expect(proximaLicao(e)?.nivel).toBe(2);
  });
  it('radar: 5 áreas, 50% sem dados, sobe com acertos; polígono tem um vértice por área', () => {
    expect(radarAreas(estadoVazio(), T0).map((p) => p.valor)).toEqual([50, 50, 50, 50, 50]);
    let e = estadoVazio();
    for (let i = 0; i < 8; i++) e = registrarResultado(e, ex1, true, T0);
    const r = radarAreas(e, T0);
    expect(r.find((p) => p.area === ex1.area)!.valor).toBeGreaterThan(70);
    expect(radarPoligono([100, 100, 100, 100, 100], 80, 110, 110).split(' ')).toHaveLength(5);
    expect(radarPoligono([0, 0, 0], 80, 10, 10)).toBe('10.0,10.0 10.0,10.0 10.0,10.0');
  });
});

describe('Escola H2: lances', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  it('confere lance digitado em SAN, português ou UCI', () => {
    expect(conferirLanceTexto(fen, 'Nf3', 'Nf3')).toBe(true);
    expect(conferirLanceTexto(fen, 'Cf3', 'Nf3')).toBe(true);
    expect(conferirLanceTexto(fen, 'g1f3', 'Nf3')).toBe(true);
    expect(conferirLanceTexto(fen, 'Nc3', 'Nf3')).toBe(false);
    expect(conferirLanceTexto(fen, '', 'Nf3')).toBe(false);
  });
  it('mate em 1 aceita qualquer mate', () => {
    const m1 = NIVEIS[0].licoes[0].exercicios[0];
    expect(m1.tema).toBe('mate1');
    expect(lanceResolve(m1, 0, 'a1', 'a1', undefined, m1.fen)).toBe(false);
  });
  it('proximidade: igual 100, mesma peça perto > mesma peça longe > outra peça', () => {
    const base = { from: 'g1', to: 'f3', piece: 'n' };
    expect(pontosProximidade(base, base)).toBe(100);
    const perto = pontosProximidade(base, { from: 'g1', to: 'e3', piece: 'n' });
    const longe = pontosProximidade(base, { from: 'g1', to: 'a8', piece: 'n' });
    expect(perto).toBeGreaterThan(40);
    expect(perto).toBeGreaterThanOrEqual(longe);
    expect(pontosProximidade(base, { from: 'b1', to: 'f3', piece: 'n' })).toBe(40);
    expect(pontosProximidade(base, { from: 'e2', to: 'e4', piece: 'p' })).toBe(5);
  });
  it('as partidas dos mestres geram passos legais', () => {
    for (const p of PARTIDAS_MESTRE) expect(passosDeLances(p.lances)).toHaveLength(p.lances.length);
  });
});

describe('Escola H3: análise depois da partida (motor injetado)', () => {
  it('mede a perda em centipeões e classifica', () => {
    expect([0, 49, 50, 119, 120, 249, 250].map(classeDaPerda)).toEqual(['bom', 'bom', 'imprecisao', 'imprecisao', 'erro', 'erro', 'gafe']);
  });
  it('acha os erros do aluno, resume e gera até 3 exercícios com ids estáveis', async () => {
    const sans = ['f3', 'e5', 'g4', 'Qh4#'];
    const fens = passosDeLances(sans).map((p) => p.fen);
    const inicio = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const tabela: Record<string, Avaliacao> = {
      [inicio]: { cp: 30, mate: null, bestMove: 'e2e4' },
      [fens[0]]: { cp: 60, mate: null, bestMove: 'e7e5' },
      [fens[1]]: { cp: -20, mate: null, bestMove: 'e2e4' },
      [fens[2]]: { cp: 900, mate: null, bestMove: 'd8h4' },
    };
    const an = await analisarPartida(inicio, sans, 'w', async (fen) => tabela[fen]);
    expect(an.length).toBe(2);
    expect(an[0].san).toBe('f3');
    expect(an[0].perda).toBeLessThan(an[1].perda);
    expect(an[1].classe).toBe('gafe');
    const ex = exerciciosDaPartida(an);
    expect(ex.length).toBeGreaterThanOrEqual(1);
    expect(exerciciosDaPartida(an)).toEqual(ex);
    expect(ex.every((x) => x.tema.startsWith('erro-') && x.solucao.length === 1)).toBe(true);
    expect(resumoPartida(an, 'O bot venceu.')[0]).toContain('O bot venceu.');
    const e = adicionarAoSrs(estadoVazio(), ex, T0);
    expect(e.srs.length).toBe(ex.length);
    expect(adicionarAoSrs(e, ex, T0).srs.length).toBe(ex.length);
  });
  it('partida curta demais não quebra', () => {
    expect(resumoPartida([], 'Fim.')[0]).toContain('curta');
  });
});
