import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline, tokenAdm, type MemKV } from './helpers';


function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', ONLINE_CONTAS_POR_HORA: '100', ADMIN_GITHUB_LOGINS: 'Mateusccunha2024-AI', ADMIN_GITHUB_IDS: '4242' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers: { 'cf-connecting-ip': `10.8.0.${++n % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const v2 = async (metodo: string, path: string, body?: unknown) => { m.t.now += 1; return req(metodo, `/admin/v2${path}`, body, await tokenAdm(m.env, m.t.now, 'mateusccunha2024-ai', 4242)); };
  const conta = async (apelido: string) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    return r.j as { id: string; token: string; apelido: string };
  };
  const auditoria = async () => (await v2('GET', '/auditoria')).j.registros.filter((x: any) => !String(x.acao).startsWith('ler:'));
  return { ...m, req, v2, conta, auditoria };
}

describe('ADM: dar baús, banir e excluir', () => {
  it('rotas novas exigem JWT de ADM (404 sem ele, mesmo com token de jogador) e nada muda', async () => {
    const s = setup();
    const ana = await s.conta('Ana_A');
    for (const t of [undefined, ana.token]) {
      expect((await s.req('POST', '/admin/v2/baus/dar', { ids: [ana.id], bau: 'real', qtd: 1 }, t)).status).toBe(404);
      expect((await s.req('POST', `/admin/v2/usuarios/${ana.id}/excluir`, { confirmar: 'Ana_A', motivo: 'teste' }, t)).status).toBe(404);
      expect((await s.req('POST', `/admin/v2/usuarios/${ana.id}/suspensao`, { duracao: '1d', motivo: 'teste' }, t)).status).toBe(404);
    }
    expect((await s.req('GET', '/online/me', undefined, ana.token)).j.presente).toBeUndefined();
  });

  it('dá baús a vários, fora do limite diário, avisa em /online/me e registra', async () => {
    const s = setup();
    const ana = await s.conta('Ana_A');
    const bia = await s.conta('Bia_B');
    const r = await s.v2('POST', '/baus/dar', { ids: [ana.id, bia.id, '0123456789abcdef'], bau: 'real', qtd: 5, motivo: 'evento' });
    expect(r.j.resultados.map((x: any) => x.estado)).toEqual(['ok', 'ok', 'nao_encontrado']);
    expect((await s.req('GET', '/online/carteira', undefined, ana.token)).j.baus).toMatchObject({ real: 5, gratisHoje: 0 });
    expect((await s.req('GET', '/online/me', undefined, ana.token)).j.presente).toMatchObject({ bau: 'real', qtd: 5 });
    expect((await s.auditoria())[0]).toMatchObject({ acao: 'baus:+5:real', depois: { motivo: 'evento' } });
    for (const corpo of [{ ids: [], bau: 'real', qtd: 1 }, { ids: [ana.id], bau: 'ouro', qtd: 1 }, { ids: [ana.id], bau: 'real', qtd: 0 }, { ids: [ana.id], bau: 'real', qtd: 11 }]) {
      expect((await s.v2('POST', '/baus/dar', corpo)).status).toBe(400);
    }
  });

  it('banido: motivo obrigatório, sem fila, chat nem ranking; vê motivo e prazo; desban devolve o acesso', async () => {
    const s = setup();
    const ana = await s.conta('Ana_A');
    expect((await s.v2('POST', `/usuarios/${ana.id}/suspensao`, { duracao: '30d' })).status).toBe(400);
    expect((await s.v2('POST', `/usuarios/${ana.id}/suspensao`, { duracao: '30d', motivo: 'trapaça' })).status).toBe(200);
    const ate = s.t.now + 30 * 86_400_000;
    for (const [metodo, path, body] of [['POST', '/online/fila', { ritmo: '5+0' }], ['GET', '/online/social/estado'], ['GET', '/online/social/conversas'], ['GET', '/online/ranking?cat=geral&periodo=semana']] as const) {
      const r = await s.req(metodo, path, body, ana.token);
      expect([path, r.status, r.j.codigo]).toEqual([path, 403, 'conta_suspensa']);
      expect(r.j).toMatchObject({ motivo: 'trapaça', ate });
    }
    expect((await s.req('GET', '/online/me', undefined, ana.token)).j.suspensao).toMatchObject({ motivo: 'trapaça', ate });
    await s.v2('POST', `/usuarios/${ana.id}/suspensao`, { duracao: 'remover' });
    expect((await s.req('GET', '/online/social/estado', undefined, ana.token)).status).toBe(200);
  });

  it('excluir: exige o apelido exato e motivo; apaga conta, índices e amizade, e anonimiza o chat', async () => {
    const s = setup();
    const ana = await s.conta('Ana_A');
    const bia = await s.conta('Bia_B');
    for (const x of [ana, bia]) await s.req('POST', '/online/social/idade', { maior13: true }, x.token);
    await s.req('POST', '/online/social/amigos/pedir', { codigo: 'Bia_B' }, ana.token);
    const ac = await s.req('POST', '/online/social/amigos/aceitar', { id: ana.id }, bia.token);
    expect(ac.status).toBe(200);
    const cv = (await s.req('POST', '/online/social/conversas/dm', { id: bia.id }, ana.token)).j.conversa.id as string;
    await s.req('POST', `/online/social/conversa/${cv}/mensagem`, { texto: 'meu telefone é 9999' }, ana.token);

    expect((await s.v2('POST', `/usuarios/${ana.id}/excluir`, { confirmar: 'ana_a', motivo: 'pedido LGPD' })).status).toBe(400);
    expect((await s.v2('POST', `/usuarios/${ana.id}/excluir`, { confirmar: 'Ana_A' })).status).toBe(400);
    expect((await s.v2('POST', `/usuarios/${ana.id}/excluir`, { confirmar: 'Ana_A', motivo: 'pedido LGPD' })).status).toBe(200);

    expect((await s.req('GET', '/online/me', undefined, ana.token)).status).toBe(401);
    expect(await (s.env.KV as MemKV).get(`ativ:${ana.id}`)).toBeNull();
    expect((await s.req('GET', '/online/social/estado', undefined, bia.token)).j.amigos).toEqual([]);
    const chat = await s.req('GET', `/online/social/conversa/${cv}/mensagens`, undefined, bia.token);
    expect(JSON.stringify(chat.j)).not.toMatch(/9999|Ana_A/);
    const log = await s.auditoria();
    expect(log[0]).toMatchObject({ acao: 'conta:excluir', depois: { motivo: 'pedido LGPD' } });
    expect(JSON.stringify(log[0])).not.toContain('Ana_A');
    // o apelido fica livre e a conta nova nasce vazia
    const nova = await s.conta('Ana_A');
    await s.req('POST', '/online/social/idade', { maior13: true }, nova.token);
    expect((await s.req('GET', '/online/social/conversas', undefined, nova.token)).j.conversas).toEqual([]);
  });
});
