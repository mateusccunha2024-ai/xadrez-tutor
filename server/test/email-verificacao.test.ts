import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

/** Cadastro com e-mail exige o código de 6 dígitos enviado pelo Brevo. */
function setup(ligado = true) {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', ...(ligado ? { BREVO_API_KEY: 'xkeysib-teste', EMAIL_REMETENTE: 'dono@gmail.com' } : {}) });
  const enviados: { para: string; codigo: string }[] = [];
  const { deps } = mkDeps((url, init) => {
    if (url === 'https://api.brevo.com/v3/smtp/email') {
      const b = JSON.parse(String(init?.body));
      enviados.push({ para: b.to[0].email, codigo: /(\d{6})/.exec(b.subject)![1] });
      return jsonRes({ messageId: 'x' }, 201);
    }
    return jsonRes({}, 500);
  }, () => m.t.now);
  let n = 0;
  const req = async (path: string, body: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.7.0.${++n % 250}` };
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  return { req, enviados };
}

describe('verificação de e-mail no cadastro', () => {
  it('sem código (ou código errado) não cria; com o código do e-mail cria', async () => {
    const { req, enviados } = setup();
    const r = await req('/online/email/codigo', { email: 'Ana@X.com' });
    expect(r.j).toMatchObject({ exige: true, ok: true });
    expect(enviados[0].para).toBe('ana@x.com');
    expect((await req('/online/conta', { apelido: 'Ana1', senha: 'segredo1', email: 'ana@x.com' })).j.codigo).toBe('codigo_invalido');
    const errado = enviados[0].codigo === '000000' ? '111111' : '000000';
    expect((await req('/online/conta', { apelido: 'Ana1', senha: 'segredo1', email: 'ana@x.com', codigo: errado })).status).toBe(400);
    const ok = await req('/online/conta', { apelido: 'Ana1', senha: 'segredo1', email: 'ana@x.com', codigo: enviados[0].codigo });
    expect(ok.status).toBe(201);
    // o código só vale uma vez
    expect((await req('/online/conta', { apelido: 'Ana2', senha: 'segredo1', email: 'ana@x.com', codigo: enviados[0].codigo })).status).toBe(400);
  });

  it('5 tentativas erradas queimam o código', async () => {
    const { req, enviados } = setup();
    await req('/online/email/codigo', { email: 'bia@x.com' });
    const certo = enviados[0].codigo;
    const errado = certo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await req('/online/conta', { apelido: 'Bia1', senha: 'segredo1', email: 'bia@x.com', codigo: errado });
    expect((await req('/online/conta', { apelido: 'Bia1', senha: 'segredo1', email: 'bia@x.com', codigo: certo })).status).toBe(400);
  });

  it('sem Brevo configurado, segue sem exigir (não quebra o cadastro)', async () => {
    const { req } = setup(false);
    expect((await req('/online/email/codigo', { email: 'ana@x.com' })).j).toEqual({ exige: false });
    expect((await req('/online/conta', { apelido: 'Ana1', senha: 'segredo1', email: 'ana@x.com' })).status).toBe(201);
  });
});
