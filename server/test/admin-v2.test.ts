import { describe, expect, it } from 'vitest';
import { emitirTokenAdm } from '../src/admin/auth';
import { signJwt } from '../src/jwt';
import { CHAVE_ECONOMIA, PADRAO } from '../src/economia/catalogo';
import { SECRET, handle, jsonRes, mkDeps, mkEnvOnline, tokenAdm, MemDO, type MemKV } from './helpers';
import { Ranking } from '../src/ranking/ranking';

const SITE = 'https://adm.exemplo.pages.dev';

function setup(over = {}) {
  const m = mkEnvOnline({
    ONLINE_IP_PER_MINUTE: '10000', ADMIN_SECRET: 'admin-secreto-123', ADMIN_GITHUB_LOGINS: 'Mateusccunha2024-AI, outro-adm', ADMIN_GITHUB_IDS: '4242', ADMIN_SITE_URL: `${SITE}/painel`,
    GITHUB_OAUTH_CLIENT_ID: 'cid-123', GITHUB_OAUTH_CLIENT_SECRET: 'csecret-456', ...over,
  });
  let githubLogin = 'mateusccunha2024-ai';
  let githubId = 4242;
  let githubOk = true;
  const { deps, calls } = mkDeps((url, init) => {
    if (url === 'https://github.com/login/oauth/access_token') return githubOk ? jsonRes({ access_token: 'gho_fake' }) : jsonRes({ error: 'bad_verification_code' });
    if (url === 'https://api.github.com/user') return jsonRes({ login: githubLogin, id: githubId });
    void init;
    return jsonRes({}, 500);
  }, () => m.t.now);
  let n = 0;
  const raw = (metodo: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    handle(new Request(`https://api.test${path}`, { method: metodo, headers: { 'cf-connecting-ip': `10.9.0.${++n % 250}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' }), m.env, deps);
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const r = await raw(metodo, path, body, token ? { authorization: `Bearer ${token}` } : {});
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const adm = async () => tokenAdm(m.env, m.t.now, 'mateusccunha2024-ai', 4242);
  // +1 ms por pedido: o relógio de teste é fixo e a auditoria ordena pelo tempo (na vida real o relógio anda)
  const v2 = async (metodo: string, path: string, body?: unknown) => { m.t.now += 1; return req(metodo, `/admin/v2${path}`, body, await adm()); };
  const conta = async (apelido: string, extra: object = {}) => {
    const r = await req('POST', '/online/conta', { apelido, ...extra });
    expect(r.status).toBe(201);
    return r.j as { id: string; token: string; apelido: string };
  };
  const auditoriaTudo = async () => (await v2('GET', '/auditoria')).j.registros as any[];
  /** Só as escritas (as leituras de dado pessoal, `ler:*`, têm teste próprio). */
  const auditoria = async () => (await auditoriaTudo()).filter((x) => !String(x.acao).startsWith('ler:'));
  return { ...m, deps, calls, raw, req, v2, adm, conta, auditoria, auditoriaTudo, github: { login: (l: string) => (githubLogin = l), id: (i: number) => (githubId = i), ok: (v: boolean) => (githubOk = v) } };
}

describe('ADM v2: acesso (login com GitHub e JWT)', () => {
  it('sem JWT, JWT errado, expirado ou de outra finalidade => 404 em todas as rotas', async () => {
    const s = setup();
    const caminhos = [['GET', '/eu'], ['GET', '/usuarios'], ['GET', '/economia'], ['POST', '/economia'], ['POST', '/aviso'], ['GET', '/auditoria'], ['GET', '/revisao'], ['GET', '/moderacao/denuncias'], ['GET', '/usuarios/0123456789abcdef'], ['POST', '/usuarios/0123456789abcdef/moedas']] as const;
    const agora = s.t.now;
    const expirado = await emitirTokenAdm(s.env, 'mateusccunha2024-ai', agora - 3 * 3600_000);
    const outroLogin = (await emitirTokenAdm(s.env, 'intruso', agora)).token;
    const iat = Math.floor(agora / 1000);
    const semAud = await signJwt({ sub: 'adm:mateusccunha2024-ai', plan: 'free', iat, exp: iat + 600 }, SECRET); // token do professor/forjado sem finalidade
    const deOutroSegredo = await signJwt({ sub: 'adm:mateusccunha2024-ai', plan: 'free', iat, exp: iat + 600, aud: 'adm' }, 'outro-segredo-com-mais-de-32-caracteres!!');
    const naoAdm = await s.req('POST', '/v1/session', { installId: 'install-id-0123456789abcdef' });
    for (const [m, p] of caminhos) {
      for (const tk of [undefined, 'lixo', expirado.token, outroLogin, semAud, deOutroSegredo, naoAdm.j.token, 'admin-secreto-123']) {
        const r = await s.req(m, `/admin/v2${p}`, m === 'POST' ? {} : undefined, tk);
        expect(r.status, `${m} ${p} com ${String(tk).slice(0, 12)}`).toBe(404);
      }
    }
    expect((await s.req('GET', '/admin/v2/eu', undefined, await s.adm())).j).toEqual({ login: 'mateusccunha2024-ai' });
    // rota que não existe, mesmo com JWT bom: 404
    expect((await s.v2('GET', '/nada')).status).toBe(404);
    expect((await s.req('GET', '/admin/outra-coisa', undefined, await s.adm())).status).toBe(404);
  });

  it('allowlist por id numérico: id E login quando os dois estão configurados; só o id basta sem logins; id errado = 404', async () => {
    const s = setup();
    const cb = async () => {
      const state = new URL((await s.raw('GET', '/admin/oauth/login')).headers.get('location')!).searchParams.get('state')!;
      return s.raw('GET', `/admin/oauth/callback?code=abc&state=${state}`);
    };
    const primeiro = await cb();
    expect(primeiro.status).toBe(302);
    // O mesmo state não pode ser reutilizado para iniciar outro callback.
    const repetidoState = new URL((await s.raw('GET', '/admin/oauth/login')).headers.get('location')!).searchParams.get('state')!;
    expect((await s.raw('GET', `/admin/oauth/callback?code=abc&state=${repetidoState}`)).status).toBe(302);
    expect((await s.raw('GET', `/admin/oauth/callback?code=abc&state=${repetidoState}`)).status).toBe(400);
    s.github.id(999); // login certo, id de outra pessoa (login reaproveitado)
    expect((await cb()).status).toBe(404);
    s.github.id(4242);
    s.github.login('alguem-fora'); // id certo, login fora da lista (ambos configurados: os dois precisam bater)
    expect((await cb()).status).toBe(404);
    s.env.ADMIN_GITHUB_LOGINS = ''; // só ids: o id basta
    expect((await cb()).status).toBe(302);
    s.github.id(1);
    expect((await cb()).status).toBe(404);
    // token sem id, ou com id fora da lista, não vale quando há ids configurados
    s.env.ADMIN_GITHUB_LOGINS = 'mateusccunha2024-ai';
    expect((await s.req('GET', '/admin/v2/eu', undefined, await tokenAdm(s.env, s.t.now, 'mateusccunha2024-ai'))).status).toBe(404);
    expect((await s.req('GET', '/admin/v2/eu', undefined, await tokenAdm(s.env, s.t.now, 'mateusccunha2024-ai', 7))).status).toBe(404);
    expect((await s.req('GET', '/admin/v2/eu', undefined, await tokenAdm(s.env, s.t.now, 'mateusccunha2024-ai', 4242))).status).toBe(200);
    s.env.ADMIN_GITHUB_IDS = '';
    expect((await s.req('GET', '/admin/v2/eu', undefined, await tokenAdm(s.env, s.t.now, 'mateusccunha2024-ai'))).status).toBe(200); // legado: só login
    s.env.ADMIN_GITHUB_LOGINS = '';
    expect((await s.raw('GET', '/admin/oauth/login')).status).toBe(404); // nada configurado
  });

  it('o JWT de ADM vence em 30 min', async () => {
    const s = setup();
    const tk = await s.adm();
    s.t.now += 29 * 60_000;
    expect((await s.req('GET', '/admin/v2/eu', undefined, tk)).status).toBe(200);
    s.t.now += 2 * 60_000;
    expect((await s.req('GET', '/admin/v2/eu', undefined, tk)).status).toBe(404);
  });

  it('tirar o login da lista derruba o JWT que já foi emitido', async () => {
    const s = setup();
    const tk = await s.adm();
    expect((await s.req('GET', '/admin/v2/eu', undefined, tk)).status).toBe(200);
    s.env.ADMIN_GITHUB_LOGINS = 'outro-adm';
    expect((await s.req('GET', '/admin/v2/eu', undefined, tk)).status).toBe(404);
  });

  it('o JWT de ADM não serve no professor de IA nem nas rotas do jogador', async () => {
    const s = setup();
    const tk = await s.adm();
    const r = await s.raw('POST', '/v1/coach', { contexto: 'treino', itemId: 'p', fen: 'x' }, { authorization: `Bearer ${tk}` });
    expect(r.status).toBe(401);
    expect((await s.req('GET', '/online/carteira', undefined, tk)).status).toBe(401);
  });

  it('/admin/oauth/login redireciona ao GitHub com state assinado e curto', async () => {
    const s = setup();
    const r = await s.raw('GET', '/admin/oauth/login');
    expect(r.status).toBe(302);
    const loc = new URL(r.headers.get('location')!);
    expect(loc.origin + loc.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(loc.searchParams.get('client_id')).toBe('cid-123');
    expect(loc.searchParams.get('redirect_uri')).toBe('https://api.test/admin/oauth/callback');
    const state = loc.searchParams.get('state')!;
    const claims = JSON.parse(atob(state.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    expect(claims.exp - claims.iat).toBeLessThanOrEqual(600);
    expect(JSON.stringify(loc)).not.toContain('csecret-456');
  });

  it('callback: login da lista (qualquer caixa) recebe JWT de 30 min (com o id do GitHub) no fragmento da URL do site; fora da lista = 404', async () => {
    const s = setup();
    const novoState = async () => new URL((await s.raw('GET', '/admin/oauth/login')).headers.get('location')!).searchParams.get('state')!;
    const state = await novoState();
    s.github.login('MateusCCunha2024-AI');
    const r = await s.raw('GET', `/admin/oauth/callback?code=abc123&state=${state}`);
    expect(r.status).toBe(302);
    const loc = r.headers.get('location')!;
    expect(loc.startsWith(`${SITE}/painel#token=`)).toBe(true);
    const token = decodeURIComponent(loc.split('#token=')[1]);
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    expect(claims.exp - claims.iat).toBe(1800);
    expect(claims.gid).toBe(4242);
    expect((await s.req('GET', '/admin/v2/eu', undefined, token)).j.login).toBe('mateusccunha2024-ai');
    // troca de code enviou os segredos só ao GitHub
    const troca = s.calls.find((c) => c.url === 'https://github.com/login/oauth/access_token')!;
    expect(JSON.parse(troca.init!.body as string)).toMatchObject({ client_id: 'cid-123', client_secret: 'csecret-456', code: 'abc123', redirect_uri: 'https://api.test/admin/oauth/callback' });
    expect((s.calls.find((c) => c.url === 'https://api.github.com/user')!.init!.headers as Record<string, string>).authorization).toBe('Bearer gho_fake');

    for (const intruso of ['alguem-qualquer', 'mateusccunha2024-ai-fake', '']) {
      s.github.login(intruso);
      const stateIntruso = await novoState();
      const x = await s.raw('GET', `/admin/oauth/callback?code=abc123&state=${stateIntruso}`);
      expect(x.status).toBe(404);
      expect(x.headers.get('location')).toBeNull();
      expect(JSON.stringify(await x.text())).not.toContain('token');
    }
  });

  it('callback com state inválido/expirado ou code recusado pelo GitHub não emite token', async () => {
    const s = setup();
    const state = new URL((await s.raw('GET', '/admin/oauth/login')).headers.get('location')!).searchParams.get('state')!;
    expect((await s.raw('GET', '/admin/oauth/callback?code=abc&state=forjado')).status).toBe(400);
    expect((await s.raw('GET', '/admin/oauth/callback?code=abc')).status).toBe(400);
    const adm = await s.adm(); // token de ADM não é um state válido
    expect((await s.raw('GET', `/admin/oauth/callback?code=abc&state=${adm}`)).status).toBe(400);
    s.github.ok(false);
    expect((await s.raw('GET', `/admin/oauth/callback?code=abc&state=${state}`)).status).toBe(400);
    s.github.ok(true);
    s.t.now += 11 * 60_000;
    expect((await s.raw('GET', `/admin/oauth/callback?code=abc&state=${state}`)).status).toBe(400);
  });

  it('sem configuração (secrets/lista/URL do site) o login não existe: 404', async () => {
    for (const faltando of [{ GITHUB_OAUTH_CLIENT_ID: undefined }, { GITHUB_OAUTH_CLIENT_SECRET: undefined }, { ADMIN_GITHUB_LOGINS: '', ADMIN_GITHUB_IDS: '' }, { ADMIN_SITE_URL: undefined }]) {
      const s = setup(faltando);
      expect((await s.raw('GET', '/admin/oauth/login')).status).toBe(404);
      expect((await s.raw('GET', '/admin/oauth/callback?code=a&state=b')).status).toBe(404);
    }
  });

  it('CORS de /admin/*: só a origem de ADMIN_SITE_URL; outras origens (inclusive do app) não conversam', async () => {
    const s = setup();
    const ok = await s.raw('GET', '/admin/v2/eu', undefined, { origin: SITE, authorization: `Bearer ${await s.adm()}` });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('access-control-allow-origin')).toBe(SITE);
    const pre = await s.raw('OPTIONS', '/admin/v2/usuarios', undefined, { origin: SITE });
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(pre.headers.get('access-control-allow-headers')).toContain('authorization');
    for (const o of ['https://usuario.github.io', 'capacitor://localhost', 'https://malvado.exemplo']) {
      const x = await s.raw('GET', '/admin/v2/eu', undefined, { origin: o, authorization: `Bearer ${await s.adm()}` });
      expect(x.status).toBe(404);
      expect(x.headers.get('access-control-allow-origin')).toBeNull();
      expect((await s.raw('OPTIONS', '/admin/v2/usuarios', undefined, { origin: o })).headers.get('access-control-allow-origin')).toBeNull();
    }
    // o site de ADM não ganha acesso às rotas do jogo
    expect((await s.raw('GET', '/online/aviso', undefined, { origin: SITE })).status).toBe(403);
  });
});

describe('ADM v2: usuários', () => {
  it('lista paginada, busca por parte do apelido e ficha sem hash de senha nem tokens', async () => {
    const s = setup();
    const ana = await s.conta('Ana_A', { senha: 'segredo1', email: 'ana@x.com' });
    for (const a of ['Beto_B', 'Caio_C', 'Dani_D']) await s.conta(a);
    await s.req('GET', '/online/me', undefined, ana.token);
    const p1 = (await s.v2('GET', '/usuarios?limite=2')).j;
    expect(p1.usuarios).toHaveLength(2);
    expect(p1.proximo).toBeTruthy();
    const p2 = (await s.v2('GET', `/usuarios?limite=2&cursor=${p1.proximo}`)).j;
    expect(p2.usuarios).toHaveLength(2);
    expect(p2.proximo).toBeNull();
    expect([...p1.usuarios, ...p2.usuarios].map((u: any) => u.apelido).sort()).toEqual(['Ana_A', 'Beto_B', 'Caio_C', 'Dani_D']);
    expect((await s.v2('GET', '/usuarios?q=ana')).j.usuarios.map((u: any) => u.apelido)).toEqual(['Ana_A']);
    expect((await s.v2('GET', '/usuarios?q=zzz')).j.usuarios).toEqual([]);
    const ficha = (await s.v2('GET', `/usuarios/${ana.id}`)).j;
    expect(ficha).toMatchObject({ id: ana.id, apelido: 'Ana_A', email: 'ana@x.com', temSenha: true, nivel: { nivel: 1 } });
    const txt = JSON.stringify(ficha);
    for (const proibido of ['tokenHash', '"senha"', 'tokens2', ana.token.split('.')[1]]) expect(txt).not.toContain(proibido);
    const bruto = JSON.stringify(s.contas.estado(ana.id).store.get('c'));
    expect(txt).not.toContain(JSON.parse(bruto).senha);
    expect((await s.v2('GET', '/usuarios/0000000000000000')).status).toBe(404);
  });
});

describe('ADM v2: edições (cada escrita grava auditoria)', () => {
  it('moedas ± com motivo obrigatório; saldo nunca fica negativo; tudo auditado', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const base = `/usuarios/${a.id}/moedas`;
    expect((await s.v2('POST', base, { delta: 100 })).status).toBe(400); // sem motivo
    expect((await s.v2('POST', base, { delta: 100, motivo: 'a' })).status).toBe(400);
    expect((await s.v2('POST', base, { delta: 0, motivo: 'nada' })).status).toBe(400);
    expect((await s.v2('POST', base, { delta: 1.5, motivo: 'quebrado' })).status).toBe(400);
    expect((await s.v2('GET', '/auditoria')).j.registros).toHaveLength(0); // recusas não auditam
    expect((await s.v2('POST', base, { delta: 250, motivo: 'bônus de teste' })).j.saldo).toBe(250);
    expect((await s.v2('POST', base, { delta: -251, motivo: 'tirar demais' })).status).toBe(409);
    expect((await s.v2('POST', base, { delta: -50, motivo: 'correção' })).j.saldo).toBe(200);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(200);
    const h = (await s.req('GET', '/online/carteira', undefined, a.token)).j.historicoMoedas;
    expect(h[0]).toMatchObject({ delta: -50, saldo: 200 });
    expect(h[0].motivo).toBe('Ajuste da administração'); // o jogador não vê o detalhe
    expect((await s.v2('GET', `/usuarios/${a.id}/carteira`)).j.historicoMoedas[0].motivo).toContain('mateusccunha2024-ai'); // o ADM vê
    const log = await s.auditoria();
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ quem: 'mateusccunha2024-ai', acao: 'moedas:-50', em: expect.any(Number), alvo: `Ana_A (${a.id})`, antes: { moedas: 250 }, depois: { moedas: 200, motivo: 'correção' } });
    expect(log[1]).toMatchObject({ acao: 'moedas:+250', antes: { moedas: 0 }, depois: { moedas: 250 } });
  });

  it('trocas: bloquear e liberar trocas e envio de moedas, com motivo e auditoria', async () => {
    const s = setup();
    const a = await s.conta('Ana_T');
    const base = `/usuarios/${a.id}/trocas`;
    expect((await s.v2('POST', base, { bloquear: true })).status).toBe(400); // sem motivo
    expect((await s.v2('POST', base, { bloquear: 'sim', motivo: 'fraude' })).status).toBe(400);
    expect((await s.v2('POST', base, { bloquear: true, motivo: 'golpe em troca' })).j).toEqual({ bloqueado: true });
    expect((await s.v2('GET', `/usuarios/${a.id}`)).j.trocas).toMatchObject({ bloqueado: true });
    expect((await s.v2('POST', base, { bloquear: false, motivo: 'resolvido' })).j).toEqual({ bloqueado: false });
    const log = await s.auditoria();
    expect(log.map((x) => x.acao)).toEqual(['trocas:liberar', 'trocas:bloquear']);
    expect(log[1]).toMatchObject({ antes: { bloqueado: false }, depois: { bloqueado: true, motivo: 'golpe em troca' } });
  });

  it('títulos/conquistas, inventário, permissões, xp, título equipado, e-mail, senha e apelido: cada um audita', async () => {
    const s = setup();
    const a = await s.conta('Ana_A', { senha: 'segredo1', email: 'ana@x.com' });
    const u = `/usuarios/${a.id}`;
    const antes = async () => (await s.auditoria()).length;
    let n = await antes();
    const passo = async (acao: string, caminho: string, corpo: unknown, esperaStatus = 200) => {
      const r = await s.v2('POST', `${u}/${caminho}`, corpo);
      expect(r.status, `${caminho}: ${JSON.stringify(r.j)}`).toBe(esperaStatus);
      const log = await s.auditoria();
      expect(log.length, `auditoria de ${caminho}`).toBe(++n);
      expect(log[0].acao).toBe(acao);
      expect(log[0].quem).toBe('mateusccunha2024-ai');
      return { r, log: log[0] };
    };
    await passo('dados:dar:t:rei', 'dados', { item: 't:rei' });
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.dados).toEqual(['t:rei']);
    expect((await s.v2('POST', `${u}/dados`, { item: 'invalido' })).status).toBe(400);
    await passo('dados:tirar:t:rei', 'dados', { item: 't:rei', dar: false });
    await passo('inventario:dar:tab-ouro', 'inventario', { itemId: 'tab-ouro' });
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.inventario).toEqual(['tab-ouro']);
    await passo('inventario:tirar:tab-ouro', 'inventario', { itemId: 'tab-ouro', dar: false });
    const p = await passo('permissoes', 'permissoes', { permissoes: { ilimitado: true, premiumAte: s.t.now + 1000 } });
    expect(p.r.j.efetivas).toMatchObject({ ilimitado: true, premium: true });
    expect(p.log).toMatchObject({ antes: {}, depois: { ilimitado: true } });
    expect((await s.v2('POST', `${u}/permissoes`, { permissoes: { 'x y': true } })).status).toBe(400);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.permissoes).toMatchObject({ ilimitado: true, premium: true });
    await passo('xp:+150', 'xp', { delta: 150, motivo: 'evento' });
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.nivel.nivel).toBe(2);
    await passo('titulo', 'titulo', { id: 'rei-do-xadrez' });
    expect((await s.v2('POST', `${u}/titulo`, { id: 'Inválido!' })).status).toBe(400);
    expect((await s.req('GET', '/online/me', undefined, a.token)).status).toBe(200);
    const em = await passo('email', 'email', { email: 'Nova@Email.com' });
    expect(JSON.stringify(em.log)).not.toContain('ana@x.com'); // e-mail mascarado na auditoria
    expect((await s.v2('GET', `/usuarios/${a.id}`)).j.email).toBe('nova@email.com');
    expect((await s.v2('POST', `${u}/email`, { email: 'xxx' })).status).toBe(400);
    const se = await passo('senha:redefinida', 'senha', { senha: 'novissima9' });
    expect(JSON.stringify(se.log)).not.toContain('novissima9');
    expect((await s.req('POST', '/online/login', { apelido: 'Ana_A', senha: 'segredo1' })).status).toBe(401);
    expect((await s.req('POST', '/online/login', { apelido: 'Ana_A', senha: 'novissima9' })).status).toBe(200);
    expect((await s.v2('POST', `${u}/senha`, { senha: '123' })).status).toBe(400);
    // apelido: reusa a lógica de renomear e ignora a espera de 7 dias
    await passo('apelido', 'apelido', { apelido: 'Ana_Nova' });
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.apelido).toBe('Ana_Nova');
    await passo('apelido', 'apelido', { apelido: 'Ana_Outra' });
    expect((await s.v2('POST', `${u}/apelido`, { apelido: 'x' })).status).toBe(400);
    const b = await s.conta('Beto_B');
    expect((await s.v2('POST', `${u}/apelido`, { apelido: 'Beto_B' })).status).toBe(409);
    void b;
    // suspensão (vai por social/admin.ts)
    expect((await s.v2('POST', `${u}/suspensao`, { duracao: 'x' })).status).toBe(400);
    await passo('suspensao:7d', 'suspensao', { duracao: '7d', motivo: 'teste' });
    expect((await s.req('GET', '/online/social/estado', undefined, a.token)).status).toBe(403);
    expect((await s.v2('GET', `${u}`)).j.suspensa).toBe(true);
    await passo('suspensao:remover', 'suspensao', { duracao: 'remover' });
    expect((await s.req('GET', '/online/social/estado', undefined, a.token)).status).toBe(200);
  });

  it('progresso da Escola guardado: ler, substituir e apagar', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const u = `/usuarios/${a.id}`;
    expect((await s.v2('GET', `${u}/progresso`)).j.dados).toBeNull();
    const prog = JSON.stringify({ 'xt.licoes': ['a', 'b'] });
    expect((await s.v2('POST', `${u}/progresso`, { dados: 'isto não é json' })).status).toBe(400);
    expect((await s.v2('POST', `${u}/progresso`, { dados: prog })).status).toBe(200);
    expect((await s.req('GET', '/online/progresso', undefined, a.token)).j.dados).toBe(prog);
    expect((await s.v2('GET', `${u}/progresso`)).j.dados).toBe(prog);
    expect((await s.v2('POST', `${u}/progresso`, { apagar: true })).status).toBe(200);
    expect((await s.req('GET', '/online/progresso', undefined, a.token)).j.dados).toBeNull();
    const log = await s.auditoria();
    expect(log.map((x) => x.acao)).toEqual(['progresso:apagar', 'progresso:substituir']);
    expect(JSON.stringify(log)).not.toContain('xt.licoes'); // só tamanho, nunca o conteúdo
  });
});

describe('ADM v2: economia, aviso e moderação', () => {
  it('economia: lê, grava validada (inválida = 400, nada muda), restaura o padrão; o jogador vê a mudança; tudo auditado', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const e0 = (await s.v2('GET', '/economia')).j;
    expect(e0).toMatchObject({ personalizada: null, valida: true });
    expect(e0.efetiva.itens).toHaveLength(PADRAO.itens.length);
    const ruim = await s.v2('POST', '/economia', { economia: { itens: [{ id: 'x', tipo: 'tema', nome: 'X', preco: -1 }] } });
    expect(ruim.status).toBe(400);
    expect(ruim.j.erros[0]).toContain('itens');
    expect((await s.v2('POST', '/economia', {})).status).toBe(400);
    expect((s.env.KV as MemKV).m.has(CHAVE_ECONOMIA)).toBe(false);
    const nova = { itens: [{ id: 'tema-sol', tipo: 'tema', nome: 'Tema Sol', preco: 90 }], pacotes: [{ productId: 'moedas_777', nome: '777', moedas: 777 }], evento: { nome: 'Dobro de fim de semana', multiplicador: 2, ate: s.t.now + 86_400_000 } };
    expect((await s.v2('POST', '/economia', { economia: nova })).status).toBe(200);
    const loja = (await s.req('GET', '/online/loja', undefined, a.token)).j;
    expect(loja.itens).toEqual([{ id: 'tema-sol', tipo: 'tema', nome: 'Tema Sol', preco: 90, ativo: true }]);
    expect(loja.pacotes).toEqual([{ productId: 'moedas_777', nome: '777', moedas: 777 }]);
    expect(loja.evento).toMatchObject({ nome: 'Dobro de fim de semana', multiplicador: 2 });
    expect((await s.v2('GET', '/economia')).j.personalizada.itens[0].id).toBe('tema-sol');
    expect((await s.v2('POST', '/economia', { restaurar: true })).status).toBe(200);
    expect((await s.req('GET', '/online/loja', undefined, a.token)).j.itens).toHaveLength(PADRAO.itens.length);
    const log = await s.auditoria();
    expect(log.map((x) => x.acao)).toEqual(['economia:restaurar-padrao', 'economia:gravar']);
    expect(log[1]).toMatchObject({ alvo: 'economia', antes: { itens: PADRAO.itens.length }, depois: { itens: 1, pacotes: 1, evento: 'Dobro de fim de semana' } });
  });

  it('economia gravada à mão no KV com lixo: o jogo usa o padrão e o ADM vê valida:false', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ itens: 'quebrado' }));
    expect((await s.req('GET', '/online/loja', undefined, a.token)).j.itens).toHaveLength(PADRAO.itens.length);
    const e = (await s.v2('GET', '/economia')).j;
    expect(e.valida).toBe(false);
    expect(e.erros.length).toBeGreaterThan(0);
    expect(e.efetiva.itens).toHaveLength(PADRAO.itens.length);
  });

  it('aviso global: texto + validade, público em /online/aviso, some ao vencer ou ser removido', async () => {
    const s = setup();
    expect((await s.req('GET', '/online/aviso')).j).toEqual({ aviso: null });
    expect((await s.v2('POST', '/aviso', { texto: '', ate: s.t.now + 1000 })).status).toBe(400);
    expect((await s.v2('POST', '/aviso', { texto: 'Manutenção', ate: s.t.now - 1 })).status).toBe(400);
    expect((await s.v2('POST', '/aviso', { texto: 'x'.repeat(301), ate: s.t.now + 1000 })).status).toBe(400);
    const ate = s.t.now + 3600_000;
    expect((await s.v2('POST', '/aviso', { texto: 'Manutenção às 22h', ate })).status).toBe(200);
    expect((await s.req('GET', '/online/aviso')).j).toEqual({ aviso: { texto: 'Manutenção às 22h', ate } }); // sem login
    s.t.now += 3600_001;
    expect((await s.req('GET', '/online/aviso')).j).toEqual({ aviso: null });
    expect((await s.v2('POST', '/aviso', { texto: 'Novo', ate: s.t.now + 1000 })).status).toBe(200);
    expect((await s.v2('POST', '/aviso', { remover: true })).status).toBe(200);
    expect((await s.req('GET', '/online/aviso')).j).toEqual({ aviso: null });
    expect((await s.auditoria()).map((x) => x.acao)).toEqual(['aviso:remover', 'aviso:gravar', 'aviso:gravar']);
  });

  it('moderação encaminha para social/admin.ts (denúncias, suspender) e audita as escritas; o segredo antigo não vale', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    await s.conta('Beto_B');
    expect((await s.v2('GET', '/moderacao/denuncias')).j).toEqual({ denuncias: [] });
    expect((await s.req('GET', '/admin/v2/moderacao/denuncias', undefined, 'admin-secreto-123')).status).toBe(404);
    expect((await s.v2('GET', '/moderacao/conta?apelido=Ana_A')).j).toMatchObject({ apelido: 'Ana_A', suspensao: null });
    expect((await s.v2('POST', '/moderacao/suspender', { apelido: 'Ana_A', duracao: '1d', motivo: 'spam' })).j).toMatchObject({ ok: true, ate: s.t.now + 86_400_000 });
    expect((await s.req('GET', '/online/social/estado', undefined, a.token)).status).toBe(403);
    expect((await s.v2('POST', '/moderacao/suspender', { apelido: 'Fantasma', duracao: '1d', motivo: 'spam' })).status).toBe(404);
    expect((await s.v2('POST', '/moderacao/suspensao/remover', { apelido: 'Ana_A' })).status).toBe(200);
    const log = await s.auditoria();
    expect(log.map((x) => x.acao)).toEqual(['moderacao:suspensao/remover', 'moderacao:suspender']);
    expect(log[1]).toMatchObject({ alvo: 'Ana_A', depois: { apelido: 'Ana_A', duracao: '1d', motivo: 'spam', status: 200 } });
    expect((await s.v2('GET', '/moderacao/qualquer-coisa')).status).toBe(404);
  });

  it('auditoria: mais nova primeiro, paginada por cursor', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    for (let i = 1; i <= 5; i++) {
      s.t.now += 1000;
      expect((await s.v2('POST', `/usuarios/${a.id}/moedas`, { delta: i, motivo: `lote ${i}` })).status).toBe(200);
    }
    const p1 = (await s.v2('GET', '/auditoria?limite=3')).j;
    expect(p1.registros.map((r: any) => r.acao)).toEqual(['moedas:+5', 'moedas:+4', 'moedas:+3']);
    expect(p1.proximo).toBeTruthy();
    const p2 = (await s.v2('GET', `/auditoria?limite=3&cursor=${p1.proximo}`)).j;
    expect(p2.registros.map((r: any) => r.acao)).toEqual(['moedas:+2', 'moedas:+1']);
    expect(p2.proximo).toBeNull();
  });
});

describe('backup continua só com o ADMIN_SECRET', () => {
  it('/online/admin/backup/* aceita o segredo e recusa o JWT de ADM; ADM pela conta/segredo em outras rotas = 404', async () => {
    const s = setup();
    expect((await s.req('GET', '/online/admin/backup/kv', undefined, 'admin-secreto-123')).status).toBe(200);
    expect((await s.req('GET', '/online/admin/backup/kv', undefined, await s.adm())).status).toBe(404);
    expect((await s.req('GET', '/online/admin/denuncias', undefined, 'admin-secreto-123')).status).toBe(404);
  });
});

describe('ADM v2: leitura de dado pessoal fica na auditoria', () => {
  it('ficha, carteira, progresso e consulta de conta: um registro por ADM + alvo + tipo por hora', async () => {
    const s = setup();
    const a = await s.conta('Leo_L');
    const u = `/usuarios/${a.id}`;
    expect((await s.v2('GET', u)).status).toBe(200);
    expect((await s.v2('GET', u)).status).toBe(200); // recarregar a ficha não duplica
    await s.v2('GET', `${u}/carteira`);
    await s.v2('GET', `${u}/progresso`);
    await s.v2('GET', '/moderacao/conta?apelido=Leo_L');
    let lidos = (await s.auditoriaTudo()).filter((x) => String(x.acao).startsWith('ler:'));
    expect(lidos.map((x) => x.acao).sort()).toEqual(['ler:carteira', 'ler:ficha', 'ler:moderacao:conta', 'ler:progresso']);
    expect(lidos.every((x) => x.quem === 'mateusccunha2024-ai')).toBe(true);
    expect(lidos.find((x) => x.acao === 'ler:ficha')).toMatchObject({ alvo: 'Leo_L' });
    s.t.now += 3_600_000; // na hora seguinte, registra de novo
    await s.v2('GET', u);
    lidos = (await s.auditoriaTudo()).filter((x) => x.acao === 'ler:ficha');
    expect(lidos).toHaveLength(2);
  });
});

describe('ADM v2: retenção (métricas anônimas)', () => {
  it('só o ADM lê; sem banco devolve painel vazio', async () => {
    const s = setup();
    expect((await s.req('GET', '/admin/v2/metricas')).status).toBe(404);
    const r = await s.v2('GET', '/metricas?semanas=4');
    expect(r.status).toBe(200);
    expect(r.j.banco).toBe(false);
    expect(r.j.coortes).toEqual([]);
    expect(r.j.vitoria.medianaAte).toBeNull();
  });
});

describe('ADM v2: ligas semanais', () => {
  it('vê divisões e grupos, ajusta divisão/escudos e tira trapaceiro do grupo da semana (tudo auditado)', async () => {
    const s = setup();
    s.env.RANKING = new MemDO((st) => new Ranking(st, s.env));
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    for (const c of [a, b]) await s.req('POST', '/online/social/idade', { maior13: true }, c.token);
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'licao', n: 1 }, a.token)).status).toBe(200);
    expect((await s.req('POST', '/online/missoes/progresso', { tipo: 'botv', n: 1 }, b.token)).status).toBe(200);

    expect((await s.req('GET', '/admin/v2/ligas')).status).toBe(404); // sem token de ADM
    const resumo = (await s.v2('GET', '/ligas')).j;
    expect(resumo.divisoes[0]).toMatchObject({ nome: 'Peão', grupos: 1, jogadores: 2 });
    expect(resumo.grupos).toEqual([]);
    const peao = (await s.v2('GET', '/ligas?div=0')).j;
    expect(peao.grupos[0].linhas.map((x: any) => [x.pos, x.apelido, x.pontos])).toEqual([[1, 'Ana_A', 15], [2, 'Beto_B', 10]]);
    expect(peao.grupos[0].linhas[0].id).toBe(a.id);
    expect((await s.v2('GET', '/ligas?div=9')).status).toBe(400);

    const u = `/usuarios/${b.id}/liga`;
    expect((await s.v2('GET', u)).j).toMatchObject({ div: 0, nome: 'Peão', escudos: 0, grupo: '0:0' });
    expect((await s.v2('POST', u, { div: 2, motivo: 'teste' })).status).toBe(409); // em grupo: tira antes
    expect((await s.v2('POST', u, { escudos: 5, motivo: 'teste' })).status).toBe(400);
    expect((await s.v2('POST', u, {})).status).toBe(400);
    expect((await s.v2('POST', u, { escudos: 1 })).status).toBe(400); // sem motivo
    expect((await s.v2('GET', '/ligas?div=abc')).status).toBe(400);
    expect((await s.v2('POST', u, { tirarDoGrupo: true, motivo: 'trapaça confirmada' })).j).toMatchObject({ antes: { grupo: '0:0' }, depois: { grupo: null } });
    expect((await s.v2('POST', u, { tirarDoGrupo: true, motivo: 'trapaça confirmada' })).status).toBe(409);
    // pontuar de novo na mesma semana não devolve ao grupo
    await s.req('POST', '/online/missoes/progresso', { tipo: 'licao', n: 1 }, b.token);
    expect((await s.v2('GET', '/ligas?div=0')).j.grupos[0].linhas.map((x: any) => x.apelido)).toEqual(['Ana_A']);
    expect((await s.v2('POST', u, { div: 2, escudos: 1, motivo: 'falha no app' })).j).toMatchObject({ antes: { div: 0, escudos: 0 }, depois: { div: 2, escudos: 1, grupo: null } });
    expect((await s.v2('GET', u)).j).toMatchObject({ div: 2, nome: 'Bispo', escudos: 1, melhor: 2 });

    const log = await s.auditoria();
    expect(log.map((x) => x.acao).slice(0, 2)).toEqual(['liga:ajustar', 'liga:tirar-do-grupo']);
    expect(log[0]).toMatchObject({ alvo: `Beto_B (${b.id})`, antes: { div: 0 }, depois: { div: 2, motivo: 'falha no app' } });
  });
  it('sem o Durable Object de ranking: 503', async () => {
    const s = setup();
    s.env.RANKING = undefined;
    expect((await s.v2('GET', '/ligas')).status).toBe(503);
  });
});

describe('ADM v2: moedas em massa', () => {
  it('simula, credita com motivo, não repete o mesmo lote e audita cada conta', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const sim = (await s.v2('POST', '/massa/moedas', { apelidos: ['ana_a', 'Beto_B', 'Fantasma', 'ANA_A'], simular: true })).j;
    expect(sim.resultados).toEqual([
      { apelido: 'Ana_A', id: a.id, estado: 'encontrado' },
      { apelido: 'Beto_B', id: b.id, estado: 'encontrado' },
      { apelido: 'Fantasma', estado: 'nao_encontrado' },
    ]);
    expect(await s.auditoria()).toHaveLength(0); // simular não mexe em nada
    const corpo = { apelidos: ['Ana_A', 'Beto_B'], delta: 50, motivo: 'falha do app no domingo', lote: 'lote-teste-1' };
    expect((await s.v2('POST', '/massa/moedas', corpo)).j.resultados.map((x: any) => [x.apelido, x.estado, x.saldo])).toEqual([['Ana_A', 'ok', 50], ['Beto_B', 'ok', 50]]);
    expect((await s.v2('POST', '/massa/moedas', corpo)).j.resultados.map((x: any) => x.estado)).toEqual(['ja_feito', 'ja_feito']);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(50);
    const log = await s.auditoria();
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ acao: 'moedas:+50', depois: { moedas: 50, lote: 'lote-teste-1' } });
    // validações
    for (const ruim of [
      { ...corpo, delta: -5 }, { ...corpo, delta: 100_001 }, { ...corpo, motivo: 'x' }, { ...corpo, lote: 'x' }, { ...corpo, apelidos: [] },
      { ...corpo, apelidos: Array.from({ length: 11 }, (_, i) => `ap${i}`) },
    ]) expect((await s.v2('POST', '/massa/moedas', ruim)).status).toBe(400);
  });
});
