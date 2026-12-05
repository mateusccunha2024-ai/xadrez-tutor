import { describe, expect, it } from 'vitest';
import { INSTALL, START, handle, jsonRes, mkDeps, mkEnv, modelReply, post, saJson } from './helpers';
import { MemKV } from './helpers';

const goodReply = { fala: 'Vamos pensar no centro.', pergunta: 'Que peão controla o centro?', setas: [{ de: 'e2', para: 'e4' }], lancesCitados: ['e2e4'] };
const coachBody = (over: object = {}) => ({ contexto: 'treino', itemId: 'puz-001', fen: START, lanceAluno: 'e2e4', ...over });

async function freeToken(env = mkEnv(), deps = mkDeps(() => jsonRes({}, 500)).deps) {
  const r = await handle(post('/v1/session', { installId: INSTALL }), env, deps);
  return { env, token: ((await r.json()) as any).token as string, res: r };
}

describe('/v1/coach', () => {
  it('exige token', async () => {
    const { deps } = mkDeps(() => modelReply(goodReply));
    const r = await handle(post('/v1/coach', coachBody()), mkEnv(), deps);
    expect(r.status).toBe(401);
  });

  it('chama a Anthropic com os headers certos e devolve JSON validado', async () => {
    const { env, token } = await freeToken();
    const { deps, calls } = mkDeps(() => modelReply({ ...goodReply, setas: [...goodReply.setas, { de: 'a2', para: 'a5' }] }));
    const r = await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${token}` }), env, deps);
    expect(r.status).toBe(200);
    const j = (await r.json()) as any;
    expect(j.setas).toEqual([{ de: 'e2', para: 'e4' }]);
    expect(j.restantesHoje).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    const h = calls[0].init!.headers as Record<string, string>;
    expect(h['x-api-key']).toBe('sk-ant-fake');
    expect(h['anthropic-version']).toBe('2023-06-01');
    const sent = JSON.parse(calls[0].init!.body as string);
    expect(sent.model).toBe('claude-haiku-5-5'); // grátis => modelo barato
    expect(sent.max_tokens).toBe(600);
  });

  it('resposta não-JSON do modelo vira fallback', async () => {
    const { env, token } = await freeToken();
    const { deps } = mkDeps(() => modelReply('texto solto: jogue Qh5!'));
    const j = (await (await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${token}` }), env, deps)).json()) as any;
    expect(j.fallback).toBe(true);
    expect(JSON.stringify(j)).not.toContain('Qh5');
  });

  it('erro da Anthropic => 502 com fallback e devolve a cota', async () => {
    const { env, token } = await freeToken();
    const { deps } = mkDeps(() => jsonRes({ error: 'x' }, 529));
    const r = await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${token}` }), env, deps);
    expect(r.status).toBe(502);
    expect(((await r.json()) as any).fallback).toBe(true);
    const s = await handle(post('/v1/session', { installId: INSTALL }), env, deps);
    expect(((await s.json()) as any).usadoHoje).toBe(0);
  });

  it('Fair Play: recusa chesscom-ao-vivo e contexto ausente, sem gastar cota nem chamar a IA', async () => {
    const { env, token } = await freeToken();
    const { deps, calls } = mkDeps(() => modelReply(goodReply));
    const h = { authorization: `Bearer ${token}` };
    expect((await handle(post('/v1/coach', coachBody({ contexto: 'chesscom-ao-vivo' }), h), env, deps)).status).toBe(403);
    expect((await handle(post('/v1/coach', coachBody({ contexto: undefined }), h), env, deps)).status).toBe(400);
    expect((await handle(post('/v1/coach', coachBody({ contexto: 'qualquer' }), h), env, deps)).status).toBe(400);
    expect(calls).toHaveLength(0);
    for (const c of ['partida-terminada', 'treino', 'licao', 'jogo-contra-bot']) {
      const extra = c === 'partida-terminada' ? { gameRef: { fonte: 'local', id: 'g1' }, fatos: [{ tipo: 'x', texto: 'e4 bom', lance: 'e2e4' }] } : {};
      expect((await handle(post('/v1/coach', coachBody({ contexto: c, ...extra }), h), env, mkDeps(() => modelReply(goodReply)).deps)).status).not.toBe(403);
    }
  });

  it('limite diário do plano grátis (2) e reinicia no dia seguinte', async () => {
    const { env, token } = await freeToken();
    let day = Date.UTC(2026, 11, 5, 12);
    const { deps } = mkDeps(() => modelReply(goodReply), () => day);
    const h = { authorization: `Bearer ${token}` };
    expect((await handle(post('/v1/coach', coachBody(), h), env, deps)).status).toBe(200);
    expect((await handle(post('/v1/coach', coachBody(), h), env, deps)).status).toBe(200);
    const r = await handle(post('/v1/coach', coachBody(), h), env, deps);
    expect(r.status).toBe(429);
    expect(((await r.json()) as any).erro).toBe('limite_diario');
    day += 24 * 3600 * 1000 - 1000; // ainda dentro da validade do token (12h)? não: renova
    const t2 = ((await (await handle(post('/v1/session', { installId: INSTALL }), env, deps)).json()) as any).token;
    expect((await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${t2}` }), env, deps)).status).toBe(200);
  });

  it('limite por IP/minuto', async () => {
    const env = mkEnv({ IP_PER_MINUTE: '3' });
    const { deps } = mkDeps(() => jsonRes({}));
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await handle(post('/v1/coach', coachBody(), { 'cf-connecting-ip': '1.2.3.4' }), env, deps)).status);
    expect(codes).toEqual([401, 401, 401, 429, 429]);
  });
});

describe('CORS', () => {
  const o = (origin: string, method = 'POST') => new Request('https://api.test/v1/session', { method, headers: { origin, 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify({ installId: INSTALL }) : undefined });
  const { deps } = mkDeps(() => jsonRes({}));

  it('libera origens do app e do Pages', async () => {
    for (const origin of ['capacitor://localhost', 'https://localhost', 'https://usuario.github.io']) {
      const r = await handle(o(origin), mkEnv(), deps);
      expect(r.headers.get('access-control-allow-origin')).toBe(origin);
    }
    const pre = await handle(o('capacitor://localhost', 'OPTIONS'), mkEnv(), deps);
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-methods')).toContain('POST');
  });

  it('bloqueia outras origens (inclusive no preflight)', async () => {
    const r = await handle(o('https://malvado.com'), mkEnv(), deps);
    expect(r.status).toBe(403);
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect((await handle(o('https://malvado.com', 'OPTIONS'), mkEnv(), deps)).status).toBe(403);
  });

  it('nunca aceita * mesmo se configurado', async () => {
    const r = await handle(o('https://x.com'), mkEnv({ ALLOWED_ORIGINS: '*' }), deps);
    expect(r.status).toBe(403);
  });
});

describe('compra (A9)', () => {
  const TOKEN = 'purchase-token-ABCDEFGHIJ.0123456789';
  async function setup(subResponse: () => Response) {
    const { json, publicKey } = await saJson();
    const env = mkEnv({ GOOGLE_SERVICE_ACCOUNT_JSON: json });
    const { deps, calls } = mkDeps((url) => {
      if (url === 'https://oauth2.googleapis.com/token') return jsonRes({ access_token: 'ya29.fake', expires_in: 3600 });
      if (url.includes('purchases/subscriptionsv2/tokens/')) return subResponse();
      if (url.startsWith('https://api.anthropic.com')) return modelReply(goodReply);
      return jsonRes({}, 500);
    });
    return { env, deps, calls, publicKey };
  }
  const active = (extra: object = {}) =>
    jsonRes({ subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', lineItems: [{ productId: 'premium_mensal', expiryTime: '2027-01-05T00:00:00Z' }], ...extra });

  it('compra de membro da família (token próprio, mesma assinatura) é aceita; linkedPurchaseToken invalida a compra antiga', async () => {
    const OLD = 'old-purchase-token-ABCDEFGHIJ.0123456789';
    let linked: string | undefined;
    const { env, deps } = await setup(() => active(linked ? { linkedPurchaseToken: linked } : {}));
    const old = (await (await handle(post('/v1/purchase/verify', { purchaseToken: OLD, productId: 'premium_mensal', installId: INSTALL }), env, deps)).json()) as any;
    expect(old).toMatchObject({ ativo: true, plan: 'premium' });
    linked = OLD;
    const novo = await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), env, deps);
    expect(((await novo.json()) as any).ativo).toBe(true);
    const recs = [...(env.KV as MemKV).m.entries()].filter(([k]) => k.startsWith('purchase:')).map(([, v]) => JSON.parse(v));
    expect(recs.filter((r) => r.active)).toHaveLength(1);
    expect(recs.find((r) => r.active).installs).toEqual([INSTALL]);
  });

  it('verifica na Google com JWT RS256 válido, grava no KV e emite token premium', async () => {
    const { env, deps, calls, publicKey } = await setup(() => active());
    const r = await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), env, deps);
    expect(r.status).toBe(200);
    const j = (await r.json()) as any;
    expect(j).toMatchObject({ ativo: true, plan: 'premium' });

    const oauth = calls.find((c) => c.url.includes('oauth2'))!;
    const assertion = new URLSearchParams(oauth.init!.body as string).get('assertion')!;
    const [h, c, s] = assertion.split('.');
    const { b64urlDecode } = await import('../src/util');
    const okSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, b64urlDecode(s), new TextEncoder().encode(`${h}.${c}`));
    expect(okSig).toBe(true);
    expect(JSON.parse(atob(c.replace(/-/g, '+').replace(/_/g, '/'))).scope).toContain('androidpublisher');

    const play = calls.find((c) => c.url.includes('subscriptionsv2'))!;
    expect(play.url).toContain('/applications/com.exemplo.xadrez/purchases/subscriptionsv2/tokens/');
    expect((play.init!.headers as Record<string, string>).authorization).toBe('Bearer ya29.fake');
    expect([...(env.KV as MemKV).m.keys()].some((k) => k.startsWith('purchase:'))).toBe(true);
    expect(JSON.stringify([...(env.KV as MemKV).m.values()])).not.toContain(TOKEN); // token cru não é guardado

    // token premium => limite premium (4)
    const t = j.token;
    for (let i = 0; i < 4; i++) expect((await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${t}` }), env, deps)).status).toBe(200);
    expect((await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${t}` }), env, deps)).status).toBe(429);
  });

  it('assinatura expirada/em espera/produto errado => não premium', async () => {
    for (const resp of [
      () => active({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED' }),
      () => active({ subscriptionState: 'SUBSCRIPTION_STATE_ON_HOLD' }),
      () => active({ lineItems: [{ productId: 'premium_mensal', expiryTime: '2026-01-01T00:00:00Z' }] }),
    ]) {
      const { env, deps } = await setup(resp);
      const j = (await (await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), env, deps)).json()) as any;
      expect(j.ativo).toBe(false);
      expect(j.plan).toBe('free');
    }
    const { env, deps } = await setup(() => active({ lineItems: [{ productId: 'outro', expiryTime: '2027-01-05T00:00:00Z' }] }));
    expect((await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), env, deps)).status).toBe(400);
  });

  it('productId fora da lista, token inválido no Google e Google fora do ar', async () => {
    const a = await setup(() => active());
    expect((await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'hack', installId: INSTALL }), a.env, a.deps)).status).toBe(400);
    const b = await setup(() => jsonRes({ error: { code: 410 } }, 410));
    expect((await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), b.env, b.deps)).status).toBe(400);
    const c = await setup(() => jsonRes({}, 503));
    expect((await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), c.env, c.deps)).status).toBe(502);
  });

  it('sem service account configurada falha fechado', async () => {
    const { deps } = mkDeps(() => active());
    const r = await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), mkEnv(), deps);
    expect(r.status).toBe(503);
  });

  it('mesma compra em mais de 3 aparelhos é recusada', async () => {
    const { env, deps } = await setup(() => active());
    const ids = ['aaaaaaaaaaaaaaaa1', 'aaaaaaaaaaaaaaaa2', 'aaaaaaaaaaaaaaaa3', 'aaaaaaaaaaaaaaaa4'];
    const codes: number[] = [];
    for (const installId of ids) codes.push((await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId }), env, deps)).status);
    expect(codes).toEqual([200, 200, 200, 403]);
  });

  it('/v1/session com compra: premium; premium expirado no KV cai para grátis', async () => {
    const { env, deps } = await setup(() => active());
    const s = (await (await handle(post('/v1/session', { installId: INSTALL, purchaseToken: TOKEN, productId: 'premium_mensal' }), env, deps)).json()) as any;
    expect(s).toMatchObject({ plan: 'premium', limiteDia: 4 });
    // simula expiração no KV
    const kv = env.KV as MemKV;
    const k = [...kv.m.keys()].find((x) => x.startsWith('purchase:'))!;
    kv.m.set(k, JSON.stringify({ ...JSON.parse(kv.m.get(k)!), active: false }));
    const r = (await (await handle(post('/v1/coach', coachBody(), { authorization: `Bearer ${s.token}` }), env, deps)).json()) as any;
    expect(r.plan).toBe('free');
  });

  it('RTDN: exige segredo e reconsulta compra conhecida', async () => {
    const { env, deps, calls } = await setup(() => active());
    const e2 = { ...env, RTDN_SECRET: 'rtdn-segredo' };
    await handle(post('/v1/purchase/verify', { purchaseToken: TOKEN, productId: 'premium_mensal', installId: INSTALL }), e2, deps);
    const msg = { message: { data: btoa(JSON.stringify({ subscriptionNotification: { purchaseToken: TOKEN, subscriptionId: 'premium_mensal' } })) } };
    expect((await handle(post('/v1/rtdn?secret=errado', msg), e2, deps)).status).toBe(404);
    const before = calls.filter((c) => c.url.includes('subscriptionsv2')).length;
    expect((await handle(post('/v1/rtdn?secret=rtdn-segredo', msg), e2, deps)).status).toBe(200);
    expect(calls.filter((c) => c.url.includes('subscriptionsv2')).length).toBe(before + 1);
    expect((await handle(post('/v1/rtdn?secret=x', msg), env, deps)).status).toBe(404); // sem RTDN_SECRET
  });
});

describe('sessão', () => {
  it('rejeita installId inválido e corpo gigante', async () => {
    const { deps } = mkDeps(() => jsonRes({}));
    expect((await handle(post('/v1/session', { installId: 'x' }), mkEnv(), deps)).status).toBe(400);
    expect((await handle(post('/v1/coach', { lixo: 'a'.repeat(40_000) }, { authorization: 'Bearer x' }), mkEnv(), deps)).status).toBe(401);
    const { token, env } = await freeToken();
    expect((await handle(post('/v1/coach', { lixo: 'a'.repeat(40_000) }, { authorization: `Bearer ${token}` }), env, deps)).status).toBe(413);
  });
});
