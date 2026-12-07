import { describe, expect, it } from 'vitest';
import { semanaBR } from '../src/economia/catalogo';
import { avatarPublico, melhorRating, ordenar, pontuar, visao, type Entrada } from '../src/ranking/pontos';
import { Ranking } from '../src/ranking/ranking';
import { handle, jsonRes, mkDeps, mkEnvOnline, MemDO } from './helpers';

const SEM = '2026-11-30';
const ent = (id: string, apelido: string, s: Entrada['s'], g: Entrada['g'] = {}, semana = SEM): Entrada => ({ id, apelido, semana, s, g });

describe('rankings: regras puras', () => {
  it('pontuar soma semana e geral; semana nova zera só a semanal; "jogador" geral não soma', () => {
    let r = pontuar(undefined, 'escola', 10, SEM);
    r = pontuar(r, 'escola', 5, SEM);
    expect(r).toEqual({ semana: SEM, s: { escola: 15 }, g: { escola: 15 } });
    r = pontuar(r, 'escola', 1, '2026-12-07');
    expect(r).toEqual({ semana: '2026-12-07', s: { escola: 1 }, g: { escola: 16 } });
    r = pontuar(r, 'jogador', 12, '2026-12-07');
    expect(r.s.jogador).toBe(12);
    expect(r.g.jogador).toBeUndefined();
  });

  it('melhor rating só com partidas suficientes; foto nunca vira avatar público', () => {
    expect(melhorRating({ blitz: { rating: 1600, partidas: 4 } })).toBeNull();
    expect(melhorRating({ blitz: { rating: 1600.4, partidas: 5 }, rapida: { rating: 1700, partidas: 2 } })).toBe(1600);
    expect(avatarPublico('f:abc')).toBeUndefined();
    expect(avatarPublico('p:rei')).toBe('p:rei');
  });

  it('ordena, empata na mesma posição, ignora zero e semana antiga', () => {
    const l = [ent('a', 'Ana', { bots: 3 }), ent('b', 'Beto', { bots: 5 }), ent('c', 'Caio', { bots: 3 }), ent('d', 'Duda', { bots: 0 }), ent('e', 'Eva', { bots: 9 }, {}, '2026-11-23')];
    expect(ordenar(l, 'bots', 'semana', SEM).map((x) => [x.e.apelido, x.pos])).toEqual([['Beto', 1], ['Ana', 2], ['Caio', 2]]);
  });

  it('visão: top + vizinhança (5 acima/5 abaixo) + quanto falta para subir', () => {
    const l = Array.from({ length: 30 }, (_, i) => ent(`id${i}`, `J${String(i).padStart(2, '0')}`, { escola: 300 - i * 10 }));
    const v = visao(l, 'escola', 'semana', SEM, 'id20', 10);
    expect(v.total).toBe(30);
    expect(v.top).toHaveLength(10);
    expect(v.eu).toEqual({ pos: 21, valor: 100, faltaParaSubir: 11 });
    expect(v.perto.map((x) => x.pos)).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
    expect(v.perto.find((x) => x.eu)?.apelido).toBe('J20');
    expect(JSON.stringify(v)).not.toContain('id20'); // id da conta não sai
    expect(visao(l, 'escola', 'semana', SEM, 'id0').eu).toEqual({ pos: 1, valor: 300, faltaParaSubir: null });
  });
});

async function setup() {
  const m = mkEnvOnline();
  m.env.RANKING = new MemDO((s) => new Ranking(s, m.env));
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.0.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string, maior13: boolean | null = true) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    const c = r.j as { id: string; token: string };
    if (maior13 !== null) expect((await req('POST', '/online/social/idade', { maior13 }, c.token)).status).toBe(200);
    return c;
  };
  const doConta = (id: string, rota: string, body: unknown) => m.contas.get(id).fetch(`https://conta/${rota}`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json()) as Promise<any>;
  let jogo = 0;
  const vitoria = (id: string, score: 0 | 1 = 1) => doConta(id, 'resultado', { jogoId: `j${++jogo}`, ritmo: '5+0', score, valendo: true, opRating: 1500, opRd: 200, oponente: 'x', cor: 'b', resultado: score ? '1-0' : '0-1', motivo: 'mate' });
  const ver = (token: string, q: string) => req('GET', `/online/ranking?${q}`, undefined, token);
  return { ...m, req, conta, doConta, vitoria, ver };
}

describe('rankings: servidor', () => {
  it('partidas online contam em 1v1, partidas e jogador (semana = quanto subiu)', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.vitoria(a.id);
    await s.vitoria(a.id);
    await s.vitoria(b.id);
    await s.vitoria(b.id, 0);
    const v = (await s.ver(a.token, 'cat=online&periodo=semana')).j;
    expect(v.top.map((x: any) => [x.apelido, x.valor])).toEqual([['Ana_A', 2], ['Beto_B', 1]]);
    expect(v.eu).toMatchObject({ pos: 1, valor: 2 });
    expect(v.voce).toMatchObject({ aparece: true });
    expect((await s.ver(b.token, 'cat=partidas&periodo=geral')).j.top.map((x: any) => x.valor)).toEqual([2, 2]);
    const j = (await s.ver(a.token, 'cat=jogador&periodo=semana')).j;
    expect(j.top[0].apelido).toBe('Ana_A');
    expect(j.top[0].valor).toBeGreaterThan(0);
    // "melhor jogador" geral só com 5+ partidas valendo
    expect((await s.ver(a.token, 'cat=jogador&periodo=geral')).j.total).toBe(0);
    for (let i = 0; i < 3; i++) await s.vitoria(a.id);
    expect((await s.ver(a.token, 'cat=jogador&periodo=geral')).j.top[0]).toMatchObject({ apelido: 'Ana_A' });
  });

  it('escola e bots só pelo que o servidor aceitou (teto diário); moedas: só as ganhas', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'licao', n: 1 }, a.token)).status).toBe(200);
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'botv', n: 1 }, a.token)).status).toBe(200);
    // segunda vitória "instantânea" contra bot: barrada pelo intervalo mínimo
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'botv', n: 1 }, a.token)).status).toBe(429);
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'botv', n: 5 }, a.token)).status).toBe(400);
    expect((await s.ver(a.token, 'cat=escola&periodo=semana')).j.eu).toMatchObject({ valor: 10 });
    expect((await s.ver(a.token, 'cat=bots&periodo=semana')).j.eu).toMatchObject({ valor: 1 });
    // ADM/compra creditam moedas mas não pontuam; baú pontua
    await s.doConta(a.id, 'eco/creditar', { n: 5000, motivo: 'teste' });
    expect((await s.ver(a.token, 'cat=moedas&periodo=geral')).j.total).toBe(0);
    await s.doConta(a.id, 'eco/bau', { dia: '2026-12-05', moedas: 30, xp: 5 });
    expect((await s.ver(a.token, 'cat=moedas&periodo=geral')).j.eu).toMatchObject({ valor: 30 });
  });

  it('privacidade: menor/sem idade fica de fora por padrão; pode escolher; ADM e suspensão tiram', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const kid = await s.conta('Kid_K', false);
    const sem = await s.conta('Sem_S', null);
    for (const c of [a, kid, sem]) await s.vitoria(c.id);
    let v = (await s.ver(a.token, 'cat=online&periodo=geral')).j;
    expect(v.top.map((x: any) => x.apelido)).toEqual(['Ana_A']);
    expect((await s.ver(kid.token, 'cat=online&periodo=geral')).j.voce).toMatchObject({ aparece: false, escolha: null, maior13: false });
    // a criança escolhe aparecer (só apelido); o adulto escolhe sair
    expect((await s.req('POST', '/online/ranking/aparecer', { aparecer: true }, kid.token)).status).toBe(200);
    expect((await s.req('POST', '/online/ranking/aparecer', { aparecer: false }, a.token)).status).toBe(200);
    v = (await s.ver(a.token, 'cat=online&periodo=geral')).j;
    expect(v.top.map((x: any) => x.apelido)).toEqual(['Kid_K']);
    expect(v.eu).toBeNull();
    expect(JSON.stringify(v.top)).not.toMatch(/"id"|email|maior13/i);
    await s.doConta(kid.id, 'rank/adm', { oculto: true });
    expect((await s.ver(a.token, 'cat=online&periodo=geral')).j.total).toBe(0);
    expect((await s.req('POST', '/online/ranking/aparecer', { aparecer: 'x' }, a.token)).status).toBe(400);
    expect((await s.ver(a.token, 'cat=nada&periodo=geral')).status).toBe(400);
  });

  it('amigos: só você e seus amigos; semana vira e zera o semanal', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.conta('Caio_C');
    await s.vitoria(a.id);
    await s.vitoria(b.id);
    expect((await s.ver(a.token, 'cat=online&periodo=semana&escopo=amigos')).j.top.map((x: any) => x.apelido)).toEqual(['Ana_A']);
    await s.doConta(a.id, 'soc/aceitar', { id: b.id, apelido: 'Beto_B' }).catch(() => null);
    s.t.now += 8 * 86_400_000;
    expect(semanaBR(s.t.now)).not.toBe(semanaBR(s.t.now - 8 * 86_400_000));
    expect((await s.ver(a.token, 'cat=online&periodo=semana')).j.total).toBe(0);
    expect((await s.ver(a.token, 'cat=online&periodo=geral')).j.total).toBe(2);
  });
});

describe('rankings: puzzle conta na escola', () => {
  it('puzzle certo vale 2', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'puzzle', n: 3 }, a.token)).status).toBe(200);
    expect((await s.ver(a.token, 'cat=escola&periodo=semana')).j.eu).toMatchObject({ valor: 6 });
  });
});

describe('rankings: parabéns entre amigos', () => {
  it('só amigos, 1 por semana, aparece para quem recebeu', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const c = await s.conta('Caio_C');
    expect((await s.req('POST', '/online/ranking/parabens', { apelido: 'Beto_B' }, a.token)).status).toBe(403);
    const st = s.contas.estado(a.id).store;
    st.set('soc', { ...(st.get('soc') as object), amigos: [{ id: b.id, apelido: 'Beto_B', desde: 1 }] });
    expect((await s.req('POST', '/online/ranking/parabens', { apelido: 'beto_b' }, a.token)).status).toBe(200);
    expect((await s.req('POST', '/online/ranking/parabens', { apelido: 'Beto_B' }, a.token)).status).toBe(409);
    expect((await s.req('POST', '/online/ranking/parabens', { apelido: 'Caio_C' }, a.token)).status).toBe(403);
    await s.vitoria(b.id);
    expect((await s.ver(b.token, 'cat=online&periodo=semana')).j.voce.parabens).toEqual(['Ana_A']);
    expect((await s.ver(c.token, 'cat=online&periodo=semana')).j.voce.parabens).toEqual([]);
  });
});

describe('rankings: presença diária', () => {
  it('primeiro ponto do dia conta 1 presença; moedas não contam', () => {
    let r = pontuar(undefined, 'moedas', 30, SEM, '2026-12-01');
    expect(r.s.presenca).toBeUndefined();
    r = pontuar(r, 'escola', 10, SEM, '2026-12-01');
    r = pontuar(r, 'escola', 10, SEM, '2026-12-01');
    r = pontuar(r, 'bots', 1, SEM, '2026-12-02');
    expect(r.s.presenca).toBe(2);
    expect(r.dias).toEqual(['2026-12-01', '2026-12-02']);
  });
});
