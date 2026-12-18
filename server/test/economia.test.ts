import { describe, expect, it } from 'vitest';
import { aplicarProgresso, ajustar, comprarItem, creditar, creditarCompra, debitar, mesclarPermissoes, permissoesEfetivas, resgatarMissao, type EcoCampos } from '../src/economia/carteira';
import {
  CHAVE_ECONOMIA, PADRAO, carregarEconomia, diaBR, escolherMissoes, eventoAtivo, multiplicadorMoedas, nivelPorXp, proximoDiaBR, semanaBR, sortearBau, validarEconomia, xpParaNivel,
} from '../src/economia/catalogo';
import { INSTALL, START, handle, jsonRes, mkDeps, mkEnv, mkEnvOnline, modelReply, saJson, type MemKV } from './helpers';
import { processarEstornos } from '../src/economia/estorno';

const NOW = Date.UTC(2026, 11, 5, 12);
const DIA = diaBR(NOW);
const SEM = semanaBR(NOW);

describe('economia: funções puras', () => {
  it('nível: curva crescente, monótona, com faltam/xpNoNivel certos', () => {
    expect(xpParaNivel(1)).toBe(0);
    expect(xpParaNivel(2)).toBe(100);
    expect(xpParaNivel(3)).toBe(250);
    const passos = Array.from({ length: 30 }, (_, i) => xpParaNivel(i + 2) - xpParaNivel(i + 1));
    for (let i = 1; i < passos.length; i++) expect(passos[i]).toBeGreaterThan(passos[i - 1]);
    expect(nivelPorXp(0)).toMatchObject({ nivel: 1, faltam: 100 });
    expect(nivelPorXp(99).nivel).toBe(1);
    expect(nivelPorXp(100)).toMatchObject({ nivel: 2, xpNoNivel: 0, xpDoNivel: 150, faltam: 150 });
    expect(nivelPorXp(-5).nivel).toBe(1);
    expect(nivelPorXp(1e12)).toMatchObject({ nivel: 100, faltam: null });
  });

  it('dia e semana no fuso de Brasília; missões escolhidas são as mesmas no mesmo dia e mudam em outro', () => {
    expect(diaBR(Date.UTC(2026, 11, 5, 2, 59))).toBe('2026-12-04'); // 23h59 em Brasília ainda é dia 4
    expect(diaBR(Date.UTC(2026, 11, 5, 3, 0))).toBe('2026-12-05');
    expect(semanaBR(Date.UTC(2026, 11, 6, 15))).toBe('2026-11-30'); // domingo -> segunda anterior
    expect(semanaBR(Date.UTC(2026, 11, 7, 15))).toBe('2026-12-07');
    const a = escolherMissoes(PADRAO.missoesDiarias, 3, 'd:2026-12-05').map((m) => m.id);
    expect(a).toHaveLength(3);
    expect(escolherMissoes(PADRAO.missoesDiarias, 3, 'd:2026-12-05').map((m) => m.id)).toEqual(a);
    const outros = Array.from({ length: 20 }, (_, i) => escolherMissoes(PADRAO.missoesDiarias, 3, `d:2027-01-${String(i + 1).padStart(2, '0')}`).map((m) => m.id).join());
    expect(new Set(outros).size).toBeGreaterThan(1);
  });

  it('validarEconomia aceita o padrão e sobrescritas parciais; recusa lixo', () => {
    expect(validarEconomia({}).ok).toBe(true);
    const ok = validarEconomia({ itens: [{ id: 'x1', tipo: 'tema', nome: 'X', preco: 10 }], evento: { nome: 'Dobro', multiplicador: 2, ate: NOW + 1000 } });
    expect(ok.ok && ok.economia.itens[0]).toMatchObject({ id: 'x1', ativo: true });
    expect(ok.ok && ok.economia.pacotes).toEqual(PADRAO.pacotes); // seção ausente = padrão
    for (const ruim of [
      null, [], { itens: 'x' }, { itens: [{ id: 'A B', tipo: 'tema', nome: 'X', preco: 1 }] }, { itens: [{ id: 'a', tipo: 'inexistente', nome: 'X', preco: 1 }] },
      { itens: [{ id: 'a', tipo: 'tema', nome: 'X', preco: -1 }] }, { itens: [{ id: 'a', tipo: 'tema', nome: 'X', preco: 1.5 }] },
      { itens: [{ id: 'a', tipo: 'tema', nome: 'X', preco: 1 }, { id: 'a', tipo: 'tema', nome: 'Y', preco: 1 }] },
      { missoesDiarias: [{ id: 'm', texto: 't', meta: 0, evento: 'licao', moedas: 1, xp: 1 }] }, { missoesDiarias: [{ id: 'm', texto: 't', meta: 1, evento: 'voar', moedas: 1, xp: 1 }] },
      { pacotes: [{ productId: 'p', moedas: 0 }] }, { evento: { nome: 'x', multiplicador: 99, ate: 1 } }, { limites: { licao: { porChamada: 5, porDia: 2 } } }, { naoExiste: 1 },
    ]) expect(validarEconomia(ruim).ok, JSON.stringify(ruim)).toBe(false);
  });

  it('KV de economia inválido, ilegível ou ausente cai no padrão; válido sobrescreve', async () => {
    const env = mkEnv();
    const kv = env.KV as MemKV;
    expect(await carregarEconomia(env)).toEqual(PADRAO);
    kv.m.set(CHAVE_ECONOMIA, '{isso nao é json');
    expect(await carregarEconomia(env)).toEqual(PADRAO);
    kv.m.set(CHAVE_ECONOMIA, JSON.stringify({ itens: [{ id: 'a', tipo: 'tema', nome: 'X', preco: -9 }] }));
    expect(await carregarEconomia(env)).toEqual(PADRAO);
    kv.m.set(CHAVE_ECONOMIA, JSON.stringify({ itens: [{ id: 'novo', tipo: 'moldura', nome: 'Nova', preco: 5, ativo: true }] }));
    const e = await carregarEconomia(env);
    expect(e.itens.map((i) => i.id)).toEqual(['novo']);
    expect(e.missoesDiarias).toEqual(PADRAO.missoesDiarias);
  });

  it('evento "moedas em dobro" só vale dentro da validade', () => {
    const e = { ...PADRAO, evento: { nome: 'Dobro', multiplicador: 2, de: NOW - 10, ate: NOW + 10 } };
    expect(multiplicadorMoedas(e, NOW)).toBe(2);
    expect(eventoAtivo(e, NOW)?.nome).toBe('Dobro');
    expect(multiplicadorMoedas(e, NOW + 10)).toBe(1);
    expect(multiplicadorMoedas(e, NOW - 11)).toBe(1);
    expect(multiplicadorMoedas(PADRAO, NOW)).toBe(1);
  });

  it('débito nunca deixa o saldo negativo e o histórico guarda só as últimas 50', () => {
    const c: EcoCampos = {};
    expect(debitar(c, 1, 'x', NOW)).toMatchObject({ ok: false, codigo: 'saldo_insuficiente' });
    creditar(c, 100, 'a', NOW);
    expect(debitar(c, 101, 'x', NOW)).toMatchObject({ ok: false });
    expect(c.moedas).toBe(100);
    expect(ajustar(c, -100, 'x', NOW)).toMatchObject({ ok: true, saldo: 0 });
    expect(ajustar(c, -1, 'x', NOW)).toMatchObject({ ok: false });
    expect(c.moedas).toBe(0);
    for (const n of [0, -3, 1.5, NaN, 1e12]) expect(creditar(c, n, 'x', NOW).ok).toBe(false);
    for (let i = 0; i < 80; i++) creditar(c, 1, `m${i}`, NOW + i);
    expect(c.historicoMoedas).toHaveLength(50);
    expect(c.historicoMoedas![0]).toMatchObject({ motivo: 'm79', delta: 1, saldo: 80 });
  });

  it('compra de item: debita e entrega junto; repetida não cobra de novo; sem saldo não entrega', () => {
    const c: EcoCampos = { moedas: 500 };
    expect(comprarItem(c, 'tab-a', 300, NOW)).toMatchObject({ ok: true, saldo: 200, jaTinha: false });
    expect(c.inventario).toEqual(['tab-a']);
    expect(comprarItem(c, 'tab-a', 300, NOW)).toMatchObject({ ok: true, saldo: 200, jaTinha: true });
    expect(c.moedas).toBe(200);
    expect(comprarItem(c, 'tab-b', 300, NOW)).toMatchObject({ ok: false, codigo: 'saldo_insuficiente' });
    expect(c.inventario).toEqual(['tab-a']);
    expect(c.moedas).toBe(200);
  });

  it('missão: progresso limitado por chamada e por dia; resgatar duas vezes falha', () => {
    const c: EcoCampos = {};
    const d = { diarias: [PADRAO.missoesDiarias[1]], semanais: [] }; // acerte 5 exercícios
    const lim = { porChamada: 3, porDia: 7 };
    expect(aplicarProgresso(c, 'exercicio', 4, d, lim, DIA, SEM)).toMatchObject({ ok: false, codigo: 'n_invalido' });
    expect(aplicarProgresso(c, 'exercicio', 0, d, lim, DIA, SEM).ok).toBe(false);
    expect(resgatarMissao(c, 'd-exercicio-5', d, 1, DIA, SEM, NOW)).toMatchObject({ ok: false, codigo: 'missao_incompleta' });
    expect(aplicarProgresso(c, 'exercicio', 3, d, lim, DIA, SEM)).toMatchObject({ aplicado: 3 });
    expect(aplicarProgresso(c, 'exercicio', 3, d, lim, DIA, SEM)).toMatchObject({ aplicado: 3 });
    expect(c.missoes!.diarias[0].progresso).toBe(5); // trava na meta
    expect(aplicarProgresso(c, 'exercicio', 3, d, lim, DIA, SEM)).toMatchObject({ aplicado: 1, limiteDia: false }); // 7 no dia
    expect(aplicarProgresso(c, 'exercicio', 3, d, lim, DIA, SEM)).toMatchObject({ aplicado: 0, limiteDia: true });
    const r = resgatarMissao(c, 'd-exercicio-5', d, 2, DIA, SEM, NOW);
    expect(r).toMatchObject({ ok: true, moedas: 50, xp: 40, saldo: 50 }); // moedas em dobro
    expect(resgatarMissao(c, 'd-exercicio-5', d, 1, DIA, SEM, NOW)).toMatchObject({ ok: false, codigo: 'ja_resgatada' });
    expect(c.moedas).toBe(50);
    expect(c.xp).toBe(40);
    expect(resgatarMissao(c, 'nao-existe', d, 1, DIA, SEM, NOW)).toMatchObject({ ok: false, codigo: 'missao_inexistente' });
    // virou o dia: missão nova, contador do dia zerado, e a resgatada de ontem não vale hoje
    const amanha = diaBR(NOW + 86_400_000);
    expect(aplicarProgresso(c, 'exercicio', 3, d, lim, amanha, SEM)).toMatchObject({ aplicado: 3 });
    expect(c.missoes!.diarias[0]).toMatchObject({ progresso: 3, resgatada: false });
  });

  it('purchaseToken repetido não credita de novo (mesma conta)', () => {
    const c: EcoCampos = {};
    const h = 'a'.repeat(32);
    expect(creditarCompra(c, h, 500, 'moedas_500', NOW)).toMatchObject({ ok: true, creditado: true, saldo: 500 });
    expect(creditarCompra(c, h, 500, 'moedas_500', NOW)).toMatchObject({ ok: true, creditado: false, saldo: 500 });
    expect(c.moedas).toBe(500);
  });

  it('permissões: mescla com validação; premiumAte no futuro = premium; ilimitado', () => {
    expect(mesclarPermissoes(undefined, { ilimitado: true, beta: true })).toEqual({ ilimitado: true, beta: true });
    expect(mesclarPermissoes({ ilimitado: true }, { ilimitado: false })).toEqual({});
    expect(mesclarPermissoes({}, { premiumAte: 'amanha' })).toBeNull();
    expect(mesclarPermissoes({}, { 'x y': true })).toBeNull();
    expect(mesclarPermissoes({}, { beta: 'sim' })).toBeNull();
    expect(mesclarPermissoes({ premiumAte: 5 }, { premiumAte: null })).toEqual({});
    expect(permissoesEfetivas({ premiumAte: NOW + 1 }, NOW)).toMatchObject({ premium: true, ilimitado: false });
    expect(permissoesEfetivas({ premiumAte: NOW }, NOW).premium).toBe(false);
    expect(permissoesEfetivas({ ilimitado: true, beta: true }, NOW)).toMatchObject({ ilimitado: true, premium: false, flags: ['beta'] });
  });
});

// ------------------------------------------------------------------ pelo HTTP

const good = { fala: 'Vamos pensar no centro do tabuleiro.', pergunta: 'Que peão controla o centro?', setas: [{ de: 'e2', para: 'e4' }], lancesCitados: ['e2e4'] };
const coachBody = { contexto: 'treino', itemId: 'puz-1', fen: START, lanceAluno: 'e2e4' };

async function setup(googleCompra: (url: string) => Response = () => jsonRes({ purchaseState: 0, consumptionState: 0, orderId: 'GPA.1' })) {
  const sa = await saJson();
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000', GOOGLE_SERVICE_ACCOUNT_JSON: sa.json });
  const compras: string[] = [];
  const consumos: string[] = [];
  const ctl = { consume: (): Response => jsonRes({}) };
  const { deps, calls } = mkDeps((url, init) => {
    if (url === 'https://oauth2.googleapis.com/token') return jsonRes({ access_token: 'ya29.fake', expires_in: 3600 });
    if (url.includes('/purchases/products/') && init?.method === 'POST') { consumos.push(url); return ctl.consume(); }
    if (url.includes('/purchases/products/')) { compras.push(url); return googleCompra(url); }
    if (url.startsWith('https://api.anthropic.com')) return modelReply(good);
    return jsonRes({}, 500);
  }, () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.7.0.${++n % 250}` };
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
  const eco = (id: string, rota: string, body: unknown) => m.contas.get(id).fetch(`https://conta/eco/${rota}`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json()) as Promise<any>;
  return { ...m, req, deps, calls, compras, consumos, ctl, conta, eco };
}

describe('baús de skins: rotas', () => {
  it('sem login 401; baú diário dá um Baú de Madeira; abrir entrega item; sem estoque 409; comprar só com moedas ganhas', async () => {
    const s = await setup();
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'madeira' })).status).toBe(401);
    const a = await s.conta('Bia_B');
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token)).j.codigo).toBe('sem_bau');
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'ouro' }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/bau', undefined, a.token)).status).toBe(200);
    const c = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c.baus).toMatchObject({ madeira: 1, real: 0, gratisHoje: 1 });
    const r = await s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token);
    expect(r.status).toBe(200);
    expect(r.j.baus.madeira).toBe(0);
    expect(r.j.inventario).toContain(r.j.item);
    expect((await s.req('POST', '/online/baus/comprar', { bau: 'real' }, a.token)).status).toBe(402);
    await s.eco(a.id, 'creditar', { n: 500, motivo: 'teste' });
    const k = await s.req('POST', '/online/baus/comprar', { bau: 'real' }, a.token);
    expect(k.status).toBe(200);
    expect(k.j.baus.real).toBe(1);
  });
});

describe('economia: rotas do jogador', () => {
  it('exigem login; carteira de conta nova vem zerada com missões de hoje', async () => {
    const s = await setup();
    for (const [m, p] of [['GET', '/online/carteira'], ['GET', '/online/loja'], ['POST', '/online/loja/comprar'], ['POST', '/online/missoes/progresso'], ['POST', '/online/moedas/compra']] as const) {
      expect((await s.req(m, p, m === 'POST' ? {} : undefined)).status).toBe(401);
    }
    const a = await s.conta('Ana_A');
    const c = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c).toMatchObject({ moedas: 0, inventario: [], xp: 0, nivel: { nivel: 1 }, permissoes: { ilimitado: false, premium: false }, evento: null });
    expect(c.missoes.diarias).toHaveLength(3);
    expect(c.missoes.semanais).toHaveLength(3);
    expect(c.missoes.diarias[0]).toMatchObject({ progresso: 0, resgatada: false, pronta: false });
    const loja = (await s.req('GET', '/online/loja', undefined, a.token)).j;
    expect(loja.itens.length).toBe(PADRAO.itens.length);
    expect(loja.pacotes[0]).toEqual({ productId: 'moedas_500', nome: '500 Fragmentos', moedas: 500 });
    expect((await s.req('GET', '/online/me', undefined, a.token)).j).toMatchObject({ moedas: 0, xp: 0 });
  });

  it('comprar: sem saldo recusa; compra debita; repetida não cobra de novo; item fora da loja não existe', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    expect((await s.req('POST', '/online/loja/comprar', { itemId: 'tab-oceano' }, a.token))).toMatchObject({ status: 402, j: { codigo: 'saldo_insuficiente' } });
    await s.eco(a.id, 'creditar', { n: 1000, motivo: 'teste' });
    const r1 = await s.req('POST', '/online/loja/comprar', { itemId: 'tab-oceano' }, a.token);
    expect(r1).toMatchObject({ status: 200, j: { saldo: 600, jaTinha: false, inventario: ['tab-oceano'] } });
    const r2 = await s.req('POST', '/online/loja/comprar', { itemId: 'tab-oceano' }, a.token);
    expect(r2).toMatchObject({ status: 200, j: { saldo: 600, jaTinha: true } });
    expect((await s.req('POST', '/online/loja/comprar', { itemId: 'nao-existe' }, a.token)).status).toBe(404);
    expect((await s.req('POST', '/online/loja/comprar', { itemId: 'Inválido!' }, a.token)).status).toBe(400);
    // 10 compras do mesmo item ao mesmo tempo: cobra uma vez só
    const b = await s.conta('Beto_B');
    await s.eco(b.id, 'creditar', { n: 1000, motivo: 'teste' });
    const rs = await Promise.all(Array.from({ length: 10 }, () => s.req('POST', '/online/loja/comprar', { itemId: 'tab-marmore' }, b.token)));
    expect(rs.every((r) => r.status === 200)).toBe(true);
    expect((await s.req('GET', '/online/carteira', undefined, b.token)).j.moedas).toBe(500);
    // histórico mostra o débito
    expect((await s.req('GET', '/online/carteira', undefined, b.token)).j.historicoMoedas[0]).toMatchObject({ delta: -500, motivo: 'loja:tab-marmore', saldo: 500 });
  });

  it('item tirado da loja pelo ADM (KV) não se compra mais, e o preço do KV vale', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    await s.eco(a.id, 'creditar', { n: 100, motivo: 'teste' });
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ itens: [{ id: 'barato', tipo: 'tema', nome: 'Barato', preco: 40 }, { id: 'oculto', tipo: 'tema', nome: 'Oculto', preco: 1, ativo: false }] }));
    expect((await s.req('POST', '/online/loja/comprar', { itemId: 'oculto' }, a.token)).status).toBe(404);
    expect((await s.req('POST', '/online/loja/comprar', { itemId: 'barato' }, a.token)).j.saldo).toBe(60);
    expect((await s.req('GET', '/online/loja', undefined, a.token)).j.itens.map((i: any) => i.id)).toEqual(['barato']);
  });

  const MISSOES = {
    missoesDiarias: [
      { id: 'd-ex', texto: 'Exercícios', meta: 3, evento: 'exercicio', moedas: 100, xp: 60 },
      { id: 'd-pz', texto: 'Puzzles', meta: 2, evento: 'puzzle', moedas: 100, xp: 60 },
      { id: 'd-pa', texto: 'Partidas', meta: 2, evento: 'partida', moedas: 40, xp: 30 },
      { id: 'd-vi', texto: 'Vitória', meta: 1, evento: 'vitoria', moedas: 40, xp: 30 },
    ],
    qtdDiarias: 4, qtdSemanais: 0,
  };
  const usarMissoes = (s: Awaited<ReturnType<typeof setup>>, extra: object = {}) => (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ ...MISSOES, ...extra }));
  /** O app só pode informar um evento a cada alguns segundos: os testes avançam o relógio. */
  const prog = async (s: Awaited<ReturnType<typeof setup>>, token: string, tipo: string, n = 1) => { s.t.now += 30_000; return s.req('POST', '/online/missoes/progresso', { tipo, n }, token); };
  const resultado = (s: Awaited<ReturnType<typeof setup>>, id: string, jogoId: string, score: number, abortada = false) =>
    s.contas.get(id).fetch('https://conta/resultado', { method: 'POST', body: JSON.stringify({ jogoId, abortada, valendo: false, score, cor: 'b', oponente: 'Rival', opRating: 1500, opRd: 350, resultado: score === 1 ? '1-0' : '0-1', motivo: 'mate', ritmo: '5+0' }) });

  it('missões: o servidor limita o progresso; resgatar duas vezes falha; XP e nível sobem; evento dobra as moedas', async () => {
    const s = await setup();
    usarMissoes(s);
    const a = await s.conta('Ana_A');
    const ex = (await s.req('GET', '/online/carteira', undefined, a.token)).j.missoes.diarias.find((x: any) => x.id === 'd-ex');
    expect((await prog(s, a.token, 'voar')).status).toBe(400);
    expect((await prog(s, a.token, 'exercicio', 1000)).status).toBe(400); // acima do limite por chamada
    expect((await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-ex' }, a.token))).toMatchObject({ status: 409, j: { codigo: 'missao_incompleta' } });
    for (let falta = ex.meta; falta > 0; falta -= 1) expect((await prog(s, a.token, 'exercicio', 1)).status).toBe(200);
    const antes = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(antes.missoes.diarias.find((x: any) => x.id === 'd-ex')).toMatchObject({ progresso: 3, pronta: true });
    usarMissoes(s, { evento: { nome: 'Dobro', multiplicador: 2, ate: s.t.now + 3600_000 } });
    const r = await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-ex' }, a.token);
    expect(r.status).toBe(200);
    expect(r.j).toMatchObject({ ganhou: { moedas: 200, xp: 60 }, saldo: 200, multiplicador: 2, limitadoPeloTeto: false });
    expect(r.j.nivel.nivel).toBeGreaterThanOrEqual(1);
    expect((await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-ex' }, a.token))).toMatchObject({ status: 409, j: { codigo: 'ja_resgatada' } });
    // resgates simultâneos da mesma missão: só um passa
    const b = await s.conta('Beto_B');
    await prog(s, b.token, 'puzzle', 2);
    const rs = await Promise.all(Array.from({ length: 8 }, () => s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-pz' }, b.token)));
    expect(rs.filter((x) => x.status === 200)).toHaveLength(1);
  });

  it('o app não declara partida/vitória (só o servidor conta); o fim de partida online conta uma vez e ignora abortada', async () => {
    const s = await setup();
    usarMissoes(s);
    const a = await s.conta('Ana_A');
    expect(await prog(s, a.token, 'partida')).toMatchObject({ status: 400, j: { codigo: 'tipo_somente_servidor' } });
    expect(await prog(s, a.token, 'vitoria')).toMatchObject({ status: 400, j: { codigo: 'tipo_somente_servidor' } });
    const ver = async () => Object.fromEntries((await s.req('GET', '/online/carteira', undefined, a.token)).j.missoes.diarias.map((m: any) => [m.id, m.progresso]));
    expect(await ver()).toMatchObject({ 'd-pa': 0, 'd-vi': 0 });
    await resultado(s, a.id, 'jogo-1', 1);
    await resultado(s, a.id, 'jogo-1', 1); // reenvio do mesmo jogo: não conta de novo
    await resultado(s, a.id, 'jogo-2', 0, true); // abortada: não conta
    expect(await ver()).toMatchObject({ 'd-pa': 1, 'd-vi': 1 });
    await resultado(s, a.id, 'jogo-3', 0); // derrota: conta partida, não vitória
    expect(await ver()).toMatchObject({ 'd-pa': 2, 'd-vi': 1 });
    expect((await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-vi' }, a.token)).status).toBe(200);
  });

  it('intervalo mínimo entre eventos do mesmo tipo e teto diário por tipo', async () => {
    const s = await setup();
    usarMissoes(s);
    const a = await s.conta('Ana_A');
    s.t.now += 60_000;
    const p = () => s.req('POST', '/online/missoes/progresso', { tipo: 'puzzle', n: 1 }, a.token);
    expect((await p()).status).toBe(200);
    expect(await p()).toMatchObject({ status: 429, j: { codigo: 'muito_rapido' } }); // 10 s no catálogo
    s.t.now += 9_000;
    expect((await p()).status).toBe(429);
    s.t.now += 1_000;
    expect((await p()).status).toBe(200);
    // outro tipo não é afetado pelo intervalo do puzzle
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'exercicio', n: 1 }, a.token)).status).toBe(200);
    // teto por dia: o app não sobe 1000 de uma vez
    let aplicado = 2;
    for (let i = 0; i < 70; i++) aplicado += (await prog(s, a.token, 'puzzle', 5)).j.aplicado ?? 0;
    expect(aplicado).toBe(PADRAO.limites.puzzle.porDia);
  });

  it('teto diário de moedas de missões: o resgate paga só o que falta, o XP vem inteiro; o ADM edita o teto', async () => {
    const s = await setup();
    usarMissoes(s, { tetoMoedasDia: 150 });
    const a = await s.conta('Ana_A');
    await prog(s, a.token, 'exercicio', 3);
    await prog(s, a.token, 'puzzle', 2);
    const r1 = await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-ex' }, a.token);
    expect(r1.j).toMatchObject({ ganhou: { moedas: 100, xp: 60 }, saldo: 100, limitadoPeloTeto: false });
    const r2 = await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-pz' }, a.token);
    expect(r2.j).toMatchObject({ ganhou: { moedas: 50, xp: 60 }, saldo: 150, limitadoPeloTeto: true });
    expect((await s.req('POST', '/online/missoes/resgatar', { missaoId: 'd-pz' }, a.token)).status).toBe(409);
    expect(validarEconomia({ tetoMoedasDia: -1 }).ok).toBe(false);
    expect(validarEconomia({ tetoMoedasDia: 900, limites: { licao: { porChamada: 1, porDia: 5, intervaloSeg: 99999 } } }).ok).toBe(false);
    expect(PADRAO.tetoMoedasDia).toBeGreaterThan(0);
  });

  it('escritas concorrentes não se perdem (/auth relê antes de gravar)', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    s.t.now += 60_000; // o /auth vai gravar `visto`
    const segredo = a.token.split('.')[1];
    await Promise.all([
      ...Array.from({ length: 15 }, () => s.contas.get(a.id).fetch('https://conta/auth', { method: 'POST', body: JSON.stringify({ segredo }) })),
      ...Array.from({ length: 15 }, () => s.eco(a.id, 'creditar', { n: 1, motivo: 'x' })),
    ]);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(15);
  });

  it('missões novas no dia seguinte', async () => {
    const s = await setup();
    usarMissoes(s);
    const a = await s.conta('Ana_A');
    await prog(s, a.token, 'exercicio');
    const hoje = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    s.t.now += 86_400_000;
    const amanha = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(amanha.missoes.dia).not.toBe(hoje.missoes.dia);
    expect(amanha.missoes.diarias.every((x: any) => x.progresso === 0 && !x.resgatada)).toBe(true);
  });
});

describe('economia: compra de moedas (Google Play)', () => {
  const TOKEN = 'purchase-token-moedas-0123456789.ABC';

  it('credita o pacote (valor do servidor) uma vez só por purchaseToken', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const r = await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token);
    expect(r).toMatchObject({ status: 200, j: { creditado: true, moedas: 500, saldo: 500 } });
    expect(s.compras[0]).toContain('/applications/com.exemplo.xadrez/purchases/products/moedas_500/tokens/');
    // repetir (reenvio do app): não credita de novo e nem consulta a Google
    const r2 = await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token);
    expect(r2).toMatchObject({ status: 200, j: { creditado: false, jaCreditado: true, saldo: 500 } });
    expect(s.compras).toHaveLength(1); // a Google não é consultada de novo
    // a compra foi confirmada (consumida) na Play, e o reenvio tenta de novo
    expect(s.consumos).toHaveLength(2);
    expect(s.consumos[0]).toContain('/purchases/products/moedas_500/tokens/');
    expect(s.consumos[0].endsWith(':consume')).toBe(true);
    // em paralelo: ainda uma vez só
    const outro = 'outro-token-de-compra-0123456789';
    const rs = await Promise.all(Array.from({ length: 6 }, () => s.req('POST', '/online/moedas/compra', { productId: 'moedas_1200', purchaseToken: outro }, a.token)));
    expect(rs.filter((x) => x.j.creditado === true)).toHaveLength(1);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(1700);
    // o token cru não fica guardado em lugar nenhum
    expect(JSON.stringify([...(s.env.KV as MemKV).m.values()])).not.toContain(TOKEN);
    expect(JSON.stringify(s.contas.estado(a.id).store.get('c'))).not.toContain(TOKEN);
  });

  it('falha no consume não desfaz o crédito: fica marcada e o reenvio tenta de novo', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    s.ctl.consume = () => jsonRes({}, 500);
    const r = await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token);
    expect(r).toMatchObject({ status: 200, j: { creditado: true, saldo: 500 } });
    const marcas = [...(s.env.KV as MemKV).m.keys()].filter((k) => k.startsWith('consume:falha:'));
    expect(marcas).toHaveLength(1);
    s.ctl.consume = () => jsonRes({});
    const r2 = await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token);
    expect(r2).toMatchObject({ status: 200, j: { creditado: false, jaCreditado: true, saldo: 500 } });
    expect(s.consumos.length).toBe(2);
    expect([...(s.env.KV as MemKV).m.keys()].filter((k) => k.startsWith('consume:falha:'))).toHaveLength(0);
  });

  it('estorno da Play tira as moedas uma vez só (saldo nunca fica negativo); Google fora do ar mantém o cursor', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token);
    const google = mkDeps((url) => (url.includes('voidedpurchases')
      ? jsonRes({ voidedPurchases: [{ purchaseToken: TOKEN }, { purchaseToken: 'token-de-compra-sem-dono-000' }] })
      : jsonRes({ access_token: 'x', expires_in: 3600 })), () => s.t.now);
    await s.env.KV.put('google:access_token', 'x');
    expect(await processarEstornos(s.env, google.deps)).toMatchObject({ vistos: 2, moedas: 1, semDono: 1 });
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(0);
    expect(await processarEstornos(s.env, google.deps)).toMatchObject({ moedas: 0 });
    const fora = mkDeps(() => jsonRes({}, 500), () => s.t.now + 1000);
    const antes = await s.env.KV.get('estorno:cursor');
    expect((await processarEstornos(s.env, fora.deps)).erro).toBe('google_500');
    expect(await s.env.KV.get('estorno:cursor')).toBe(antes);
  });

  it('compra de teste (purchaseType 0) é recusada, a menos que PLAY_ACEITA_TESTE=1', async () => {
    const s = await setup(() => jsonRes({ purchaseState: 0, purchaseType: 0 }));
    const a = await s.conta('Ana_A');
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).toMatchObject({ status: 400, j: { codigo: 'compra_de_teste' } });
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(0);
    s.env.PLAY_ACEITA_TESTE = '1';
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).j.creditado).toBe(true);
  });

  it('se o crédito na conta lançar exceção, o token é liberado e a compra pode ser repetida', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const orig = s.contas.get.bind(s.contas);
    let quebrar = true;
    s.contas.get = ((id: string) => {
      const o = orig(id);
      return { fetch: async (input: string | Request, init?: RequestInit) => {
        if (quebrar && String(typeof input === 'string' ? input : input.url).endsWith('/eco/compra-moedas')) throw new Error('DO fora do ar');
        return o.fetch(input, init);
      } };
    }) as typeof s.contas.get;
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).status).toBe(502);
    quebrar = false;
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).toMatchObject({ status: 200, j: { creditado: true, saldo: 500, moedasGanhas: 0 } });
  });

  it('o mesmo purchaseToken não credita em outra conta', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).j.creditado).toBe(true);
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, b.token)).toMatchObject({ status: 409, j: { codigo: 'compra_ja_usada' } });
    expect((await s.req('GET', '/online/carteira', undefined, b.token)).j.moedas).toBe(0);
  });

  it('menor de 13 anos e idade não informada não compram moedas (e a Google nem é consultada)', async () => {
    const s = await setup();
    const menor = await s.conta('Menor_1', false);
    const semIdade = await s.conta('Sem_Idade', null);
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, menor.token)).toMatchObject({ status: 403, j: { codigo: 'menor_de_13' } });
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, semIdade.token)).toMatchObject({ status: 403, j: { codigo: 'idade_nao_informada' } });
    expect(s.compras).toHaveLength(0);
    expect((await s.req('GET', '/online/carteira', undefined, menor.token)).j.moedas).toBe(0);
    // menor ainda ganha moedas jogando
    const m = (await s.req('GET', '/online/carteira', undefined, menor.token)).j.missoes.diarias[0];
    expect(m).toBeTruthy();
  });

  it('compra não concluída/inválida na Google, pacote desconhecido e corpo ruim não creditam', async () => {
    let resposta = () => jsonRes({ purchaseState: 2 });
    const s = await setup(() => resposta());
    const a = await s.conta('Ana_A');
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).toMatchObject({ status: 400, j: { codigo: 'compra_nao_concluida' } });
    resposta = () => jsonRes({}, 404);
    expect(await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).toMatchObject({ status: 400, j: { codigo: 'compra_invalida' } });
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_999999', purchaseToken: TOKEN }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: 'curto' }, a.token)).status).toBe(400);
    resposta = () => jsonRes({}, 503);
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).status).toBe(502);
    // as falhas não gastaram o token: depois que a Google responde certo, credita
    resposta = () => jsonRes({ purchaseState: 0 });
    expect((await s.req('POST', '/online/moedas/compra', { productId: 'moedas_500', purchaseToken: TOKEN }, a.token)).j.creditado).toBe(true);
  });
});

describe('permissões da conta no professor de IA', () => {
  async function sessao(s: Awaited<ReturnType<typeof setup>>, contaToken?: string) {
    const r = await handle(new Request('https://api.test/v1/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ installId: INSTALL, ...(contaToken ? { contaToken } : {}) }) }), s.env, s.deps);
    return (await r.json()) as any;
  }
  const perguntar = (s: Awaited<ReturnType<typeof setup>>, token: string) =>
    handle(new Request('https://api.test/v1/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'cf-connecting-ip': '8.8.8.8' }, body: JSON.stringify(coachBody) }), s.env, s.deps);

  it('sem permissão: grátis (cota 2); ilimitado passa da cota; revogar volta ao grátis na hora', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const livre = await sessao(s, a.token);
    expect(livre).toMatchObject({ plan: 'free', limiteDia: 2 });
    await s.eco(a.id, 'permissoes', { permissoes: { ilimitado: true } });
    const j = await sessao(s, a.token);
    expect(j).toMatchObject({ plan: 'premium', ilimitado: true, limiteDia: null });
    for (let i = 0; i < 12; i++) {
      const r = await perguntar(s, j.token);
      expect(r.status).toBe(200);
      expect(((await r.json()) as any).restantesHoje).toBeNull();
    }
    await s.eco(a.id, 'permissoes', { permissoes: { ilimitado: false } });
    expect((await perguntar(s, j.token)).status).toBe(200); // sem permissão, a sessão `c:` volta a ser grátis (cota 2/dia)
    expect((await perguntar(s, j.token)).status).toBe(200);
    expect((await perguntar(s, j.token)).status).toBe(429); // cota grátis (2/dia)
  });

  it('premiumAte no futuro = premium (cota 4); vencido = grátis', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    await s.eco(a.id, 'permissoes', { permissoes: { premiumAte: s.t.now + 3600_000 } });
    const j = await sessao(s, a.token);
    expect(j).toMatchObject({ plan: 'premium', limiteDia: 4 });
    expect(j.ilimitado).toBeUndefined();
    for (let i = 0; i < 4; i++) expect((await perguntar(s, j.token)).status).toBe(200);
    expect((await perguntar(s, j.token)).status).toBe(429);
    s.t.now += 2 * 3600_000; // venceu (o servidor lê o relógio das deps: mesmo relógio)
    const v = await sessao(s, a.token);
    expect(v.plan).toBe('free');
  });

  it('token de conta inválido não bloqueia o professor (segue grátis)', async () => {
    const s = await setup();
    const j = await sessao(s, 'aaaaaaaaaaaaaaaa.segredo-errado');
    expect(j).toMatchObject({ plan: 'free', limiteDia: 2 });
  });
});

describe('economia: baú diário grátis', () => {
  it('sorteio respeita a tabela de pesos (random injetável)', () => {
    const b = PADRAO.bau;
    expect(sortearBau(b, 0, 0)).toEqual({ moedas: 10, xp: 20, raridade: 'comum' });
    expect(sortearBau(b, 0.5999, 0.9999)).toEqual({ moedas: 20, xp: 20, raridade: 'comum' });
    expect(sortearBau(b, 0.6, 0)).toMatchObject({ moedas: 25, raridade: 'boa' });
    expect(sortearBau(b, 0.8999, 0.9999)).toMatchObject({ moedas: 40, raridade: 'boa' });
    expect(sortearBau(b, 0.9, 0.5)).toMatchObject({ moedas: 60, raridade: 'rara' });
    expect(sortearBau(b, 0.99, 0.5)).toMatchObject({ moedas: 100, raridade: 'lendaria' });
    // distribuição: varre r1 uniformemente
    const cont: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) { const g = sortearBau(b, (i + 0.5) / 1000, 0.5); cont[g.raridade] = (cont[g.raridade] ?? 0) + 1; }
    expect(cont).toEqual({ comum: 600, boa: 300, rara: 90, lendaria: 10 });
    for (let i = 0; i < 200; i++) { const g = sortearBau(b, Math.random(), Math.random()); expect(g.moedas).toBeGreaterThanOrEqual(10); expect(g.moedas).toBeLessThanOrEqual(100); }
  });

  it('tabela do baú é validada; inválida cai no padrão', () => {
    expect(validarEconomia({ bau: { xp: 5, faixas: [{ peso: 1, min: 3, max: 4, raridade: 'rara' }] } }).ok).toBe(true);
    for (const ruim of [{ bau: null }, { bau: { xp: 5, faixas: [] } }, { bau: { xp: 5, faixas: [{ peso: 0, min: 1, max: 2, raridade: 'comum' }] } },
      { bau: { xp: 5, faixas: [{ peso: 1, min: 5, max: 2, raridade: 'comum' }] } }, { bau: { xp: 5, faixas: [{ peso: 1, min: 1, max: 2, raridade: 'mitica' }] } }, { bau: { xp: -1, faixas: PADRAO.bau.faixas } }]) {
      expect(validarEconomia(ruim).ok, JSON.stringify(ruim)).toBe(false);
    }
  });

  it('proximoDiaBR é a meia-noite de Brasília seguinte', () => {
    expect(proximoDiaBR(NOW)).toBe('2026-12-06T03:00:00.000Z');
    expect(proximoDiaBR(Date.UTC(2026, 11, 6, 2, 59))).toBe('2026-12-06T03:00:00.000Z');
  });

  it('exige conta; abre uma vez, segunda vez 409; vira o dia e abre de novo; histórico e carteira', async () => {
    const s = await setup();
    expect((await s.req('POST', '/online/bau', {})).status).toBe(401);
    const seq = [0.7, 0.5]; // faixa "boa", meio da faixa (25..40 -> 33)
    let i = 0;
    s.deps.random = () => seq[i++ % seq.length];
    const a = await s.conta('Ana_A');
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.bau).toEqual({ abertoHoje: false, proximoEm: proximoDiaBR(s.t.now) });
    const r = await s.req('POST', '/online/bau', undefined, a.token);
    expect(r.status).toBe(200);
    expect(r.j).toMatchObject({ ok: true, ganhou: { moedas: 33, xp: 20, raridade: 'boa' }, saldo: 33, xp: 20, nivel: { nivel: 1 }, proximoEm: proximoDiaBR(s.t.now) });
    const c = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c.bau.abertoHoje).toBe(true);
    expect(c.moedas).toBe(33);
    expect(c.historicoMoedas[0]).toMatchObject({ delta: 33, motivo: 'Baú diário' });
    const r2 = await s.req('POST', '/online/bau', undefined, a.token);
    expect(r2).toMatchObject({ status: 409, j: { codigo: 'ja_aberto', proximoEm: proximoDiaBR(s.t.now) } });
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(33);
    s.t.now += 86_400_000;
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.bau.abertoHoje).toBe(false);
    const r3 = await s.req('POST', '/online/bau', undefined, a.token);
    expect(r3.status).toBe(200);
    expect(r3.j.saldo).toBe(66);
  });

  it('não conta no teto de missões e ignora o evento "dobro"', async () => {
    const s = await setup();
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ tetoMoedasDia: 0, evento: { nome: 'Dobro', multiplicador: 2, ate: s.t.now + 3600_000 } }));
    s.deps.random = () => 0; // 10 moedas
    const a = await s.conta('Ana_A');
    const r = await s.req('POST', '/online/bau', undefined, a.token);
    expect(r.j).toMatchObject({ ok: true, ganhou: { moedas: 10, xp: 20, raridade: 'comum' }, saldo: 10 });
  });

  it('concorrência: duas aberturas em paralelo creditam só uma vez', async () => {
    const s = await setup();
    s.deps.random = () => 0;
    const a = await s.conta('Ana_A');
    const rs = await Promise.all(Array.from({ length: 6 }, () => s.req('POST', '/online/bau', undefined, a.token)));
    expect(rs.filter((x) => x.status === 200)).toHaveLength(1);
    expect(rs.filter((x) => x.status === 409)).toHaveLength(5);
    const c = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c.moedas).toBe(10);
    expect(c.xp).toBe(20);
    expect(c.historicoMoedas.filter((h: any) => h.motivo === 'Baú diário')).toHaveLength(1);
  });
});
