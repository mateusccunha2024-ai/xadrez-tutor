import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assinarJwt, corpoMensagem, deveEnviar, enviarFcm, lerConfig, limparCacheToken, tokenAcesso, type ServiceAccount } from '../src/push';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

async function chaveRsa() {
  const kp = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = new Uint8Array((await crypto.subtle.exportKey('pkcs8', kp.privateKey)) as ArrayBuffer);
  let b = '';
  for (const x of der) b += String.fromCharCode(x);
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(b).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
  return { pem, pub: kp.publicKey };
}
const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));

describe('JWT RS256', () => {
  it('assina com a chave da conta de serviço e a assinatura confere', async () => {
    const { pem, pub } = await chaveRsa();
    const jwt = await assinarJwt({ client_email: 'sa@p.iam.gserviceaccount.com', private_key: pem }, 1000);
    const [h, c, s] = jwt.split('.');
    expect(dec(h)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(dec(c)).toMatchObject({ iss: 'sa@p.iam.gserviceaccount.com', iat: 1000, exp: 4600, aud: 'https://oauth2.googleapis.com/token' });
    expect(dec(c).scope).toContain('firebase.messaging');
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const sig = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pub, sig, new TextEncoder().encode(`${h}.${c}`))).toBe(true);
  });
});

describe('escolha de quem recebe', () => {
  const base = { tokens: ['t'], bloqueou: false, maior13: true as boolean | null };
  it('sem token, bloqueado: não', () => {
    expect(deveEnviar('msg', { ...base, tokens: [] })).toBe(false);
    expect(deveEnviar('msg', { ...base, bloqueou: true })).toBe(false);
    expect(deveEnviar('msg', base)).toBe(true);
  });
  it('menor de 13 só recebe tipos permitidos; idade desconhecida recebe tudo', () => {
    expect(deveEnviar('msg', { ...base, maior13: false })).toBe(false);
    expect(deveEnviar('pedido', { ...base, maior13: false })).toBe(false);
    for (const t of ['frase', 'desafio', 'amizade'] as const) expect(deveEnviar(t, { ...base, maior13: false })).toBe(true);
    for (const t of ['msg', 'pedido', 'frase', 'desafio', 'amizade', 'vez'] as const) expect(deveEnviar(t, { ...base, maior13: null })).toBe(true);
  });
  it('respeita as categorias desligadas em Perfil → Notificações (o teste sempre passa)', () => {
    const a = { ...base, maior13: true, off: ['msg', 'amizade'] };
    expect(deveEnviar('msg', a)).toBe(false);
    expect(deveEnviar('frase', a)).toBe(false);
    expect(deveEnviar('pedido', a)).toBe(false);
    expect(deveEnviar('desafio', a)).toBe(true);
    expect(deveEnviar('teste', a)).toBe(true);
  });
});

describe('texto da notificação', () => {
  it('mídia vira rótulo, texto é truncado em 80', () => {
    expect(corpoMensagem({ tipo: 'imagem', apelido: 'Ana' }).corpo).toBe('Ana: 📷 Foto');
    expect(corpoMensagem({ tipo: 'audio', apelido: 'Ana' }).corpo).toBe('Ana: 🎤 Áudio');
    const c = corpoMensagem({ tipo: 'texto', apelido: 'Ana', texto: 'a'.repeat(200) }, 'Grupo');
    expect(c.titulo).toBe('Grupo');
    expect(c.corpo).toBe(`Ana: ${'a'.repeat(79)}…`);
  });
});

describe('envio FCM (fetch falso)', () => {
  let sa: ServiceAccount;
  beforeEach(async () => {
    limparCacheToken();
    sa = { client_email: 'sa@p.iam.gserviceaccount.com', private_key: (await chaveRsa()).pem, project_id: 'proj' };
  });
  const msg = { titulo: 'T', corpo: 'C', dados: { tipo: 'msg' } };
  function fake(statusFcm: (t: string) => number) {
    const chamadas: { url: string; body: any }[] = [];
    const f = (async (url: string, init: any) => {
      if (String(url).includes('oauth2')) { chamadas.push({ url, body: String(init.body) }); return new Response(JSON.stringify({ access_token: 'AT' }), { status: 200 }); }
      const b = JSON.parse(init.body);
      chamadas.push({ url, body: b });
      expect(init.headers.authorization).toBe('Bearer AT');
      return new Response('{}', { status: statusFcm(b.message.token) });
    }) as unknown as typeof fetch;
    return { f, chamadas };
  }
  it('envia a cada token, guarda o access token em cache e devolve inválidos (404)', async () => {
    const { f, chamadas } = fake((t) => (t === 'ruim' ? 404 : 200));
    const inv = await enviarFcm(sa, ['bom', 'ruim'], msg, f);
    expect(inv.invalidos).toEqual(['ruim']);
    expect(inv.enviados).toBe(1);
    expect(inv.falhas).toBe(0);
    expect(chamadas.filter((c) => c.url.includes('oauth2')).length).toBe(1);
    const envio = chamadas.find((c) => c.url.includes('/projects/proj/messages:send'))!;
    expect(envio.body.message.notification).toEqual({ title: 'T', body: 'C' });
    await enviarFcm(sa, ['bom'], msg, f);
    expect(chamadas.filter((c) => c.url.includes('oauth2')).length).toBe(1); // cache
    expect(await tokenAcesso(sa, f, Date.now() + 51 * 60_000)).toBe('AT');
    expect(chamadas.filter((c) => c.url.includes('oauth2')).length).toBe(2); // expirou
  });
  it('UNREGISTERED no corpo também invalida', async () => {
    const f = (async (url: string) => String(url).includes('oauth2') ? new Response(JSON.stringify({ access_token: 'AT' })) : new Response('{"error":{"status":"UNREGISTERED"}}', { status: 400 })) as unknown as typeof fetch;
    expect((await enviarFcm(sa, ['a'], msg, f)).invalidos).toEqual(['a']);
  });
  it('diferencia falha de autenticação do FCM de uma entrega aceita', async () => {
    const f = (async () => new Response('forbidden', { status: 403 })) as unknown as typeof fetch;
    expect(await enviarFcm(sa, ['a'], msg, f)).toMatchObject({ enviados: 0, falhas: 1, motivo: 'autenticacao' });
  });
  it('config ausente ou inválida = null', () => {
    expect(lerConfig({})).toBeNull();
    expect(lerConfig({ FCM_SERVICE_ACCOUNT: 'nao-json' })).toBeNull();
  });
});

describe('push de ponta a ponta', () => {
  let ff: ReturnType<typeof vi.fn>;
  afterEach(() => vi.unstubAllGlobals());
  async function setup(comFcm: boolean) {
    limparCacheToken();
    const sa = JSON.stringify({ client_email: 'sa@p.iam.gserviceaccount.com', private_key: (await chaveRsa()).pem, project_id: 'proj' });
    const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', ...(comFcm ? { FCM_SERVICE_ACCOUNT: sa } : {}) });
    const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
    ff = vi.fn(async (url: string, init: any) => {
      if (String(url).includes('oauth2')) return new Response(JSON.stringify({ access_token: 'AT' }));
      return new Response('{}', { status: JSON.parse(init.body).message.token.startsWith('morto') ? 404 : 200 });
    });
    vi.stubGlobal('fetch', ff);
    let n = 0;
    const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
      const headers: Record<string, string> = { 'cf-connecting-ip': `10.2.0.${++n % 250}` };
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (token) headers.authorization = `Bearer ${token}`;
      const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
      return { status: r.status, j: (await r.json().catch(() => null)) as any };
    };
    const conta = async (apelido: string, maior13 = true) => {
      const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string; apelido: string };
      await req('POST', '/online/social/idade', { maior13 }, c.token);
      return { ...c, api: (me: string, p: string, b?: unknown) => req(me, `/online/social${p}`, b, c.token) };
    };
    const envios = () => ff.mock.calls.filter((c) => String(c[0]).includes('messages:send')).map((c) => JSON.parse((c[1] as any).body).message);
    return { ...m, req, conta, envios };
  }

  it('guarda no máximo 3 tokens por conta e remove ao desligar', async () => {
    const s = await setup(true);
    const a = await s.conta('Alfa1');
    for (const t of ['a', 'b', 'c', 'd']) expect((await s.req('POST', '/online/push', { token: t.repeat(30), plataforma: 'android' }, a.token)).status).toBe(200);
    const alvo = await s.contas.obj(a.id).fetch(new Request('https://conta/push/alvo', { method: "POST", body: "{}" }));
    expect(((await alvo.json()) as any).tokens).toEqual(['d', 'c', 'b'].map((t) => t.repeat(30)));
    expect((await s.req('DELETE', '/online/push', { token: 'd'.repeat(30) }, a.token)).status).toBe(200);
    expect((await s.req('POST', '/online/push', { token: 'curto' }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/push', { token: 'x'.repeat(30) })).status).toBe(401);
  });

  it('o mesmo token de aparelho sai da conta anterior quando outra conta o registra', async () => {
    const s = await setup(true);
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta2');
    const alvo = async (id: string) => ((await (await s.contas.obj(id).fetch(new Request('https://conta/push/alvo', { method: 'POST', body: '{}' }))).json()) as any).tokens as string[];
    const tok = 'z'.repeat(30);
    expect((await s.req('POST', '/online/push', { token: tok }, a.token)).status).toBe(200);
    expect(await alvo(a.id)).toEqual([tok]);
    expect((await s.req('POST', '/online/push', { token: tok }, b.token)).status).toBe(200);
    expect(await alvo(a.id)).toEqual([]);
    expect(await alvo(b.id)).toEqual([tok]);
    // a conta B remove: o índice some e A pode registrar de novo
    expect((await s.req('DELETE', '/online/push', { token: tok }, b.token)).status).toBe(200);
    expect(await alvo(b.id)).toEqual([]);
    expect((await s.req('POST', '/online/push', { token: tok }, a.token)).status).toBe(200);
    expect(await alvo(a.id)).toEqual([tok]);
  });

  it('envia push mesmo com WebSocket conectado em segundo plano', async () => {
    const s = await setup(true);
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await a.api('POST', '/amigos/pedir', { codigo: b.apelido });
    await b.api('POST', '/amigos/aceitar', { id: a.id });
    await s.req('POST', '/online/push', { token: 'k'.repeat(30) }, b.token);
    const conv = (await a.api('POST', '/conversas/dm', { id: b.id })).j.conversa.id as string;
    s.t.now += 1000;
    ff.mockClear();
    await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'oi tudo bem' });
    const e = s.envios();
    expect(e.length).toBe(1);
    expect(e[0].notification.body).toBe('Alfa1: oi tudo bem');
    expect(e[0].data).toMatchObject({ tipo: 'msg', conversa: conv });
    // A conexão pode continuar viva com o app em segundo plano ou tela bloqueada: não suprimir o FCM.
    await s.chats.obj(conv).ligar(new FakeWs(), b.id);
    ff.mockClear();
    s.t.now += 1000;
    await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'e agora?' });
    expect(s.envios().length).toBe(1);
    expect(s.envios()[0].notification.body).toBe('Alfa1: e agora?');
  });

  it('pedido de amizade e amizade aceita; token inválido é removido', async () => {
    const s = await setup(true);
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.req('POST', '/online/push', { token: 'morto'.repeat(6) }, b.token);
    await s.req('POST', '/online/push', { token: 'a'.repeat(30) }, a.token);
    await a.api('POST', '/amigos/pedir', { codigo: b.apelido });
    expect(s.envios().map((m) => m.notification.body)).toEqual(['Alfa1 quer ser seu amigo']);
    const alvoB = async () => ((await (await s.contas.obj(b.id).fetch(new Request('https://conta/push/alvo', { method: "POST", body: "{}" }))).json()) as any).tokens;
    expect(await alvoB()).toEqual([]); // 404 removeu
    await b.api('POST', '/amigos/aceitar', { id: a.id });
    expect(s.envios().map((m) => m.notification.body)).toContain('Beta1 aceitou seu pedido de amizade');
  });

  it('endpoint de teste só confirma envio quando o FCM aceita a mensagem', async () => {
    const s = await setup(true);
    const b = await s.conta('BetaTeste');
    await s.req('POST', '/online/push', { token: 't'.repeat(30) }, b.token);
    const r = await s.req('POST', '/online/push/teste', {}, b.token);
    expect(r.status).toBe(200);
    expect(r.j).toMatchObject({ enviado: true, aparelhos: 1, entregues: 1, falhas: 0 });
    expect(s.envios()[0].notification.body).toContain('Notificação de teste');
  });

  it('sem FCM_SERVICE_ACCOUNT não envia nada nem dá erro', async () => {
    const s = await setup(false);
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.req('POST', '/online/push', { token: 'k'.repeat(30) }, b.token);
    const r = await a.api('POST', '/amigos/pedir', { codigo: b.apelido });
    expect(r.status).toBe(200);
    expect(ff.mock.calls.length).toBe(0);
  });
});
