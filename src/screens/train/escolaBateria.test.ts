// Bateria extra da Escola: mates forçados de verdade, respostas do cálculo, migração de dados antigos e aprovações antigas.
import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { CALCULO, NIVEIS } from '../../content/escola';
import { estadoVazio, nivelLiberado, parseMetodo, provaPassou, registrarProva, METODO_KEY } from './escolaMetodoDados';
import { fenFinalCalculo } from './escolaVisual';
import { provaDisponivel } from './escolaHoje';
import { estrelasNivel } from './EscolaInicio';

/**
 * Quem joga força mate em `n` lances a partir da posição? Busca completa, sem poda: dá a mesma
 * resposta da versão ingênua (jogar cada lance e perguntar isCheckmate/isGameOver), só que ~10x
 * mais rápida, porque não gera os lances três vezes por posição:
 * - o SAN do chess.js termina em '#' exatamente quando o lance dá mate, então o mate em 1 é lido
 *   da lista de lances, sem jogar cada um;
 * - xeques são tentados primeiro (a busca é "existe", a ordem não muda o resultado);
 * - na vez da defesa a lista de respostas é gerada uma vez: vazia = afogado (o mate já foi visto
 *   pelo '#'); empates por 50 lances, material e repetição continuam contando como fim de jogo.
 */
function mateForcado(g: Chess, n: number): boolean {
  if (n <= 0) return false;
  const lances = g.moves();
  if (lances.some((m) => m.endsWith('#'))) return true;
  if (n === 1) return false;
  lances.sort((a, b) => Number(b.endsWith('+')) - Number(a.endsWith('+')));
  for (const m of lances) {
    g.move(m);
    const ok = defesaPerde(g, n - 1);
    g.undo();
    if (ok) return true;
  }
  return false;
}

/** Vez da defesa: o jogo segue e toda resposta deixa o atacante com mate em `n`? */
function defesaPerde(g: Chess, n: number): boolean {
  const respostas = g.moves();
  if (respostas.length === 0) return false;
  if (g.isDrawByFiftyMoves() || g.isInsufficientMaterial() || g.isThreefoldRepetition()) return false;
  return respostas.every((r) => { g.move(r); const v = mateForcado(g, n); g.undo(); return v; });
}

describe('currículo: mates são forçados de verdade', () => {
  const mates = NIVEIS.flatMap((n) => n.licoes.flatMap((l) => l.exercicios)).filter((e) => /^mate\d$/.test(e.tema));
  it('depois do 1º lance da solução, o mate em N é forçado contra qualquer defesa', () => {
    expect(mates.length).toBeGreaterThan(10);
    for (const e of mates) {
      const n = Number(e.tema[4]);
      const g = new Chess(e.fen);
      g.move(e.solucao[0]);
      if (n === 1) { expect(g.isCheckmate(), e.id).toBe(true); continue; }
      expect(g.moves().length, `${e.id}: afogado/sem defesa`).toBeGreaterThan(0);
      const ok = g.moves().every((r) => { g.move(r); const v = mateForcado(g, n - 1); g.undo(); return v; });
      expect(ok, `${e.id}: mate em ${n} não é forçado`).toBe(true);
    }
  }, 120_000);
});

describe('cálculo: a resposta é a peça certa', () => {
  const PECA: Record<string, [string, string]> = {
    'calc-1': ['q', 'b'], 'calc-2': ['b', 'b'], 'calc-3': ['b', 'w'], 'calc-5': ['b', 'b'], 'calc-7': ['q', 'b'], 'calc-8': ['k', 'w'],
  };
  it('a casa guarda a peça da pergunta', () => {
    for (const c of CALCULO.filter((x) => x.tipo === 'casa')) {
      const esperado = PECA[c.id];
      expect(esperado, `${c.id} sem peça esperada no teste`).toBeTruthy();
      const p = new Chess(fenFinalCalculo(c)).get(c.resposta as never);
      expect(p && [p.type, p.color], c.id).toEqual(esperado);
    }
  });
  it('mate do pastor: o lance de resposta dá mate', () => {
    const c = CALCULO.find((x) => x.id === 'calc-6')!;
    const g = new Chess(fenFinalCalculo(c)); g.move(c.resposta);
    expect(g.isCheckmate()).toBe(true);
  });
});

describe('dados antigos do aparelho', () => {
  const antigo = {
    stats: { 't:mate1': { acertos: 3, erros: 1, atualizadoEm: 1 } },
    srs: [{ id: 'a', fen: new Chess().fen(), bestMove: 'e2e4', theme: 'mate1', stage: 1, due: 5 }],
    licoes: { 'n1-mate1': 4 }, provas: { '1': 70, '2': 55 }, mestre: {}, seq: { a: 2 }, hoje: { d: 3, n: 2 },
  };
  it('formato anterior (sem "passou") é lido sem perder nada', () => {
    const e = parseMetodo(JSON.stringify(antigo));
    expect(e.srs).toHaveLength(1);
    expect(e.srs[0].criadoEm).toBe(5);
    expect(e.seq.a).toBe(2);
    expect(e.licoes['n1-mate1']).toBe(4);
    expect(e.hoje).toEqual({ d: 3, n: 2 });
  });
  it('quem passou com 70% continua aprovado e com o nível seguinte liberado', () => {
    const e = parseMetodo(JSON.stringify(antigo));
    expect(provaPassou(e, 1)).toBe(true);
    expect(nivelLiberado(e, 2)).toBe(true);
    expect(provaPassou(e, 2)).toBe(false);
    expect(nivelLiberado(e, 3)).toBe(false);
    expect(estrelasNivel(e, NIVEIS[0])).toBeGreaterThanOrEqual(2);
    expect(provaDisponivel(e)).not.toBe(1);
  });
  it('prova nova: 70% não aprova; 80% aprova; aprovação nunca some com nota pior depois', () => {
    let e = registrarProva(estadoVazio(), 1, 70);
    expect(provaPassou(e, 1)).toBe(false);
    e = registrarProva(e, 1, 80);
    expect(provaPassou(e, 1)).toBe(true);
    e = registrarProva(e, 1, 30);
    expect(provaPassou(e, 1)).toBe(true);
    expect(e.provas['1']).toBe(80);
    const volta = parseMetodo(JSON.stringify(e));
    expect(provaPassou(volta, 1)).toBe(true);
  });
  it('depois de salvo no formato novo, 70% novo não vira aprovação na releitura', () => {
    const e = registrarProva(estadoVazio(), 1, 70);
    const volta = parseMetodo(JSON.stringify(e));
    expect(provaPassou(volta, 1)).toBe(false);
  });
  it('lixo e campos de tipo errado não derrubam nem apagam o resto', () => {
    expect(parseMetodo('{{')).toEqual(estadoVazio());
    expect(parseMetodo('[]')).toEqual(estadoVazio());
    const e = parseMetodo(JSON.stringify({ ...antigo, srs: [null, 5, { id: 1 }, ...antigo.srs], stats: 7, passou: 'x' }));
    expect(e.srs).toHaveLength(1);
    expect(e.provas['1']).toBe(70);
    expect(METODO_KEY).toBe('xt.escola.metodo');
  });
});
