import { describe, expect, it } from 'vitest';
import { saldoDe, type EcoCampos } from '../src/economia/carteira';
import { diaBR, semanaBR, xpParaNivel } from '../src/economia/catalogo';
import {
  PASSE, TETO_XP_PARTIDAS_DIA, TOTAL_DEGRAUS, XP_TRILHA, bauDoNivel, coletarPasse, fimDaSemana, ganharXp, itemDaSemana, prepararPasse, visaoPasse, xpDeEvento,
} from '../src/economia/passe';
import { handle, mkDeps, mkEnvOnline, jsonRes } from './helpers';

const NOW = Date.UTC(2026, 11, 5, 12); // sábado
const SEMANA = 7 * 86_400_000;
const pagas = (c: EcoCampos) => c.moedasPagas ?? 0;
const nova = (): EcoCampos => { const c: EcoCampos = {}; prepararPasse(c, NOW); return c; };

describe('trilha: definição', () => {
  it('20 degraus de 100 XP, poucos Fragmentos e um baú Mestre no fim', () => {
    expect(TOTAL_DEGRAUS).toBe(20);
    expect(XP_TRILHA).toBe(2000);
    const todos = PASSE.degraus.flat();
    const frag = todos.reduce((t, p) => t + (p.tipo === 'fragmentos' ? p.qtd : 0), 0);
    expect(frag).toBe(50); // escolha do Mateus: 50 Fragmentos por semana
    expect(PASSE.degraus[19]).toContainEqual({ tipo: 'bau', bau: 'mestre' });
    for (const d of PASSE.degraus) expect(d.length).toBeGreaterThan(0);
  });
  it('baú por nível: Madeira, Prata a cada 5, Real a cada 10', () => {
    expect([2, 5, 9, 10, 15, 20].map(bauDoNivel)).toEqual(['madeira', 'prata', 'madeira', 'real', 'prata', 'real']);
  });
  it('item da semana é fixo na semana e a semana acaba segunda 00h de Brasília', () => {
    const s = semanaBR(NOW);
    expect(itemDaSemana(s, 'raro')).toBe(itemDaSemana(s, 'raro'));
    expect(fimDaSemana(s)).toBe('2026-12-07T03:00:00.000Z');
  });
});

describe('XP e baús de nível', () => {
  it('conta que já tinha XP não ganha baús retroativos; cada nível novo dá um baú', () => {
    const c: EcoCampos = { xp: xpParaNivel(4) };
    prepararPasse(c, NOW);
    expect(c.nivelPremiado).toBe(4);
    const r = ganharXp(c, xpParaNivel(6) - xpParaNivel(4), NOW);
    expect(r.bausNivel.map((x) => [x.nivel, x.bau])).toEqual([[5, 'prata'], [6, 'madeira']]);
    expect(c.baus).toMatchObject({ prata: 1, madeira: 1 });
    expect(c.bausNivel?.[0].nivel).toBe(6);
    expect(ganharXp(c, 1, NOW).bausNivel).toEqual([]);
  });
  it('o XP sobe a trilha junto, até o fim dela', () => {
    const c = nova();
    ganharXp(c, 250, NOW);
    expect(c.passe?.xp).toBe(250);
    ganharXp(c, 99_999, NOW);
    expect(c.passe?.xp).toBe(XP_TRILHA);
    expect(visaoPasse(c, NOW).degrau).toBe(20);
  });
  it('partidas rendem XP com teto por dia; o teto zera no dia seguinte', () => {
    const c = nova();
    expect(xpDeEvento(c, 'partida', 1, NOW).xp).toBe(20);
    expect(xpDeEvento(c, 'vitoria', 1, NOW).xp).toBe(15);
    expect(xpDeEvento(c, 'bot', 100, NOW).xp).toBe(TETO_XP_PARTIDAS_DIA - 35);
    expect(xpDeEvento(c, 'botv', 1, NOW).xp).toBe(0);
    expect(c.xp).toBe(TETO_XP_PARTIDAS_DIA);
    expect(xpDeEvento(c, 'bot', 1, NOW + 86_400_000).xp).toBe(10);
  });
});

describe('coletar a trilha', () => {
  it('bloqueado, um degrau, repetido, todos e nada para coletar', () => {
    const c = nova();
    expect(coletarPasse(c, 1, NOW)).toMatchObject({ ok: false, codigo: 'degrau_bloqueado' });
    expect(coletarPasse(c, 21, NOW)).toMatchObject({ ok: false, codigo: 'degrau_invalido' });
    expect(coletarPasse(c, 0, NOW)).toMatchObject({ ok: false, codigo: 'nada_para_coletar' });
    ganharXp(c, 300, NOW);
    const um = coletarPasse(c, 2, NOW);
    expect(um.ok && um.entregas.map((e) => e.premio)).toEqual([{ tipo: 'bau', bau: 'madeira' }]);
    expect(coletarPasse(c, 2, NOW)).toMatchObject({ ok: false, codigo: 'ja_coletado' });
    const antes = saldoDe(c);
    const todos = coletarPasse(c, 0, NOW);
    expect(todos.ok && todos.entregas.map((e) => e.degrau)).toEqual([1, 3]);
    expect(saldoDe(c) - antes).toBe(60);
    expect(visaoPasse(c, NOW).paraColetar).toBe(0);
  });
  it('Fragmentos da trilha entram como Fragmentos (não abrem baú)', () => {
    const c = nova();
    ganharXp(c, 1000, NOW);
    coletarPasse(c, 10, NOW);
    expect(pagas(c)).toBe(20);
    expect(saldoDe(c)).toBe(20);
  });
  it('o item raro vai para a coleção; se já tem, vira cópia', () => {
    const c = nova();
    ganharXp(c, 1200, NOW);
    const id = itemDaSemana(semanaBR(NOW), 'raro');
    const r = coletarPasse(c, 12, NOW);
    expect(r.ok && r.entregas[0]).toMatchObject({ item: id, repetido: false });
    expect(c.inventario).toContain(id);
    const d: EcoCampos = { inventario: [id] };
    prepararPasse(d, NOW);
    ganharXp(d, 1200, NOW);
    const r2 = coletarPasse(d, 12, NOW);
    expect(r2.ok && r2.entregas[0]).toMatchObject({ item: id, repetido: true, copia: true });
    expect(d.copias?.[id]).toBe(1);
  });
  it('na virada da semana o que ficou sem coletar é entregue sozinho e a trilha recomeça', () => {
    const c = nova();
    ganharXp(c, 500, NOW);
    coletarPasse(c, 1, NOW);
    const depois = NOW + SEMANA;
    prepararPasse(c, depois);
    expect(c.passe).toMatchObject({ semana: semanaBR(depois), xp: 0, coletados: [], entregues: { semana: semanaBR(NOW), degraus: 4 } });
    // degraus 2 a 5: madeira, 30, 40, madeira (+ o 1 já coletado: 30)
    expect(saldoDe(c)).toBe(100);
    expect(c.baus).toMatchObject({ madeira: 5 }); // 3 dos níveis 2 a 4 + 2 da trilha
    expect(visaoPasse(c, depois).entregues).toEqual({ semana: semanaBR(NOW), degraus: 4 });
  });
});

// ------------------------------------------------------------------ pelo HTTP

async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.0.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    const c = r.j as { id: string; token: string };
    expect((await req('POST', '/online/social/idade', { maior13: true }, c.token)).status).toBe(200);
    return c;
  };
  return { ...m, req, conta };
}

describe('trilha: rotas', () => {
  it('carteira mostra a trilha; jogar contra bot dá XP; coletar entrega e atualiza o saldo', async () => {
    const s = await setup();
    expect((await s.req('POST', '/online/passe/coletar', { degrau: 1 })).status).toBe(401);
    const a = await s.conta('Leo_L');
    const c0 = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c0.passe).toMatchObject({ xp: 0, degrau: 0, total: 20, xpPorDegrau: 100, paraColetar: 0, tetoPartidasDia: 400 });
    expect(c0.passe.degraus).toHaveLength(20);
    expect((await s.req('POST', '/online/passe/coletar', { degrau: 'x' }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/passe/coletar', { degrau: 1 }, a.token)).j.codigo).toBe('degrau_bloqueado');

    const p = await s.req('POST', '/online/missoes/progresso', { tipo: 'bot', n: 1 }, a.token);
    expect(p.status).toBe(200);
    expect(p.j).toMatchObject({ ganhouXp: 10, xp: 10 });

    // mais uma partida (depois do intervalo de 60 s); para o teste, põe a trilha em 150 XP
    s.t.now += 61_000;
    await s.req('POST', '/online/missoes/progresso', { tipo: 'bot', n: 1 }, a.token);
    const st = s.contas.states.get(a.id)!;
    const rec = st.store.get('c') as any;
    rec.passe.xp = 150;
    st.store.set('c', rec);

    const r = await s.req('POST', '/online/passe/coletar', { degrau: 0 }, a.token);
    expect(r.status).toBe(200);
    expect(r.j.entregas).toEqual([{ degrau: 1, premio: { tipo: 'gold', qtd: 30 } }]);
    expect(r.j.saldo).toBe(30);
    expect(r.j.passe).toMatchObject({ degrau: 1, paraColetar: 0 });
    expect((await s.req('POST', '/online/passe/coletar', { degrau: 1 }, a.token)).j.codigo).toBe('ja_coletado');
    expect(diaBR(s.t.now)).toBeTruthy();
  });
});
