import { describe, expect, it } from 'vitest';
import { handle, mkDeps, mkEnv, post, jsonRes } from './helpers';
import { validarEnvio, resumir, serieDiaria, serieSequencias, somaDias, type Linha } from '../src/metricas';
import type { D1Db, D1Stmt } from '../src/types';

const AGORA = Date.UTC(2026, 11, 7, 12);

/** D1 falso: guarda as somas num Map, como o UPSERT faria. */
function memDb() {
  const linhas = new Map<string, Linha>();
  let tabela = false;
  const stmt = (sql: string, args: unknown[] = []): D1Stmt => ({
    bind: (...v) => stmt(sql, v),
    all: async <T,>() => ({ results: [...linhas.values()] as T[] }),
    run: async () => {
      if (!tabela) throw new Error('no such table');
      const [instalado, dia, evento, n] = args as [string, string, string, number];
      const k = `${instalado}|${dia}|${evento}`;
      const cur = linhas.get(k);
      linhas.set(k, { instalado, dia, evento, n: (cur?.n ?? 0) + n });
      return {};
    },
  });
  const db: D1Db = {
    prepare: (sql) => stmt(sql),
    batch: async (sts) => Promise.all(sts.map((s) => s.run())),
    exec: async () => { tabela = true; return {}; },
  };
  return { db, linhas };
}

describe('validarEnvio', () => {
  const ok = { instalado: '2026-12-05', dias: { '2026-12-06': { ativo: 1, abertura: 3 } } };
  it('aceita o formato do app', () => {
    expect(validarEnvio(ok, AGORA)).toEqual([
      { instalado: '2026-12-05', dia: '2026-12-06', evento: 'ativo', n: 1 },
      { instalado: '2026-12-05', dia: '2026-12-06', evento: 'abertura', n: 3 },
    ]);
  });
  it('corta ativo e primeira vitória para 1', () => {
    expect(validarEnvio({ instalado: '2026-12-05', dias: { '2026-12-05': { ativo: 9, vit_1m: 4 } } }, AGORA)!.map((l) => l.n)).toEqual([1, 1]);
  });
  it.each([
    ['sem corpo', null],
    ['evento desconhecido', { instalado: '2026-12-05', dias: { '2026-12-06': { hack: 1 } } }],
    ['data inválida', { instalado: '2026-02-30', dias: { '2026-12-06': { ativo: 1 } } }],
    ['dia antes da instalação', { instalado: '2026-12-05', dias: { '2026-12-04': { ativo: 1 } } }],
    ['dia no futuro', { instalado: '2026-12-05', dias: { '2026-12-20': { ativo: 1 } } }],
    ['n negativo', { instalado: '2026-12-05', dias: { '2026-12-06': { abertura: -1 } } }],
    ['n grande', { instalado: '2026-12-05', dias: { '2026-12-06': { abertura: 999 } } }],
    ['n fracionado', { instalado: '2026-12-05', dias: { '2026-12-06': { abertura: 1.5 } } }],
    ['dias vazios', { instalado: '2026-12-05', dias: {} }],
    ['campo extra com id', { instalado: '2026-12-05', dias: [] }],
  ])('recusa %s', (_n, corpo) => {
    expect(validarEnvio(corpo, AGORA)).toBeNull();
  });
  it('recusa mais de 14 dias', () => {
    const dias: Record<string, object> = {};
    for (let i = 0; i < 15; i++) dias[somaDias('2026-11-01', i)] = { ativo: 1 };
    expect(validarEnvio({ instalado: '2026-11-01', dias }, AGORA)).toBeNull();
  });
});

describe('resumir', () => {
  const L = (instalado: string, dia: string, evento: string, n = 1): Linha => ({ instalado, dia, evento, n });
  it('calcula D1 e D7 por coorte semanal, só quando o dia já passou', () => {
    const linhas = [
      L('2026-11-16', '2026-11-16', 'ativo', 10), // semana de 16/11
      L('2026-11-16', '2026-11-17', 'ativo', 5),
      L('2026-11-16', '2026-11-23', 'ativo', 2),
      L('2026-12-07', '2026-12-07', 'ativo', 4), // semana atual: D1 ainda não existe
    ];
    const r = resumir(linhas, '2026-12-07');
    const nov = r.coortes.find((c) => c.semana === '2026-11-16')!;
    expect(nov).toEqual({ semana: '2026-11-16', instalados: 10, d1: 50, d7: 20, d30: null });
    expect(r.coortes[0]).toEqual({ semana: '2026-12-07', instalados: 4, d1: null, d7: null, d30: null });
  });
  it('últimos 7 dias e mediana da primeira vitória', () => {
    const linhas = [
      L('2026-12-01', '2026-12-05', 'ativo', 7),
      L('2026-12-01', '2026-12-05', 'abertura', 14),
      L('2026-12-01', '2026-12-05', 'seq_congelada', 2),
      L('2026-12-01', '2026-12-01', 'vit_1m', 1),
      L('2026-12-01', '2026-12-01', 'vit_5m', 2),
    ];
    const r = resumir(linhas, '2026-12-07');
    expect(r.ultimos7.ativosDia).toBe(1);
    expect(r.ultimos7.sessoesPorAtivo).toBe(2);
    expect(r.ultimos7.congeladas).toBe(2);
    expect(r.vitoria.medianaAte).toBe('até 5 min');
  });
});

describe('POST /v1/metricas', () => {
  it('grava somas no D1 e cria a tabela na primeira vez', async () => {
    const { db, linhas } = memDb();
    const env = mkEnv({ DB: db });
    const { deps } = mkDeps(() => jsonRes({}, 500));
    const corpo = { instalado: '2026-12-05', dias: { '2026-12-06': { abertura: 2 } } };
    const d = { ...deps, now: () => AGORA };
    expect((await handle(post('/v1/metricas', corpo), env, d)).status).toBe(204);
    expect((await handle(post('/v1/metricas', corpo), env, d)).status).toBe(204);
    expect(linhas.get('2026-12-05|2026-12-06|abertura')?.n).toBe(4);
  });
  it('sem banco ligado aceita e descarta', async () => {
    const { deps } = mkDeps(() => jsonRes({}, 500));
    const r = await handle(post('/v1/metricas', { instalado: '2026-12-05', dias: { '2026-12-06': { ativo: 1 } } }), mkEnv(), { ...deps, now: () => AGORA });
    expect(r.status).toBe(204);
  });
  it('corpo inválido dá 400', async () => {
    const { deps } = mkDeps(() => jsonRes({}, 500));
    const r = await handle(post('/v1/metricas', { instalado: 'x' }), mkEnv(), { ...deps, now: () => AGORA });
    expect(r.status).toBe(400);
  });
});

describe('série diária do painel', () => {
  it('ativos, instalações, sessões e D1 por dia; D1 só depois que o dia seguinte passou', () => {
    const L = (instalado: string, dia: string, evento: string, n: number) => ({ instalado, dia, evento, n });
    const linhas = [
      L('2026-12-04', '2026-12-04', 'ativo', 10), L('2026-12-04', '2026-12-04', 'abertura', 15),
      L('2026-12-04', '2026-12-05', 'ativo', 4), L('2026-12-01', '2026-12-05', 'ativo', 3),
      L('2026-12-06', '2026-12-06', 'ativo', 2),
    ];
    const s = serieDiaria(linhas, '2026-12-07', 5);
    expect(s.map((d) => d.dia)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(s[2]).toEqual({ dia: '2026-12-04', ativos: 10, instalacoes: 10, sessoes: 15, d1: 40 });
    expect(s[3]).toMatchObject({ ativos: 7, instalacoes: 0, d1: null });
    expect(s[4]).toMatchObject({ ativos: 2, instalacoes: 2, d1: null }); // 06 → D1 é hoje (07), ainda não fechou
    expect(resumir(linhas, '2026-12-07').porDia).toHaveLength(28);
  });
});

describe('sequências no painel', () => {
  it('soma mantidas, congeladas e quebradas por dia e quebras por tamanho', () => {
    const L = (dia: string, evento: string, n: number) => ({ instalado: '2026-11-01', dia, evento, n });
    const s = serieSequencias([
      L('2026-12-05', 'seq_mantida', 10), L('2026-12-05', 'seq_congelada', 2), L('2026-12-05', 'seq_quebrada', 3),
      L('2026-12-05', 'quebra_1', 2), L('2026-12-05', 'quebra_7', 1), L('2026-12-06', 'seq_mantida', 4), L('2026-10-01', 'seq_quebrada', 99),
    ], '2026-12-07', 3);
    expect(s.porDia).toEqual([
      { dia: '2026-12-04', mantidas: 0, congeladas: 0, quebradas: 0 },
      { dia: '2026-12-05', mantidas: 10, congeladas: 2, quebradas: 3 },
      { dia: '2026-12-06', mantidas: 4, congeladas: 0, quebradas: 0 },
    ]);
    expect(s.quebrasPorTamanho).toEqual({ quebra_1: 2, quebra_3: 0, quebra_7: 1, quebra_30: 0 });
    expect(s.totais).toEqual({ mantidas: 14, congeladas: 2, quebradas: 3 });
    expect(validarEnvio({ instalado: '2026-12-01', dias: { '2026-12-05': { quebra_30: 1 } } }, Date.UTC(2026, 11, 7))).toHaveLength(1);
  });
});

describe('dia antes da instalação', () => {
  it('descarta só esse dia, não o envio inteiro', () => {
    const l = validarEnvio({ instalado: '2026-12-05', dias: { '2026-12-04': { seq_mantida: 1 }, '2026-12-05': { ativo: 1 } } }, Date.UTC(2026, 11, 7));
    expect(l).toEqual([{ instalado: '2026-12-05', dia: '2026-12-05', evento: 'ativo', n: 1 }]);
    expect(validarEnvio({ instalado: '2026-12-05', dias: { '2026-12-04': { ativo: 1 } } }, Date.UTC(2026, 11, 7))).toBeNull();
  });
});
