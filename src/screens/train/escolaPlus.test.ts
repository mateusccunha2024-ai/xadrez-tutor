import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { CALCULO, LICOES, NIVEIS, IDEIAS_ABERTURA } from '../../content/escola';
import { agendarErro, contarDominadas, dominada, estadoVazio, feitosHoje, META_DIA, parseMetodo, registrarResultado, revisoesDeHoje, revisoesVencidas, nivelLiberado } from './escolaMetodoDados';
import { formatarTempo, lerTempoProva, notaProva, PROVA_N, salvarTempoProva, segundosRestantes, selecionarProva, tempoEsgotado } from './escolaProva';
import { novosConcluidos, provaDisponivel, tarefaHoje } from './escolaHoje';
import { FINAIS_ESCOLA, finalAtual, finalDominado, parseFinaisEsc, progressoFinais, registrarFinalEsc, VITORIAS_PARA_DOMINAR } from './escolaFinaisDados';
import { gerarPorque, razaoDoLance, responderPorque } from './escolaPorque';
import { estadoDaLinha, lanceDoLivroLinha, prefixoComum, temIdeias } from './escolaLinha';
import { conferirCalculo, fenFinalCalculo, listaDeLances, passosDoCalculo } from './escolaVisual';
import { casasAtacadas } from './escolaDicas';
import { notasDoSom } from './escolaFx';
import { passosDaLinha } from './escola';

const DIA = 86_400_000;
const T0 = Date.UTC(2026, 2, 10, 12);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const ex1 = NIVEIS[0].licoes[0].exercicios[0];

describe('repetição espaçada 1-3-7-21 e dominado', () => {
  it('erro volta em 1, depois 3, 7 e 21 dias', () => {
    let e = registrarResultado(estadoVazio(), ex1, false, T0);
    const dias: number[] = [];
    let t = T0;
    for (let i = 0; i < 4; i++) {
      const item = e.srs[0];
      dias.push(Math.round((item.due - t) / DIA));
      t = item.due;
      e = registrarResultado(e, ex1, true, t);
    }
    // datas de vencimento são início do dia local: tolera ±1 dia por fuso/horário
    expect(dias[0]).toBeGreaterThanOrEqual(0); expect(dias[0]).toBeLessThanOrEqual(1);
    expect(dias[1]).toBeGreaterThanOrEqual(2); expect(dias[1]).toBeLessThanOrEqual(3);
    expect(dias[2]).toBeGreaterThanOrEqual(6); expect(dias[2]).toBeLessThanOrEqual(7);
    expect(dias[3]).toBeGreaterThanOrEqual(20); expect(dias[3]).toBeLessThanOrEqual(21);
  });
  it('agendarErro começa no degrau de 1 dia', () => {
    const i = agendarErro({ id: 'a', fen: new Chess().fen(), bestMove: 'e2e4', theme: 'x' }, T0);
    expect(i.stage).toBe(1);
    expect(i.due).toBeGreaterThan(T0);
  });
  it('3 acertos seguidos = dominado; erro zera a sequência', () => {
    let e = registrarResultado(estadoVazio(), ex1, false, T0);
    expect(dominada(e, ex1.id)).toBe(false);
    e = registrarResultado(e, ex1, true, T0 + 2 * DIA);
    e = registrarResultado(e, ex1, true, T0 + 6 * DIA);
    expect(dominada(e, ex1.id)).toBe(false);
    e = registrarResultado(e, ex1, false, T0 + 7 * DIA);
    expect(e.seq[ex1.id]).toBe(0);
    for (let i = 0; i < 3; i++) e = registrarResultado(e, ex1, true, T0 + (10 + i) * DIA);
    expect(dominada(e, ex1.id)).toBe(true);
    expect(contarDominadas(e)).toBe(1);
  });
  it('acerto de primeira de posição nunca errada não entra na fila', () => {
    const e = registrarResultado(estadoVazio(), ex1, true, T0);
    expect(e.srs).toHaveLength(0);
    expect(e.seq).toEqual({});
  });
  it('contagem de revisões de hoje e de exercícios do dia; guarda e lê', () => {
    let e = registrarResultado(estadoVazio(), ex1, false, T0);
    expect(revisoesDeHoje(e, T0)).toBe(0);
    expect(revisoesDeHoje(e, T0 + 2 * DIA)).toBe(1);
    expect(revisoesVencidas(e, T0 + 2 * DIA)).toHaveLength(1);
    expect(feitosHoje(e, T0)).toBe(1);
    expect(feitosHoje(e, T0 + DIA)).toBe(0);
    e = registrarResultado(e, ex1, true, T0 + 2 * DIA);
    const lido = parseMetodo(JSON.stringify(e));
    expect(lido.seq).toEqual(e.seq);
    expect(lido.hoje).toEqual(e.hoje);
    expect(parseMetodo(JSON.stringify({ hoje: { d: 'x' } })).hoje).toEqual({ d: -1, n: 0 });
  });
});

describe('prova cronometrada', () => {
  const n1 = NIVEIS[0];
  it('seleciona 10 posições do nível, estável pela semente e sem repetição', () => {
    const a = selecionarProva(n1, PROVA_N, 1);
    expect(a.length).toBe(Math.min(PROVA_N, n1.licoes.reduce((s, l) => s + l.exercicios.length, 0)));
    expect(new Set(a.map((x) => x.id)).size).toBe(a.length);
    expect(selecionarProva(n1, PROVA_N, 1).map((x) => x.id)).toEqual(a.map((x) => x.id));
  });
  it('80% para passar; tempo esgotado vale erro', () => {
    expect(notaProva(['certo', 'certo', 'certo', 'certo', 'certo', 'certo', 'certo', 'certo', 'errado', 'tempo']).aprovado).toBe(true);
    const n = notaProva(['certo', 'certo', 'certo', 'certo', 'certo', 'certo', 'certo', 'errado', 'tempo', 'tempo']);
    expect(n.aprovado).toBe(false);
    expect(n.pct).toBe(70);
    expect(n.tempoEsgotado).toBe(2);
    expect(notaProva([]).aprovado).toBe(false);
  });
  it('aprovar libera o próximo nível; 70% não libera', () => {
    expect(nivelLiberado({ ...estadoVazio(), provas: { '1': 80 } }, 2)).toBe(true);
    expect(nivelLiberado({ ...estadoVazio(), provas: { '1': 70 } }, 2)).toBe(false);
  });
  it('relógio: segundos restantes, esgotado e formato', () => {
    expect(segundosRestantes(1000, 1000, 60)).toBe(60);
    expect(segundosRestantes(1000, 1000 + 59_100, 60)).toBe(1);
    expect(segundosRestantes(1000, 1000 + 70_000, 60)).toBe(0);
    expect(tempoEsgotado(0, 60_000, 60)).toBe(true);
    expect(tempoEsgotado(0, 59_000, 60)).toBe(false);
    expect(formatarTempo(65)).toBe('1:05');
  });
  it('tempo por posição configurável e validado', () => {
    const s = mem();
    expect(lerTempoProva(s)).toBe(60);
    salvarTempoProva(s, 90);
    expect(lerTempoProva(s)).toBe(90);
    s.setItem('xt.escola.provaSeg', '5');
    expect(lerTempoProva(s)).toBe(60);
  });
});

describe('cartão Hoje', () => {
  it('revisões pendentes vêm primeiro', () => {
    const e = registrarResultado(estadoVazio(), ex1, false, T0);
    expect(tarefaHoje(e, T0 + 2 * DIA).acao).toBe('revisao');
    expect(tarefaHoje(e, T0 + 2 * DIA).texto).toMatch(/1 revisão pendente/);
  });
  it('sem revisões: faltam N exercícios; depois dia fechado', () => {
    let e = estadoVazio();
    expect(tarefaHoje(e, T0).texto).toBe(`Faltam ${META_DIA} exercícios para fechar o dia`);
    for (let i = 0; i < META_DIA; i++) e = registrarResultado(e, { ...ex1, id: `z${i}` }, true, T0);
    expect(tarefaHoje(e, T0).acao).toBe('ok');
    expect(tarefaHoje(e, T0 + DIA).acao).toBe('exercicios');
  });
  it('prova do nível aparece quando todas as lições estão feitas', () => {
    const e = { ...estadoVazio(), licoes: Object.fromEntries(NIVEIS[0].licoes.map((l) => [l.id, 3])) };
    expect(provaDisponivel(e)).toBe(1);
    expect(tarefaHoje(e, T0).acao).toBe('prova');
    expect(provaDisponivel({ ...e, provas: { '1': 90 } })).toBeNull();
  });
  it('novos concluídos só uma vez', () => {
    expect(novosConcluidos([1, 2], [1])).toEqual([2]);
  });
});

describe('trilha de finais', () => {
  it('posições legais e metas válidas', () => {
    for (const f of FINAIS_ESCOLA) { expect(() => new Chess(f.fen)).not.toThrow(); expect(f.teoria.length).toBeGreaterThanOrEqual(3); }
    expect(FINAIS_ESCOLA.find((f) => f.id === 'fe-philidor')?.goal).toBe('draw');
    expect(FINAIS_ESCOLA.map((f) => f.id)).toEqual(expect.arrayContaining(['fe-rei-peao', 'fe-oposicao', 'fe-lucena', 'fe-philidor', 'fe-mate-bc', 'fe-mate-dama', 'fe-mate-torre']));
  });
  it('3 vitórias dominam; derrota não tira progresso; máximo 3', () => {
    let p = {};
    p = registrarFinalEsc(p, 'fe-lucena', true);
    p = registrarFinalEsc(p, 'fe-lucena', false);
    expect(finalDominado(p, 'fe-lucena')).toBe(false);
    for (let i = 0; i < 5; i++) p = registrarFinalEsc(p, 'fe-lucena', true);
    expect(p).toEqual({ 'fe-lucena': VITORIAS_PARA_DOMINAR });
    expect(finalDominado(p, 'fe-lucena')).toBe(true);
    expect(progressoFinais(p).dominados).toBe(1);
    expect(finalAtual(p)?.id).toBe(FINAIS_ESCOLA[0].id);
  });
  it('lê do aparelho ignorando lixo', () => {
    expect(parseFinaisEsc('{x')).toEqual({});
    expect(parseFinaisEsc(JSON.stringify({ a: 2, b: 'x', c: 9, d: 0 }))).toEqual({ a: 2, c: 3 });
  });
});

describe('Por que esse lance?', () => {
  it('xeque-mate, xeque e captura são ameaça', () => {
    const f = 'rnbqkb1r/pppp1ppp/5n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1';
    expect(razaoDoLance('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7#')).toBe('ameaca');
    expect(razaoDoLance(f, 'Qxe5+')).toBe('ameaca');
  });
  it('lance calmo de desenvolvimento é plano', () => {
    expect(razaoDoLance(new Chess().fen(), 'Nf3')).toBe('plano');
  });
  it('defender peça atacada é defesa', () => {
    const fen2 = '4k3/8/8/8/8/1n6/8/R3K3 w - - 0 1'; // cavalo preto em b3 ataca a torre solta em a1
    expect(razaoDoLance(fen2, 'Rb1')).toBe('defesa');
  });
  it('gera 3 opções, uma certa, estável; feedback certo e errado', () => {
    const fen = new Chess().fen();
    const q = gerarPorque(fen, 'Nf3');
    expect(q.opcoes).toHaveLength(3);
    expect(new Set(q.opcoes.map((o) => o.id)).size).toBe(3);
    expect(gerarPorque(fen, 'Nf3')).toEqual(q);
    expect(responderPorque(q, q.correta).ok).toBe(true);
    const errada = q.opcoes.find((o) => o.id !== q.correta)!.id;
    const r = responderPorque(q, errada);
    expect(r.ok).toBe(false);
    expect(r.texto).toMatch(/Quase/);
  });
});

describe('abertura por ideias e partida na linha', () => {
  const aberturas = LICOES.filter((l) => l.trilha === 'aberturas-brancas' || l.trilha === 'aberturas-pretas');
  it('toda abertura tem 3 planos e 2 armadilhas', () => {
    expect(aberturas.length).toBeGreaterThanOrEqual(21);
    for (const l of aberturas) {
      const i = IDEIAS_ABERTURA[l.id];
      expect(i, l.id).toBeTruthy();
      expect(i.planos).toHaveLength(3);
      expect(i.armadilhas).toHaveLength(2);
      expect(temIdeias(l)).toBe(true);
    }
    for (const id of Object.keys(IDEIAS_ABERTURA)) expect(aberturas.some((l) => l.id === id), id).toBe(true);
  });
  const linha = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'];
  it('bot segue o livro enquanto o histórico bate, depois entrega ao motor', () => {
    expect(lanceDoLivroLinha(linha, [])).toBe('e4');
    expect(lanceDoLivroLinha(linha, ['e4'])).toBe('e5');
    expect(lanceDoLivroLinha(linha, ['e4', 'e5', 'Nf3'])).toBe('Nc6');
    expect(lanceDoLivroLinha(linha, ['e4', 'c5'])).toBeNull();
    expect(lanceDoLivroLinha(linha, linha)).toBeNull();
    expect(prefixoComum(linha, ['e4', 'e5', 'd4'])).toBe(2);
    expect(estadoDaLinha(linha, ['e4'])).toBe('livro');
    expect(estadoDaLinha(linha, ['e4', 'c5'])).toBe('fora');
    expect(estadoDaLinha(linha, linha)).toBe('fim-da-linha');
  });
  it('linha de cada abertura é legal do começo ao fim', () => {
    for (const l of aberturas) expect(passosDaLinha(l).length).toBe(l.lance.length);
  });
});

describe('cálculo e visualização', () => {
  it('lições cobrem vários níveis e são legais; resposta bate com a posição final', () => {
    expect(new Set(CALCULO.map((c) => c.nivel)).size).toBeGreaterThanOrEqual(6);
    for (const c of CALCULO) {
      const { passos } = passosDoCalculo(c);
      expect(passos).toHaveLength(c.lances.length);
      const g = new Chess(fenFinalCalculo(c));
      if (c.tipo === 'casa') expect(g.board().flat().some((p) => p && p.square === c.resposta), c.id).toBe(true);
      else expect(() => g.move(c.resposta), c.id).not.toThrow();
      expect(conferirCalculo(c, c.resposta), c.id).toBe(true);
      expect(conferirCalculo(c, 'zz'), c.id).toBe(false);
    }
  });
  it('lista de lances numerada e aceita casa em maiúsculas e lance em português', () => {
    expect(listaDeLances({ ...CALCULO[0], lances: ['e4', 'e5', 'Nf3'] })).toBe('1. e4 e5 2. Nf3');
    expect(conferirCalculo(CALCULO[0], ' A5 ')).toBe(true);
    const c = CALCULO.find((x) => x.tipo === 'lance' && x.resposta === 'Nxf7')!;
    expect(conferirCalculo(c, 'Cxf7')).toBe(true);
  });
});

describe('dicas visuais e sons', () => {
  it('casas atacadas pelo adversário', () => {
    const a = casasAtacadas(new Chess().fen(), 'b');
    expect(a).toContain('a6'); expect(a).toContain('e6'); expect(a).not.toContain('e4');
    expect(casasAtacadas('lixo', 'w')).toEqual([]);
  });
  it('notas dos sons: acerto sobe, erro desce, conclusão tem arpejo', () => {
    const [a1, a2] = notasDoSom('acerto'); expect(a2.freq).toBeGreaterThan(a1.freq);
    const [e1, e2] = notasDoSom('erro'); expect(e2.freq).toBeLessThan(e1.freq);
    expect(notasDoSom('conclusao')).toHaveLength(4);
  });
});

describe('próxima lição da trilha (ciclo 1)', () => {
  it('pega a seguinte sem estrela, na ordem, e volta ao começo se precisar', async () => {
    const { proximaDaTrilha } = await import('./escola');
    const { LICOES } = await import('../../content/escola');
    const fund = LICOES.filter((l) => l.trilha === 'fundamentos');
    expect(proximaDaTrilha(fund[0], {})?.id).toBe(fund[1].id);
    expect(proximaDaTrilha(fund[0], { [fund[1].id]: 2 })?.id).toBe(fund[2].id);
    const ultima = fund[fund.length - 1];
    expect(proximaDaTrilha(ultima, {})?.id).toBe(fund[0].id);
    const tudo = Object.fromEntries(fund.map((l) => [l.id, 3]));
    expect(proximaDaTrilha(fund[0], tudo)).toBeNull();
  });
});
