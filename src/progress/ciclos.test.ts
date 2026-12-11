import { describe, expect, it } from 'vitest';
import * as C from './ciclos';

const mem = (): C.KV => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
const L = (id: string, trilha: string, lance: string, lado: 'w' | 'b' = 'w', ideias = ['a', 'b', 'c']): C.LicaoMin => ({ id, titulo: id.toUpperCase(), trilha, lado, lance: lance.split(' '), ideias });

describe('ciclos: base', () => {
  it('lerJSON tolera lixo', () => {
    const s = mem(); s.setItem('x', '{lixo');
    expect(C.lerJSON(s, 'x', 1)).toBe(1);
  });
});

describe('ciclo 2', () => {
  it('lances aprendidos contam só os do aluno em lições feitas', () => {
    const ls = [L('a', 't', 'e4 e5 Nf3 Nc6'), L('b', 't', 'e4 c5 Nf3', 'b'), L('c', 't', 'd4 d5')];
    expect(C.lancesAprendidos(ls, { a: 1, b: 3 })).toBe(3);
    expect(C.lancesAprendidos(ls, {})).toBe(0);
  });
  it('marcos de lições', () => {
    expect(C.marcoLicoes(0)).toEqual({ atual: 0, proximo: 1, faltam: 1 });
    expect(C.marcoLicoes(7)).toEqual({ atual: 5, proximo: 10, faltam: 3 });
    expect(C.marcoLicoes(120)).toEqual({ atual: 100, proximo: null, faltam: 0 });
  });
});

describe('ciclo 3: meta semanal', () => {
  it('semana começa na segunda', () => {
    expect(C.semanaDe(new Date(2026, 11, 13))).toBe('2026-12-07'); // domingo
    expect(C.semanaDe(new Date(2026, 11, 14))).toBe('2026-12-14'); // segunda
  });
  it('soma estrelas, troca a meta e vira a semana guardando a anterior', () => {
    const s = mem();
    const d = new Date(2026, 11, 10);
    C.somarEstrelasSemana(s, d, 3);
    expect(C.escolherMetaSemana(s, d, 20)).toMatchObject({ ganhas: 3, meta: 20 });
    expect(C.escolherMetaSemana(s, d, 7).meta).toBe(10);
    const nova = C.lerSemana(s, new Date(2026, 11, 15));
    expect(nova).toMatchObject({ semana: '2026-12-14', ganhas: 0, anterior: 3, meta: 10 });
  });
});

describe('ciclo 4: caderno', () => {
  it('uma anotação por lição, mais nova primeiro', () => {
    const s = mem();
    C.anotar(s, { id: 'a', titulo: 'A', ideia: 'x', dia: 'd1' });
    C.anotar(s, { id: 'b', titulo: 'B', ideia: 'y', dia: 'd1' });
    const l = C.anotar(s, { id: 'a', titulo: 'A', ideia: 'z', dia: 'd2' });
    expect(l.map((x) => x.id + x.ideia)).toEqual(['az', 'by']);
  });
});

describe('ciclo 5: favoritas', () => {
  it('liga e desliga', () => {
    const s = mem();
    expect(C.alternarFavorita(s, 'a')).toEqual(['a']);
    expect(C.alternarFavorita(s, 'b')).toEqual(['a', 'b']);
    expect(C.alternarFavorita(s, 'a')).toEqual(['b']);
  });
});

describe('ciclo 6: calendário', () => {
  it('grade de 12 semanas começando numa segunda, com níveis pelos minutos', () => {
    const g = C.gradeDias({ '2026-12-10': { minutes: 30 }, '2026-12-09': { minutes: 5 } }, new Date(2026, 11, 10));
    expect(g.length).toBe(84);
    expect(new Date(g[0].dia + 'T12:00').getDay()).toBe(1);
    expect(g.find((d) => d.dia === '2026-12-10')?.nivel).toBe(3);
    expect(g.find((d) => d.dia === '2026-12-09')?.nivel).toBe(1);
  });
});

describe('ciclo 7a: rapidinha', () => {
  it('menor lição ainda não feita', () => {
    const ls = [L('a', 't', 'e4 e5 Nf3 Nc6'), L('b', 't', 'd4 d5'), L('c', 't', 'c4 e5')];
    expect(C.licaoRapida(ls, {})?.id).toBe('b');
    expect(C.licaoRapida(ls, { b: 1 })?.id).toBe('c');
    expect(C.licaoRapida(ls, { a: 1, b: 1, c: 2 })).toBeNull();
  });
});

describe('ciclo 7b: estilo', () => {
  it('precisa de 3 lições e pega o estilo mais estudado', () => {
    const ls = [L('g1', 'gambitos', 'e4'), L('g2', 'armadilhas', 'e4'), L('f1', 'fundamentos', 'e4')];
    expect(C.estiloDoAluno(ls, { g1: 1, g2: 1 })).toBeNull();
    expect(C.estiloDoAluno(ls, { g1: 1, g2: 1, f1: 1 })).toBe('atacante');
  });
});

describe('ciclo 8: flash de abertura', () => {
  it('3 opções legais, a certa é o lance da linha, só de lições feitas', () => {
    const ls = [L('a', 't', 'e4 e5 Nf3 Nc6 Bc4 Bc5')];
    expect(C.gerarFlash(ls, {}, () => 0)).toBeNull();
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const f = C.gerarFlash(ls, { a: 1 }, () => r)!;
      expect(f.opcoes).toHaveLength(3);
      expect(f.opcoes).toContain(f.certo);
      expect(new Set(f.opcoes).size).toBe(3);
      expect(['e4', 'Nf3', 'Bc4']).toContain(f.certo);
    }
  });
  it('5 por dia', () => {
    const s = mem();
    expect(C.flashRestantes(s, 'd')).toBe(5);
    for (let i = 0; i < 5; i++) C.contarFlash(s, 'd');
    expect(C.flashRestantes(s, 'd')).toBe(0);
    expect(C.flashRestantes(s, 'd2')).toBe(5);
  });
});

describe('ciclo 9: lembra a ideia', () => {
  it('ideia certa da lição feita e erradas de outras trilhas', () => {
    const ls = [L('a', 't1', 'e4', 'w', ['A1', 'A2']), L('b', 't2', 'e4', 'w', ['B1', 'B2']), L('c', 't3', 'e4', 'w', ['C1'])];
    const q = C.gerarQuiz(ls, { a: 1 }, () => 0.5)!;
    expect(q.licaoId).toBe('a');
    expect(['A1', 'A2']).toContain(q.certa);
    expect(q.opcoes.filter((o) => o.startsWith('A'))).toEqual([q.certa]);
    expect(q.opcoes).toHaveLength(3);
    expect(C.gerarQuiz(ls, {}, Math.random)).toBeNull();
  });
  it('uma vez por dia', () => {
    const s = mem();
    expect(C.quizFeitoHoje(s, 'd')).toBe(false);
    C.marcarQuiz(s, 'd');
    expect(C.quizFeitoHoje(s, 'd')).toBe(true);
    expect(C.quizFeitoHoje(s, 'e')).toBe(false);
  });
});

describe('ciclo 10a: foco da semana', () => {
  it('vale só na semana escolhida', () => {
    const s = mem();
    C.escolherFoco(s, new Date(2026, 11, 10), 'gambitos');
    expect(C.lerFoco(s, new Date(2026, 11, 13))).toBe('gambitos');
    expect(C.lerFoco(s, new Date(2026, 11, 14))).toBeNull();
  });
});

describe('ciclo 10b: meu motivo', () => {
  it('só aceita motivos da lista', () => {
    const s = mem();
    expect(C.lerMotivo(s)).toBeNull();
    C.escolherMotivo(s, 'Me divertir');
    expect(C.lerMotivo(s)).toBe('Me divertir');
    C.escolherMotivo(s, 'outra coisa');
    expect(C.lerMotivo(s)).toBeNull();
  });
});

describe('ciclo 11', () => {
  it('resumo da semana passada', () => {
    const hoje = new Date(2026, 11, 16);
    const sem = { semana: '2026-12-14', ganhas: 2, meta: 10, anterior: 7 };
    const cad = [{ id: 'a', titulo: 'A', ideia: 'x', dia: '2026-12-09' }, { id: 'b', titulo: 'B', ideia: 'y', dia: '2026-12-15' }];
    expect(C.resumoSemanaPassada(sem, cad, hoje)).toEqual({ estrelas: 7, ideias: 1 });
    expect(C.resumoSemanaPassada({ ...sem, anterior: 0 }, [], hoje)).toBeNull();
  });
  it('sequência de linhas perfeitas', () => {
    expect(C.proximaSequencia(2, true)).toBe(3);
    expect(C.proximaSequencia(5, false)).toBe(0);
  });
  it('hora de revisar: feitas há mais de 14 dias, mais antiga primeiro', () => {
    const s = mem();
    const dia = 86_400_000;
    const agora = 100 * dia;
    C.registrarData(s, 'a', agora - 20 * dia);
    C.registrarData(s, 'b', agora - 30 * dia);
    C.registrarData(s, 'c', agora - 2 * dia);
    const datas = C.lerJSON<Record<string, number>>(s, C.DATAS_KEY, {});
    const ls = [L('a', 't', 'e4'), L('b', 't', 'e4'), L('c', 't', 'e4')];
    expect(C.paraRevisar(ls, { a: 1, b: 2, c: 3 }, datas, agora).map((l) => l.id)).toEqual(['b', 'a']);
  });
});
