import { describe, expect, it } from 'vitest';
import { fecharSemana, ligaNova, pontosLiga, posicaoNoGrupo } from '../src/ranking/liga';
import { moedasBauLiga } from '../src/ranking/rotas';
import { Ranking } from '../src/ranking/ranking';
import { handle, jsonRes, mkDeps, mkEnvOnline, MemDO } from './helpers';

describe('ligas: regras', () => {
  it('pontos de liga: estudo + 5 por vitória + 1 por partida', () => {
    expect(pontosLiga({ escola: 20, bots: 2, online: 1, partidas: 4, moedas: 999 })).toBe(20 + 10 + 5 + 4);
    expect(pontosLiga(undefined)).toBe(0);
  });
  it('sobe no top 7, cai nos 5 últimos, escudo segura, Peão e grupo pequeno não caem', () => {
    expect(fecharSemana(ligaNova(), '2026-11-30', 3, 30, 50, 1)).toMatchObject({ div: 1, melhor: 1, ultimo: { mov: 'subiu', bau: true } });
    const bispo = { ...ligaNova(), div: 2, melhor: 2 };
    expect(fecharSemana(bispo, '2026-11-30', 28, 30, 5, 1)).toMatchObject({ div: 1, ultimo: { mov: 'caiu' } });
    expect(fecharSemana({ ...bispo, escudos: 1 }, '2026-11-30', 28, 30, 5, 1)).toMatchObject({ div: 2, escudos: 0, ultimo: { mov: 'escudo' } });
    expect(fecharSemana(bispo, '2026-11-30', 8, 9, 5, 1)).toMatchObject({ div: 2, ultimo: { mov: 'ficou' } });
    expect(fecharSemana(ligaNova(), '2026-11-30', 30, 30, 1, 1)).toMatchObject({ div: 0, ultimo: { mov: 'ficou' } });
    // escudo: 3 dias na semana, 1 por mês; o ganho da semana já protege
    const e = fecharSemana(bispo, '2026-11-30', 28, 30, 5, 3);
    expect(e).toMatchObject({ div: 2, escudos: 0, escudoMes: '2026-11', ultimo: { mov: 'escudo' } });
    expect(fecharSemana({ ...e }, '2026-11-23', 10, 30, 5, 3).escudos).toBe(0); // mesmo mês: não ganha de novo
  });
  it('posição com empate e baú', () => {
    const m = new Map([['a', 10], ['b', 30], ['c', 10]]);
    expect(posicaoNoGrupo(m, 'b')).toEqual({ pos: 1, total: 3 });
    expect(posicaoNoGrupo(m, 'c')).toEqual({ pos: 2, total: 3 });
    expect(moedasBauLiga(1, 0)).toBe(150);
    expect(moedasBauLiga(3, 4)).toBe(150);
  });
});

describe('ligas: servidor', () => {
  it('entra num grupo ao pontuar; na semana seguinte fecha, sobe e abre o baú uma vez', async () => {
    const m = mkEnvOnline();
    m.env.RANKING = new MemDO((s) => new Ranking(s, m.env));
    const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
    let n = 0;
    const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
      const headers: Record<string, string> = { 'cf-connecting-ip': `10.8.0.${++n % 250}` };
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (token) headers.authorization = `Bearer ${token}`;
      const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
      return { status: r.status, j: (await r.json().catch(() => null)) as any };
    };
    const conta = async (apelido: string) => {
      const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string };
      await req('POST', '/online/social/idade', { maior13: true }, c.token);
      return c;
    };
    const a = await conta('Ana_A');
    const b = await conta('Beto_B');
    expect((await req('GET', '/online/ranking/liga', undefined, a.token)).j).toMatchObject({ div: 0, nome: 'Peão', grupo: null });
    expect((await req('POST', '/online/missoes/progresso', { tipo: 'licao', n: 1 }, a.token)).status).toBe(200);
    expect((await req('POST', '/online/missoes/progresso', { tipo: 'botv', n: 1 }, b.token)).status).toBe(200);
    const la = (await req('GET', '/online/ranking/liga', undefined, a.token)).j;
    expect(la.grupo.linhas.map((x: any) => [x.apelido, x.valor])).toEqual([['Ana_A', 15], ['Beto_B', 10]]); // +5 de presença no dia
    expect(la.grupo.pos).toBe(1);
    expect(JSON.stringify(la)).not.toMatch(/"id"/);
    expect((await req('POST', '/online/ranking/liga/bau', {}, a.token)).status).toBe(409);
    m.t.now += 7 * 86_400_000;
    const nova = (await req('GET', '/online/ranking/liga', undefined, a.token)).j;
    expect(nova).toMatchObject({ div: 1, nome: 'Cavalo', grupo: null, ultimo: { mov: 'subiu', pos: 1, bau: true } });
    const bau = await req('POST', '/online/ranking/liga/bau', {}, a.token);
    expect(bau).toMatchObject({ status: 200, j: { moedas: 150 } });
    expect((await req('POST', '/online/ranking/liga/bau', {}, a.token)).status).toBe(409);
    expect((await req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(150);
    // Beto também subiu (2º de 2) e, ao pontuar, entra num grupo de Cavalo
    expect((await req('POST', '/online/missoes/progresso', { tipo: 'licao', n: 1 }, b.token)).status).toBe(200);
    expect((await req('GET', '/online/ranking/liga', undefined, b.token)).j).toMatchObject({ div: 1, grupo: { total: 1, pos: 1 } });
  });
});

describe('ligas: escudo de boas-vindas', () => {
  it('voltou depois de 2+ semanas: ganha escudo', async () => {
    const m = mkEnvOnline();
    const env = m.env;
    const r = new MemDO((s) => new Ranking(s, env));
    env.RANKING = r;
    const st = r.get('global');
    const up = (sem: string) => st.fetch('https://ranking/upsert', { method: 'POST', body: JSON.stringify({ id: 'a'.repeat(16), apelido: 'Ana', semana: sem, s: { escola: 10 }, g: {} }) });
    m.t.now = Date.UTC(2026, 10, 2, 12); // semana 2026-11-02
    await up('2026-11-02');
    m.t.now = Date.UTC(2026, 10, 23, 12); // 3 semanas depois
    await up('2026-11-23');
    const l = (await (await st.fetch('https://ranking/liga', { method: 'POST', body: JSON.stringify({ id: 'a'.repeat(16) }) })).json()) as any;
    expect(l).toMatchObject({ voltou: true, escudos: 1, div: 1 });
  });
});

describe('ligas: quem o ADM tirou do grupo', () => {
  it('não ganha o escudo de boas-vindas ao voltar', async () => {
    const m = mkEnvOnline();
    const env = m.env;
    const r = new MemDO((s) => new Ranking(s, env));
    env.RANKING = r;
    const st = r.get('global');
    const id = 'b'.repeat(16);
    const call = async (p: string, b: unknown) => (await (await st.fetch(`https://ranking${p}`, { method: 'POST', body: JSON.stringify(b) })).json()) as any;
    const up = (sem: string) => call('/upsert', { id, apelido: 'Bia', semana: sem, s: { escola: 10 }, g: {} });
    m.t.now = Date.UTC(2026, 10, 2, 12);
    await up('2026-11-02');
    expect((await call('/adm/ajustar', { id, tirarDoGrupo: true })).depois.grupo).toBeNull();
    m.t.now = Date.UTC(2026, 10, 23, 12);
    await up('2026-11-23');
    const l = await call('/liga', { id });
    expect(l.escudos).toBe(0);
    expect(l.voltou).toBe(false);
    expect(l.grupo).not.toBeNull(); // volta a jogar normalmente
  });
});
