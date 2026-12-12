import { describe, expect, it } from 'vitest';
import { FAIXAS, faixaAtual, faixaDoNivel, proximoPasso } from './caminho';
import { NIVEIS } from '../content/escola';
import { LESSONS } from '../content/lessons';
import { loadMetodo } from '../screens/train/escolaMetodoDados';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe('caminho', () => {
  it('8 faixas, uma por nível do currículo', () => {
    expect(FAIXAS).toHaveLength(NIVEIS.length);
    expect(faixaDoNivel(1).nome).toBe('Branca');
    expect(faixaDoNivel(8).nome).toBe('Preta');
    expect(faixaDoNivel(99).nome).toBe('Preta');
  });
  it('aluno novo: faixa Branca e a 1ª lição do currículo', () => {
    const e = loadMetodo(mem());
    expect(faixaAtual(e).nome).toBe('Branca');
    const p = proximoPasso(e, []);
    expect(p.titulo).toBe(NIVEIS[0].licoes[0].titulo);
    expect(p.href).toContain('sub=curriculo');
    expect(p.contexto).toContain('Faixa Branca');
  });
  it('sem currículo liberado, cai na trilha de lições', () => {
    const e = loadMetodo(mem());
    const tudo = { ...e, licoes: Object.fromEntries(NIVEIS.flatMap((n) => n.licoes.map((l) => [l.id, 100]))), provas: Object.fromEntries(NIVEIS.map((n) => [String(n.n), 100])) } as typeof e;
    const p = proximoPasso(tudo, []);
    expect(faixaAtual(tudo).nome).toBe('Preta');
    expect(p.contexto).toBe('Trilha de lições');
    expect(proximoPasso(tudo, LESSONS.map((l) => l.id)).contexto).toBe('Você concluiu o caminho');
  });
});

describe('etapa 4: passo Usar', () => {
  it('marca uma vez só e sobrevive a lixo no armazenamento', async () => {
    const { lerUsados, marcarUsado, USADOS_KEY } = await import('./caminho');
    const s = mem();
    expect(marcarUsado(s, 'a')).toBe(true);
    expect(marcarUsado(s, 'a')).toBe(false);
    expect(lerUsados(s)).toEqual(['a']);
    s.setItem(USADOS_KEY, '{quebrado');
    expect(lerUsados(s)).toEqual([]);
  });
});

describe('etapa 6: sessão de 10 minutos', () => {
  it('3 passos por dia, completa uma vez, zera no dia seguinte', async () => {
    const { lerSessao, marcarSessao } = await import('./caminho');
    const s = mem();
    expect(marcarSessao(s, 'd1', 'revisao').completou).toBe(false);
    expect(marcarSessao(s, 'd1', 'licao').completou).toBe(false);
    expect(marcarSessao(s, 'd1', 'licao').completou).toBe(false);
    expect(marcarSessao(s, 'd1', 'desafio')).toEqual({ feitos: ['revisao', 'licao', 'desafio'], completou: true });
    expect(marcarSessao(s, 'd1', 'desafio').completou).toBe(false);
    expect(lerSessao(s, 'd2')).toEqual([]);
  });
});

describe('etapa 7: domínio que esfria', () => {
  it('novo, aprendido, firme e esfriar', async () => {
    const { estadoTema, registrarTema, lerTemas } = await import('./caminho');
    const D = 86_400_000;
    expect(estadoTema(false, undefined, 0).estado).toBe('novo');
    expect(estadoTema(true, undefined, 0)).toEqual({ estado: 'aprendido', revisar: false });
    const s = mem();
    registrarTema(s, 'm', 0);
    expect(estadoTema(true, lerTemas(s).m, D).estado).toBe('aprendido');
    registrarTema(s, 'm', 4 * D);
    expect(lerTemas(s).m).toEqual({ primeiro: 0, ultimo: 4 * D });
    expect(estadoTema(true, lerTemas(s).m, 5 * D)).toEqual({ estado: 'firme', revisar: false });
    expect(estadoTema(true, lerTemas(s).m, 40 * D)).toEqual({ estado: 'aprendido', revisar: true });
  });
});

describe('etapa 8: exame e diploma', () => {
  it('exame do nível n dá a faixa n+1; o diploma não tem nome', async () => {
    const { faixaDoExame, textoDiploma } = await import('./caminho');
    expect(faixaDoExame(1).nome).toBe('Amarela');
    expect(faixaDoExame(8).nome).toBe('Preta');
    const t = textoDiploma(1, ['Garfo', 'Cravada'], new Date(2026, 11, 12));
    expect(t).toContain('faixa Amarela');
    expect(t).toContain('12/12/2026');
    expect(t).toContain('Garfo, Cravada');
    expect(textoDiploma(8, [], new Date(2026, 0, 1))).toContain('Concluí a faixa Preta');
  });
});

describe('etapa 9: objetivo', () => {
  it('guarda só objetivos válidos e recomenda módulos que existem', async () => {
    const { OBJETIVOS, escolherObjetivo, lerObjetivo, recomendados, OBJETIVO_KEY } = await import('./caminho');
    const { TRAIL } = await import('../content/lessons');
    const s = mem();
    expect(lerObjetivo(s)).toBeNull();
    escolherObjetivo(s, 'torneio');
    expect(lerObjetivo(s)).toBe('torneio');
    s.setItem(OBJETIVO_KEY, 'xyz');
    expect(lerObjetivo(s)).toBeNull();
    for (const o of OBJETIVOS) for (const m of o.modulos) expect(TRAIL.some((t) => t.id === m)).toBe(true);
    const r = recomendados('amigos', []);
    expect(r).toHaveLength(3);
    const prim = TRAIL.find((t) => t.id === r[0].modulo)!;
    expect(recomendados('amigos', prim.lessons.map((l) => l.id))[0].modulo).not.toBe(prim.id);
  });
});
