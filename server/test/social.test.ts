import { describe, expect, it, vi } from 'vitest';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline, tokenAdm } from './helpers';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(40).fill(7)]);
const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...new Array(40).fill(9)]);

function setup() {
  const m = mkEnvOnline({ ADMIN_SECRET: 'admin-secreto-123', ADMIN_GITHUB_LOGINS: 'dono-teste', ONLINE_IP_PER_MINUTE: '10000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const raw = async (metodo: string, path: string, body?: BodyInit | null, headers: Record<string, string> = {}) => {
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers: { 'cf-connecting-ip': `10.1.0.${++n % 250}`, ...headers }, body }), m.env, deps);
    return r;
  };
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await raw(metodo, path, body === undefined ? undefined : JSON.stringify(body), headers);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  // moderação agora é /admin/v2/moderacao/* com o JWT de ADM (o ADMIN_SECRET só serve ao backup)
  const admin = async (metodo: string, path: string, body?: unknown) => req(metodo, path.replace('/online/admin/', '/admin/v2/moderacao/'), body, await tokenAdm(m.env, m.t.now));
  const conta = async (apelido: string, maior13: boolean | null = true) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    const c = r.j as { id: string; token: string; apelido: string };
    if (maior13 !== null) expect((await req('POST', '/online/social/idade', { maior13 }, c.token)).status).toBe(200);
    const api = (metodo: string, path: string, body?: unknown) => req(metodo, `/online/social${path}`, body, c.token);
    return { ...c, api };
  };
  type C = Awaited<ReturnType<typeof conta>>;
  const amigos = async (a: C, b: C) => {
    expect((await a.api('POST', '/amigos/pedir', { codigo: b.apelido })).j.estado).toBe('enviado');
    expect((await b.api('POST', '/amigos/aceitar', { id: a.id })).j.estado).toBe('amigos');
  };
  const dm = async (a: C, b: C) => (await a.api('POST', '/conversas/dm', { id: b.id })).j.conversa.id as string;
  const ligar = async (c: C, conv: string) => {
    const ws = new FakeWs();
    await m.chats.obj(conv).ligar(ws, c.id);
    return { ws, enviar: (msg: object) => m.chats.obj(conv).webSocketMessage(ws, JSON.stringify(msg)) };
  };
  return { ...m, req, raw, admin, conta, amigos, dm, ligar };
}

describe('idade', () => {
  it('sem responder a idade, nada do social funciona (menos estado/idade)', async () => {
    const s = setup();
    const a = await s.conta('Alfa1', null);
    expect((await a.api('GET', '/estado')).j.maior13).toBeNull();
    const r = await a.api('POST', '/amigos/pedir', { codigo: 'Beta1' });
    expect(r.status).toBe(403);
    expect(r.j.codigo).toBe('idade_nao_informada');
  });
  it('"não" para "sim" fica travado para o jogador (nem com confirmar nem com adm no corpo)', async () => {
    const s = setup();
    const a = await s.conta('Alfa1', false);
    for (const corpo of [{ maior13: true }, { maior13: true, confirmar: true }, { maior13: true, adm: true }]) {
      const r = await a.api('POST', '/idade', corpo);
      expect(r.status).toBe(403);
      expect(r.j.codigo).toBe('idade_travada');
    }
    expect((await a.api('GET', '/estado')).j.maior13).toBe(false);
  });
  it('"sim" nunca volta a "não" pelo app', async () => {
    const s = setup();
    const a = await s.conta('Alfa1', true);
    expect((await a.api('POST', '/idade', { maior13: false })).j.maior13).toBe(true);
    expect((await a.api('GET', '/estado')).j.maior13).toBe(true);
  });
  it('o ADM muda a idade para os dois lados, com auditoria; sem token de ADM, 404', async () => {
    const s = setup();
    const a = await s.conta('Alfa1', false);
    const adm = await tokenAdm(s.env, s.t.now);
    expect((await s.req('POST', `/admin/v2/usuarios/${a.id}/idade`, { maior13: true }, a.token)).status).toBe(404);
    expect((await s.req('POST', `/admin/v2/usuarios/${a.id}/idade`, { maior13: 'sim' }, adm)).status).toBe(400);
    expect((await s.req('POST', `/admin/v2/usuarios/${a.id}/idade`, { maior13: true }, adm)).j.maior13).toBe(true);
    expect((await a.api('GET', '/estado')).j.maior13).toBe(true);
    expect((await s.req('POST', `/admin/v2/usuarios/${a.id}/idade`, { maior13: false }, adm)).j.maior13).toBe(false);
    expect((await a.api('GET', '/estado')).j.maior13).toBe(false);
    const aud = await s.req('GET', '/admin/v2/auditoria', undefined, adm);
    expect(JSON.stringify(aud.j)).toContain('idade:menor');
  });
});

describe('amizade e bloqueio', () => {
  it('pedido, aceitar, lista com presença, remover', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'beta.1' })).j.estado).toBe('enviado');
    expect((await a.api('GET', '/estado')).j.enviados).toHaveLength(1);
    expect((await b.api('GET', '/estado')).j.recebidos[0]).toMatchObject({ id: a.id, apelido: 'Alfa1' });
    expect((await b.api('POST', '/amigos/aceitar', { id: a.id })).j.estado).toBe('amigos');
    const ea = (await a.api('GET', '/estado')).j;
    expect(ea.amigos[0]).toMatchObject({ apelido: 'Beta1', online: true });
    expect(ea.enviados).toHaveLength(0);
    s.t.now += 5 * 60_000;
    expect((await a.api('GET', '/estado')).j.amigos[0].online).toBe(false);
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'Beta1' })).status).toBe(409);
    await a.api('POST', '/amigos/remover', { id: b.id });
    expect((await b.api('GET', '/estado')).j.amigos).toHaveLength(0);
    expect((await a.api('POST', '/amigos/aceitar', { id: b.id })).status).toBe(404);
  });
  it('pedidos cruzados viram amizade; recusar; código curto; próprio e inexistente', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    const c = await s.conta('Gama1');
    await a.api('POST', '/amigos/pedir', { codigo: 'Beta1' });
    expect((await b.api('POST', '/amigos/pedir', { codigo: 'Alfa1' })).j.estado).toBe('amigos');
    expect((await a.api('GET', '/estado')).j.amigos).toHaveLength(1);
    const cod = (await c.api('POST', '/codigo')).j.codigo as string;
    expect(cod).toMatch(/^#[A-Z2-9]{6}$/);
    expect((await a.api('POST', '/amigos/pedir', { codigo: cod })).j.estado).toBe('enviado');
    expect((await c.api('POST', '/amigos/recusar', { id: a.id })).status).toBe(200);
    expect((await c.api('GET', '/estado')).j.recebidos).toHaveLength(0);
    expect((await a.api('GET', '/estado')).j.enviados).toHaveLength(0);
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'Alfa1' })).j.codigo).toBe('proprio_usuario');
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'Ninguem' })).status).toBe(404);
  });
  it('bloquear: desfaz amizade, fecha o 1:1, e o bloqueado não consegue pedir (sem saber)', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    expect((await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'oi' })).status).toBe(201);
    expect((await a.api('POST', '/bloquear', { id: b.id })).status).toBe(200);
    expect((await b.api('GET', '/estado')).j.amigos).toHaveLength(0);
    const r = await b.api('POST', `/conversa/${conv}/mensagem`, { texto: 'oi?' });
    expect(r.status).toBe(403);
    expect(r.j.codigo).toBe('conversa_fechada');
    expect((await b.api('POST', '/conversas/dm', { id: a.id })).j.codigo).toBe('so_amigos');
    // o bloqueado "pede": parece ter dado certo, mas o bloqueador não recebe nada
    expect((await b.api('POST', '/amigos/pedir', { codigo: 'Alfa1' })).j.estado).toBe('enviado');
    expect((await a.api('GET', '/estado')).j.recebidos).toHaveLength(0);
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'Beta1' })).j.codigo).toBe('bloqueado');
    await a.api('POST', '/desbloquear', { id: b.id });
    // o pedido que o bloqueado fez em silêncio continua valendo: se agora o outro pede, viram amigos
    expect((await a.api('POST', '/amigos/pedir', { codigo: 'Beta1' })).j.estado).toBe('amigos');
    expect((await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'voltei' })).status).toBe(403); // até reabrir
    await s.dm(a, b);
    expect((await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'voltei' })).status).toBe(201);
  });
  it('o bloqueio antigo (/online/bloquear) também desfaz a amizade', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    expect((await s.req('POST', '/online/bloquear', { apelido: 'Beta1' }, a.token)).status).toBe(200);
    expect((await a.api('GET', '/estado')).j.amigos).toHaveLength(0);
  });
});

describe('chat 1:1', () => {
  it('texto com filtro, paginação, lido, digitando e push por WebSocket', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const wb = await s.ligar(b, conv);
    expect(wb.ws.ultimo('oi').stun).toBe('stun:stun.cloudflare.com:3478');
    expect(wb.ws.ultimo('oi').iceServers).toBeUndefined(); // abrir chat não emite credenciais TURN
    s.t.now += 1000;
    const r = await a.api('POST', `/conversa/${conv}/mensagem`, { texto: '  você é um idiota e burro  ' });
    expect(r.status).toBe(201);
    expect(r.j.texto).toBe('você é um ****** e burro');
    expect(wb.ws.ultimo('msg').m.id).toBe(1);
    for (let i = 2; i <= 5; i++) {
      s.t.now += 3000;
      await a.api('POST', `/conversa/${conv}/mensagem`, { texto: `m${i}` });
    }
    const p1 = (await b.api('GET', `/conversa/${conv}/mensagens?limite=3`)).j;
    expect(p1.mensagens.map((m: any) => m.id)).toEqual([3, 4, 5]);
    expect(p1.fim).toBe(false);
    const p2 = (await b.api('GET', `/conversa/${conv}/mensagens?limite=3&antes=3`)).j;
    expect(p2.mensagens.map((m: any) => m.id)).toEqual([1, 2]);
    expect(p2.fim).toBe(true);
    expect((await b.api('GET', '/conversas')).j.conversas[0].naoLidas).toBe(5);
    const wa = await s.ligar(a, conv);
    await wb.enviar({ t: 'lido', ate: 5 });
    expect(wa.ws.ultimo('lido')).toMatchObject({ de: b.id, ate: 5 });
    expect((await b.api('GET', '/conversas')).j.conversas[0].naoLidas).toBe(0);
    expect((await a.api('GET', '/conversas')).j.conversas[0].lidos[b.id]).toBe(5);
    await wa.enviar({ t: 'digitando' });
    expect(wb.ws.ultimo('digitando').de).toBe(a.id);
    // enviar pelo WebSocket
    await wb.enviar({ t: 'msg', texto: 'oi!' });
    expect(wa.ws.ultimo('msg').m).toMatchObject({ texto: 'oi!', de: b.id });
    // texto grande / vazio / de fora
    expect((await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'x'.repeat(2001) })).j.codigo).toBe('texto_invalido');
    expect((await a.api('POST', `/conversa/${conv}/mensagem`, { texto: '   ' })).j.codigo).toBe('texto_invalido');
    const c = await s.conta('Gama1');
    expect((await c.api('POST', `/conversa/${conv}/mensagem`, { texto: 'intruso' })).j.codigo).toBe('nao_membro');
    expect((await c.api('GET', `/conversa/${conv}/mensagens`)).status).toBe(403);
  });
  it('conversa normal passa; enxurrada (mais de 120 por minuto) é barrada e libera depois', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const enviar = (t: string) => a.api('POST', `/conversa/${conv}/mensagem`, { texto: t });
    for (let i = 0; i < 120; i++) expect((await enviar(`a${i}`)).status).toBe(201);
    expect((await enviar('mais uma')).status).toBe(429);
    s.t.now += 61_000;
    expect((await enviar('agora vai')).status).toBe(201);
  });
  it('apagar para todos só até 1 h e só o autor; limpar é só para mim', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const wb = await s.ligar(b, conv);
    const m1 = (await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'segredo' })).j;
    s.t.now += 3000;
    const m2 = (await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'velha' })).j;
    expect((await b.api('POST', `/conversa/${conv}/apagar`, { id: m1.id })).status).toBe(404);
    expect((await a.api('POST', `/conversa/${conv}/apagar`, { id: m1.id })).status).toBe(200);
    expect(wb.ws.ultimo('apagada').id).toBe(m1.id);
    const msgs = (await b.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens;
    expect(msgs[0]).toMatchObject({ id: 1, apagada: true });
    expect(msgs[0].texto).toBeUndefined();
    s.t.now += 3_600_001;
    const r = await a.api('POST', `/conversa/${conv}/apagar`, { id: m2.id });
    expect(r.status).toBe(403);
    expect(r.j.codigo).toBe('prazo_apagar');
    await b.api('POST', `/conversa/${conv}/limpar`, {});
    expect((await b.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens).toHaveLength(0);
    expect((await a.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens).toHaveLength(2);
  });
  it('mensagens temporárias expiram pelo alarm (texto e mídia)', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const wb = await s.ligar(b, conv);
    expect((await a.api('POST', `/conversa/${conv}/temporarias`, { opcao: '24h' })).j.temporarias).toBe('24h');
    expect((await a.api('POST', `/conversa/${conv}/temporarias`, { opcao: '1h' })).j.codigo).toBe('temporarias_invalido');
    for (const opcao of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) expect((await a.api('POST', `/conversa/${conv}/temporarias`, { opcao })).j.codigo).toBe('temporarias_invalido');
    s.t.now += 1000;
    await a.api('POST', `/conversa/${conv}/mensagem`, { texto: 'some logo' });
    const img = await s.raw('POST', `/online/social/conversa/${conv}/midia?tipo=imagem`, JPEG, { authorization: `Bearer ${a.token}`, 'content-type': 'image/jpeg' });
    const mid = ((await img.json()) as any).midia.id as string;
    expect((await s.raw('GET', `/online/social/conversa/${conv}/midia/${mid}`, undefined, { authorization: `Bearer ${b.token}` })).status).toBe(200);
    s.t.now += 23 * 3600_000;
    await s.chats.obj(conv).alarm();
    expect((await b.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens.length).toBeGreaterThan(0);
    s.t.now += 2 * 3600_000;
    expect(s.chats.estado(conv).alarme).not.toBeNull();
    await s.chats.obj(conv).alarm();
    const depois = (await b.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens;
    expect(depois.filter((m: any) => m.tipo !== 'sistema')).toHaveLength(0);
    expect(wb.ws.ultimo('expirou').ids).toHaveLength(2);
    expect((await s.raw('GET', `/online/social/conversa/${conv}/midia/${mid}`, undefined, { authorization: `Bearer ${b.token}` })).status).toBe(404);
  });
});

describe('menor de 13 anos', () => {
  it('só amigos + frases + desafio: sem texto, mídia, ligação nem grupos (e o adulto também não manda texto a ele)', async () => {
    const s = setup();
    const kid = await s.conta('Crianca1', false);
    const adulto = await s.conta('Adulto1', true);
    await s.amigos(kid, adulto);
    const conv = await s.dm(kid, adulto);
    expect((await kid.api('GET', '/conversas')).j.conversas[0].restrita).toBe(true);
    expect((await kid.api('POST', `/conversa/${conv}/mensagem`, { texto: 'oi' })).j.codigo).toBe('menor_restrito');
    expect((await adulto.api('POST', `/conversa/${conv}/mensagem`, { texto: 'oi criança' })).j.codigo).toBe('menor_restrito');
    const f = await kid.api('POST', `/conversa/${conv}/mensagem`, { frase: 'boa-partida' });
    expect(f.status).toBe(201);
    expect(f.j).toMatchObject({ tipo: 'frase', texto: 'Boa partida!' });
    expect((await adulto.api('POST', `/conversa/${conv}/mensagem`, { frase: 'inventada' })).j.codigo).toBe('frase_invalida');
    const img = await s.raw('POST', `/online/social/conversa/${conv}/midia?tipo=imagem`, JPEG, { authorization: `Bearer ${kid.token}` });
    expect(img.status).toBe(403);
    expect(((await img.json()) as any).codigo).toBe('menor_restrito');
    const wk = await s.ligar(kid, conv);
    const wa = await s.ligar(adulto, conv);
    await wa.enviar({ t: 'chamar', video: false });
    expect(wa.ws.ultimo('erro').codigo).toBe('menor_restrito');
    await wk.enviar({ t: 'msg', texto: 'oi' });
    expect(wk.ws.ultimo('erro').codigo).toBe('menor_restrito');
    // desafio é permitido
    const d = await kid.api('POST', '/amigos/desafiar', { id: adulto.id, ritmo: '5+0' });
    expect(d.status).toBe(201);
    expect(d.j.mensagem.tipo).toBe('desafio');
    // grupos: nem criar nem ser adicionado
    expect((await kid.api('POST', '/grupos', { nome: 'Grupo', membros: [] })).j.codigo).toBe('menor_em_grupo');
    const outro = await s.conta('Outro1');
    await s.amigos(adulto, outro);
    const g = (await adulto.api('POST', '/grupos', { nome: 'Adultos', membros: [outro.id] })).j.conversa.id;
    expect((await adulto.api('POST', `/conversa/${g}/membros`, { id: kid.id })).j.codigo).toBe('menor_em_grupo');
    // a criança não destrava sozinha; quando o ADM marca "13+" (a pedido do responsável) o texto volta
    expect((await kid.api('POST', '/idade', { maior13: true, confirmar: true })).status).toBe(403);
    expect((await adulto.api('POST', `/conversa/${conv}/mensagem`, { texto: 'ainda não' })).status).toBe(403);
    expect((await s.req('POST', `/admin/v2/usuarios/${kid.id}/idade`, { maior13: true }, await tokenAdm(s.env, s.t.now))).status).toBe(200);
    expect((await adulto.api('POST', `/conversa/${conv}/mensagem`, { texto: 'agora pode' })).status).toBe(201);
  });
});

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, ...new Array(40).fill(7)]);

describe('figurinha (chat social)', () => {
  it('aceita WebP/PNG/GIF até 200 KB; recusa JPEG, grande demais e menor de 13', async () => {
    const s = setup();
    const a = await s.conta('Alfa2');
    const b = await s.conta('Beta2');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const up = (body: Uint8Array) => s.raw('POST', `/online/social/conversa/${conv}/midia?tipo=figurinha`, body, { authorization: `Bearer ${a.token}`, 'content-length': String(body.byteLength) });
    const ok = await up(WEBP);
    expect(ok.status).toBe(201);
    expect(((await ok.json()) as any).tipo).toBe('figurinha');
    expect((await up(JPEG)).status).toBe(400);
    const grande = new Uint8Array(201 * 1024);
    grande.set(WEBP);
    expect((await up(grande)).status).toBe(413);
  });
});

describe('mídia', () => {
  it('imagem e áudio válidos, tamanho, conteúdo falso e acesso protegido por token', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    const c = await s.conta('Gama1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const up = (tipo: string, body: Uint8Array, token = a.token, extra = '') =>
      s.raw('POST', `/online/social/conversa/${conv}/midia?tipo=${tipo}${extra}`, body, { authorization: `Bearer ${token}`, 'content-length': String(body.byteLength) });
    const ok = await up('imagem', JPEG);
    expect(ok.status).toBe(201);
    const m = (await ok.json()) as any;
    expect(m).toMatchObject({ tipo: 'imagem', midia: { mime: 'image/jpeg', bytes: JPEG.byteLength } });
    const got = await s.raw('GET', `/online/social/conversa/${conv}/midia/${m.midia.id}?token=${b.token}`);
    expect(got.status).toBe(200);
    expect(got.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(JPEG);
    expect((await s.raw('GET', `/online/social/conversa/${conv}/midia/${m.midia.id}`)).status).toBe(401);
    expect((await s.raw('GET', `/online/social/conversa/${conv}/midia/${m.midia.id}`, undefined, { authorization: `Bearer ${c.token}` })).status).toBe(403);
    const au = await up('audio', WEBM, a.token, '&dur=12');
    expect(au.status).toBe(201);
    expect(((await au.json()) as any).midia).toMatchObject({ mime: 'audio/webm', dur: 12 });
    expect((await up('audio', WEBM, a.token, '&dur=90')).status).toBe(400);
    expect((await up('imagem', WEBM)).status).toBe(400); // áudio fingindo ser imagem
    expect((await up('imagem', new Uint8Array(1024 * 1024 + 10).fill(0xff))).status).toBe(413);
    expect((await up('video', JPEG)).status).toBe(400);
  });
});

describe('grupos', () => {
  it('criar só com amigos, nome filtrado, até 30, admin adiciona/remove, sair, só amigos do criador', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    const c = await s.conta('Gama1');
    const d = await s.conta('Delta1');
    await s.amigos(a, b);
    await s.amigos(a, c);
    await s.amigos(b, d); // d é amigo do b, não do criador a
    expect((await a.api('POST', '/grupos', { nome: 'merda', membros: [b.id] })).j.codigo).toBe('nome_invalido');
    expect((await a.api('POST', '/grupos', { nome: 'X', membros: [d.id] })).j.codigo).toBe('so_amigos');
    const g = (await a.api('POST', '/grupos', { nome: 'Clube de Xadrez', membros: [b.id] })).j.conversa;
    expect(g).toMatchObject({ tipo: 'grupo', nome: 'Clube de Xadrez', criador: a.id });
    expect(g.membros.find((m: any) => m.id === a.id).admin).toBe(true);
    expect((await b.api('GET', '/conversas')).j.conversas).toHaveLength(1);
    // b (não admin) não adiciona
    expect((await b.api('POST', `/conversa/${g.id}/membros`, { id: d.id })).j.codigo).toBe('so_admin');
    // admin a adiciona c (amigo do criador); d não é amigo do criador
    expect((await a.api('POST', `/conversa/${g.id}/membros`, { id: d.id })).j.codigo).toBe('so_amigos');
    expect((await a.api('POST', `/conversa/${g.id}/membros`, { id: c.id })).status).toBe(200);
    expect((await c.api('GET', '/conversas')).j.conversas).toHaveLength(1);
    // mensagem vai para todos; c não vê o que veio antes de entrar
    const wb = await s.ligar(b, g.id);
    await a.api('POST', `/conversa/${g.id}/mensagem`, { texto: 'olá grupo' });
    expect(wb.ws.ultimo('msg').m.texto).toBe('olá grupo');
    const doC = (await c.api('GET', `/conversa/${g.id}/mensagens`)).j.mensagens.map((m: any) => m.texto);
    expect(doC).toContain('olá grupo');
    expect(doC.some((t: string) => t?.includes('Beta1 entrou'))).toBe(false);
    // renomear (só admin), promover, remover
    expect((await b.api('POST', `/conversa/${g.id}/nome`, { nome: 'Novo' })).j.codigo).toBe('so_admin');
    expect((await a.api('POST', `/conversa/${g.id}/nome`, { nome: 'Novo Nome' })).status).toBe(200);
    expect((await b.api('POST', `/conversa/${g.id}/remover`, { id: c.id })).j.codigo).toBe('so_admin');
    expect((await a.api('POST', `/conversa/${g.id}/remover`, { id: c.id })).status).toBe(200);
    expect((await c.api('GET', '/conversas')).j.conversas).toHaveLength(0);
    expect((await c.api('POST', `/conversa/${g.id}/mensagem`, { texto: 'ainda aqui?' })).j.codigo).toBe('nao_membro');
    // criador sai: b vira admin
    expect((await a.api('POST', `/conversa/${g.id}/sair`, {})).status).toBe(200);
    const r = (await b.api('GET', '/conversas')).j.conversas[0];
    expect(r.membros).toHaveLength(1);
    expect(r.membros[0]).toMatchObject({ id: b.id, admin: true });
  });
  it('limite de 30 membros', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const outros = [];
    for (let i = 0; i < 30; i++) {
      const o = await s.conta(`Amigo${String(i).padStart(2, '0')}`);
      await s.amigos(a, o);
      outros.push(o);
    }
    expect((await a.api('POST', '/grupos', { nome: 'Cheio', membros: outros.map((o) => o.id) })).j.codigo).toBe('grupo_cheio');
    const g = (await a.api('POST', '/grupos', { nome: 'Quase', membros: outros.slice(0, 29).map((o) => o.id) })).j.conversa;
    expect(g.membros).toHaveLength(30);
    expect((await a.api('POST', `/conversa/${g.id}/membros`, { id: outros[29].id })).j.codigo).toBe('grupo_cheio');
  });
});

describe('ligação (sinalização)', () => {
  it('só 1:1 entre amigos: chamar, aceitar, oferta/resposta/ice, desligar vira mensagem', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    const c = await s.conta('Gama1');
    await s.amigos(a, b);
    await s.amigos(a, c);
    const conv = await s.dm(a, b);
    const wa = await s.ligar(a, conv);
    // b offline no chat: não toca
    await wa.enviar({ t: 'chamar', video: true });
    expect(wa.ws.ultimo('erro').codigo).toBe('sem_ligacao');
    const wb = await s.ligar(b, conv);
    await wa.enviar({ t: 'chamar', video: true });
    expect(wb.ws.ultimo('chamada')).toMatchObject({ de: a.id, video: true });
    await wb.enviar({ t: 'chamar', video: false });
    expect(wb.ws.ultimo('erro').codigo).toBe('ligacao_em_curso');
    await wb.enviar({ t: 'aceitar' });
    expect(wa.ws.ultimo('aceitou').de).toBe(b.id);
    await wa.enviar({ t: 'oferta', sdp: 'v=0 oferta' });
    expect(wb.ws.ultimo('oferta').sdp).toBe('v=0 oferta');
    await wb.enviar({ t: 'resposta', sdp: 'v=0 resposta' });
    expect(wa.ws.ultimo('resposta').sdp).toBe('v=0 resposta');
    await wa.enviar({ t: 'ice', candidato: { candidate: 'x' } });
    expect(wb.ws.ultimo('ice').candidato).toEqual({ candidate: 'x' });
    s.t.now += 65_000;
    await wb.enviar({ t: 'desligar' });
    expect(wa.ws.ultimo('desligou').motivo).toBe('desligou');
    const ult = (await a.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens.at(-1);
    expect(ult).toMatchObject({ tipo: 'ligacao', ligacao: { video: true, dur: 65, perdida: false } });
    // sinalização sem ligação em curso é recusada
    await wa.enviar({ t: 'oferta', sdp: 'x' });
    expect(wa.ws.ultimo('erro').codigo).toBe('ligacao_invalida');
    // grupo não tem ligação; quem não é membro nem consegue entrar no chat
    const g = (await a.api('POST', '/grupos', { nome: 'G', membros: [b.id, c.id] })).j.conversa.id;
    const wg = await s.ligar(a, g);
    await wg.enviar({ t: 'chamar', video: false });
    expect(wg.ws.ultimo('erro').codigo).toBe('ligacao_invalida');
    expect((await c.api('GET', `/conversa/${conv}/ws`)).status).toBe(426);
    const w = new FakeWs();
    await s.chats.obj(conv).ligar(w, c.id);
    expect(w.recebidas).toHaveLength(0);
  });
  it('só gera um conjunto TURN quando a chamada começa, nunca ao abrir o chat', async () => {
    const s = setup();
    const a = await s.conta('AlfaTurnA');
    const b = await s.conta('BetaTurnB');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    s.env.TURN_KEY_ID = 'turn-key-id';
    s.env.TURN_KEY_API_TOKEN = 'turn-secret';
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ iceServers: [
      { urls: ['stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'temporary-user', credential: 'temporary-password' },
    ] }), { status: 201, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    try {
      const wa = await s.ligar(a, conv);
      const wb = await s.ligar(b, conv);
      expect(fetcher).not.toHaveBeenCalled();
      expect(wa.ws.ultimo('oi').iceServers).toBeUndefined();
      expect(wb.ws.ultimo('oi').iceServers).toBeUndefined();
      await wa.enviar({ t: 'chamar', video: true });
      expect(fetcher).toHaveBeenCalledOnce();
      expect(wa.ws.ultimo('ice-config').iceServers).toEqual(wb.ws.ultimo('ice-config').iceServers);
      expect(wb.ws.ultimo('chamada')).toMatchObject({ de: a.id, video: true });
      await wb.enviar({ t: 'aceitar' });
      expect(wa.ws.ultimo('aceitou').de).toBe(b.id);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('sem resposta em 45 s vira perdida (alarm); desconectar encerra; amizade desfeita encerra', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const wa = await s.ligar(a, conv);
    const wb = await s.ligar(b, conv);
    await wa.enviar({ t: 'chamar', video: false });
    s.t.now += 46_000;
    await s.chats.obj(conv).alarm();
    expect(wb.ws.ultimo('desligou').motivo).toBe('perdida');
    expect((await a.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens.at(-1).ligacao.perdida).toBe(true);
    await wa.enviar({ t: 'chamar', video: false });
    await wb.enviar({ t: 'recusar' });
    expect(wa.ws.ultimo('desligou').motivo).toBe('recusada');
    await wa.enviar({ t: 'chamar', video: false });
    await s.chats.obj(conv).webSocketClose(wb.ws);
    // wb ainda estava registrado (FakeWs não sai da lista): simula remoção do socket
    s.chats.estado(conv).sockets = s.chats.estado(conv).sockets.filter((x) => x !== wb.ws);
    wb.ws.readyState = 3;
    await s.chats.obj(conv).webSocketClose(wb.ws);
    expect(wa.ws.ultimo('desligou').motivo).toBe('saiu');
    await a.api('POST', '/amigos/remover', { id: b.id });
    expect(wa.ws.ultimo('expulso').motivo).toBe('fechada');
  });
});

describe('desafiar amigo', () => {
  it('manda convite no 1:1 e o amigo aceita pelo código (Fase I)', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    const c = await s.conta('Gama1');
    await s.amigos(a, b);
    expect((await a.api('POST', '/amigos/desafiar', { id: c.id, ritmo: '5+0' })).j.codigo).toBe('so_amigos');
    expect((await a.api('POST', '/amigos/desafiar', { id: b.id, ritmo: '7+7' })).status).toBe(400);
    const d = await a.api('POST', '/amigos/desafiar', { id: b.id, ritmo: '3+2', valendo: true });
    expect(d.status).toBe(201);
    const conv = await s.dm(a, b);
    const msg = (await b.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens[0];
    expect(msg).toMatchObject({ tipo: 'desafio', desafio: { codigo: d.j.codigo, ritmo: '3+2', valendo: true } });
    const ac = await s.req('POST', `/online/desafio/${msg.desafio.codigo}`, {}, b.token);
    expect(ac.status).toBe(200);
    expect(ac.j.jogoId).toBeTruthy();
    // em partida: ninguém te desafia; amigos veem "em partida"
    expect((await a.api('POST', '/amigos/desafiar', { id: b.id, ritmo: '5+0' })).j.codigo).toBe('em_partida');
    await s.amigos(c, b);
    const ec = await c.api('GET', '/estado');
    expect(ec.j.amigos.find((x: { id: string }) => x.id === b.id).emPartida).toBe(true);
    expect((await c.api('POST', '/amigos/desafiar', { id: b.id, ritmo: '5+0' })).j.codigo).toBe('em_partida');
    // aceitar link de desafio estando em partida também é bloqueado
    const cod = (await s.req('POST', '/online/desafio', { ritmo: '5+0' }, c.token)).j.codigo;
    expect((await s.req('POST', `/online/desafio/${cod}`, {}, b.token)).j.codigo).toBe('voce_em_partida');
  });
});

describe('denúncia e moderação', () => {
  async function cenario() {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    await b.api('POST', `/conversa/${conv}/temporarias`, { opcao: '24h' });
    for (let i = 1; i <= 35; i++) {
      s.t.now += 3000;
      await (i % 2 ? b : a).api('POST', `/conversa/${conv}/mensagem`, { texto: `mensagem ${i}` });
    }
    s.t.now += 3000;
    const img = await s.raw('POST', `/online/social/conversa/${conv}/midia?tipo=imagem`, JPEG, { authorization: `Bearer ${b.token}` });
    const msgImg = (await img.json()) as any;
    return { s, a, b, conv, msgImg };
  }
  it('denunciar guarda cópia das últimas 30 mensagens + mídia, mesmo se expirarem; admin lista, vê, resolve', async () => {
    const { s, a, b, conv, msgImg } = await cenario();
    expect((await a.api('POST', '/denunciar', { conversa: conv, motivo: 'xx' })).j.codigo).toBe('motivo_invalido');
    const d = await a.api('POST', '/denunciar', { conversa: conv, motivo: 'assedio', msgId: msgImg.id, texto: 'mandou foto estranha' });
    expect(d.status).toBe(200);
    const intruso = await s.conta('Intruso1');
    expect((await intruso.api('POST', '/denunciar', { conversa: conv, motivo: 'spam' })).status).toBe(403);
    // some tudo (temporárias vencem)
    s.t.now += 2 * 86_400_000;
    await s.chats.obj(conv).alarm();
    expect((await a.api('GET', `/conversa/${conv}/mensagens`)).j.mensagens.filter((m: any) => m.tipo !== 'sistema')).toHaveLength(0);
    // admin
    expect((await s.req('GET', '/online/admin/denuncias')).status).toBe(404);
    expect((await s.req('GET', '/online/admin/denuncias', undefined, 'admin-secreto-123')).status).toBe(404); // o segredo não vale mais na moderação
    expect((await s.req('GET', '/admin/v2/moderacao/denuncias', undefined, 'errado')).status).toBe(404);
    const l = (await s.admin('GET', '/online/admin/denuncias')).j.denuncias;
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ de: 'Alfa1', contra: 'Beta1', motivo: 'assedio', resolvida: false, totalMensagens: 30 });
    const rec = (await s.admin('GET', `/online/admin/denuncias/${d.j.id}`)).j;
    expect(rec.mensagens).toHaveLength(30);
    const ultima = rec.mensagens.at(-1);
    expect(ultima.tipo).toBe('imagem');
    expect(rec.mensagens.at(-2).texto).toBe('mensagem 35');
    const midia = await s.raw('GET', `/admin/v2/moderacao/denuncias/${d.j.id}/midia/${ultima.midia.id}`, undefined, { authorization: `Bearer ${await tokenAdm(s.env, s.t.now)}` });
    expect(midia.status).toBe(200);
    expect(new Uint8Array(await midia.arrayBuffer())).toEqual(JPEG);
    expect((await s.admin('POST', `/online/admin/denuncias/${d.j.id}/resolver`, { nota: 'ok' })).status).toBe(200);
    expect((await s.admin('GET', '/online/admin/denuncias')).j.denuncias).toHaveLength(0);
    expect((await s.admin('GET', '/online/admin/denuncias?estado=todas')).j.denuncias[0]).toMatchObject({ resolvida: true, nota: 'ok' });
    // 30 dias depois a mídia preservada some
    s.t.now += 31 * 86_400_000;
    await s.chats.obj(conv).alarm();
    expect((await s.raw('GET', `/admin/v2/moderacao/denuncias/${d.j.id}/midia/${ultima.midia.id}`, undefined, { authorization: `Bearer ${await tokenAdm(s.env, s.t.now)}` })).status).toBe(404);
    void b;
  });
  it('não resolve denúncia quando o corpo da moderação é inválido ou excede 64 KiB', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const d = await a.api('POST', '/denunciar', { conversa: conv, motivo: 'assedio' });
    expect(d.status).toBe(200);
    const token = await tokenAdm(s.env, s.t.now);
    const path = `/admin/v2/moderacao/denuncias/${d.j.id}/resolver`;
    const grande = await s.raw('POST', path, ' '.repeat(64 * 1024 + 1), {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    });
    expect(grande.status).toBe(400);
    const array = await s.raw('POST', path, '[]', {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    });
    expect(array.status).toBe(400);
    const lista = (await s.admin('GET', '/online/admin/denuncias?estado=todas')).j.denuncias;
    expect(lista[0]).toMatchObject({ resolvida: false });
  });
  it('suspender (1 dia, 7 dias, permanente) bloqueia fila, chat e ligação; remover e expirar liberam', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const b = await s.conta('Beta1');
    await s.amigos(a, b);
    const conv = await s.dm(a, b);
    const wb = await s.ligar(b, conv);
    expect((await s.admin('POST', '/online/admin/suspender', { apelido: 'Beta1', duracao: 'x' })).status).toBe(400);
    expect((await s.admin('POST', '/online/admin/suspender', { apelido: 'Fantasma', duracao: '1d', motivo: 'spam' })).status).toBe(404);
    const r = await s.admin('POST', '/online/admin/suspender', { apelido: 'beta1', duracao: '1d', motivo: 'teste' });
    expect(r.j.ate).toBe(s.t.now + 86_400_000);
    expect(wb.ws.ultimo('expulso').motivo).toBe('suspensa');
    expect(wb.ws.fechado).toBe(true);
    for (const [m, p, body] of [['POST', '/online/fila', { ritmo: '5+0', valendo: false }], ['POST', `/online/social/conversa/${conv}/mensagem`, { texto: 'oi' }], ['GET', '/online/social/estado', undefined], ['POST', '/online/desafio', { ritmo: '5+0' }]] as const) {
      const x = await s.req(m, p, body, b.token);
      expect(x.status).toBe(403);
      expect(x.j.codigo).toBe('conta_suspensa');
    }
    expect((await s.req('GET', '/online/me', undefined, b.token)).j.suspensao.ate).toBe(s.t.now + 86_400_000);
    expect((await s.admin('GET', '/online/admin/conta?apelido=Beta1')).j.suspensao).not.toBeNull();
    s.t.now += 86_400_001; // venceu
    expect((await b.api('GET', '/estado')).status).toBe(200);
    // 7 dias e permanente
    await s.admin('POST', '/online/admin/suspender', { apelido: 'Beta1', duracao: '7d', motivo: 'spam' });
    s.t.now += 6 * 86_400_000;
    expect((await b.api('GET', '/estado')).status).toBe(403);
    s.t.now += 2 * 86_400_000;
    expect((await b.api('GET', '/estado')).status).toBe(200);
    expect((await s.admin('POST', '/online/admin/suspender', { apelido: 'Beta1', duracao: 'permanente', motivo: 'spam' })).j.ate).toBeNull();
    s.t.now += 400 * 86_400_000;
    const p = await b.api('GET', '/estado');
    expect(p.status).toBe(403);
    expect(p.j.ate).toBeNull();
    expect((await s.admin('POST', '/online/admin/suspensao/remover', { apelido: 'Beta1' })).status).toBe(200);
    expect((await b.api('GET', '/estado')).status).toBe(200);
    expect((await s.admin('GET', '/online/admin/conta?apelido=Beta1')).j.suspensao).toBeNull();
  });
});
