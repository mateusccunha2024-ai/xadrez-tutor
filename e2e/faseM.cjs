// E2E básico da Fase M (Escola, Loja, ADM) com servidor falso, mais o app rodando sob o CSP de public/_headers.
// Uso: npm run e2e:faseM  (usa o Playwright do ambiente; E2E_SKIP_BUILD=1 reaproveita dist/ e admin/dist/)
const { spawn, spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const APP = 'http://localhost:4176/';
const ADM = 'http://localhost:4177/';
const API = 'https://fake.workers.dev'; // dentro do connect-src do CSP
const ADM_API = 'https://fake.adm.test';
const win = process.platform === 'win32';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error(m); };
const CSP = /Content-Security-Policy:\s*(.+)/.exec(readFileSync(path.join(ROOT, 'public/_headers'), 'utf8'))[1].trim();

const npm = (script, env) => {
  const r = spawnSync('npm', ['run', script], { cwd: ROOT, stdio: 'ignore', shell: win, env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`npm run ${script} falhou`);
};
const preview = (args) => spawn('npx', ['vite', 'preview', ...args, '--strictPort'], { cwd: ROOT, stdio: 'ignore', shell: win, detached: !win });
const parar = (p) => {
  if (win) spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
  else { try { process.kill(-p.pid, 'SIGTERM'); } catch { /* já saiu */ } }
};
async function esperar(url) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* subindo */ }
    await sleep(500);
  }
  throw new Error(`sem resposta em ${url}`);
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const rota = (ctx, base, responder) => ctx.route(`${base}/**`, (r) => {
  const q = r.request();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
  const [status, corpo] = responder(q.method(), new URL(q.url()).pathname);
  return r.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(corpo) });
});

/** Economia falsa: o saldo muda como no servidor de verdade (baú soma, compra desconta). */
function economiaFalsa(chamadas) {
  const est = { moedas: 500, xp: 40, bau: false, inventario: [] };
  const nivel = () => ({ nivel: 1, xp: est.xp, xpNoNivel: est.xp, xpDoNivel: 100, xpProximo: 100, faltam: 100 - est.xp });
  const missoes = () => ({ dia: '2026-12-14', semana: '2026-W51', semanais: [], diarias: [
    { id: 'd1', texto: 'Resolva 3 puzzles', evento: 'puzzle', meta: 3, progresso: 3, resgatada: false, pronta: true, recompensa: { moedas: 30, xp: 10 } },
  ] });
  return (metodo, p) => {
    chamadas.push(`${metodo} ${p}`);
    if (p === '/online/me') return [200, { id: 'u1', apelido: 'Tester', rating: 1500, partidas: 0, historico: [], bloqueados: [], temSenha: false, admin: null, dados: [] }];
    if (p === '/online/carteira') return [200, { moedas: est.moedas, moedasGanhas: est.moedas, xp: est.xp, nivel: nivel(), inventario: est.inventario, missoes: missoes(), evento: null, historicoMoedas: [], bau: { abertoHoje: est.bau }, baus: { madeira: 0, real: 0, semEpico: 0, vitorias: 0, gratisHoje: 0 } }];
    if (p === '/online/bau') { est.bau = true; est.moedas += 25; est.xp += 10; return [200, { ok: true, ganhou: { moedas: 25, xp: 10, raridade: 'comum' }, saldo: est.moedas, xp: est.xp, nivel: nivel() }]; }
    if (p === '/online/loja') return [200, { itens: [{ id: 'tema-aurora', tipo: 'tema', nome: 'Tema Aurora', preco: 300 }], pacotes: [], evento: null }];
    if (p === '/online/loja/comprar') { est.moedas -= 300; est.inventario.push('tema-aurora'); return [200, { ok: true, itemId: 'tema-aurora', preco: 300, saldo: est.moedas, jaTinha: false, inventario: est.inventario }]; }
    return [200, { ok: true }];
  };
}

const cenarios = [];
const cenario = (nome, fn) => cenarios.push({ nome, fn });

async function app(browser, erros, { conta = true, csp = false } = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  const chamadas = [];
  await ctx.addInitScript(([comConta, api]) => {
    localStorage.setItem('xt.settings', JSON.stringify({ onboarded: true }));
    if (comConta) {
      localStorage.setItem('xt.online.url', api);
      localStorage.setItem('xt.online.conta', JSON.stringify({ id: 'u1', token: 'tok1', apelido: 'Tester', rating: 1500 }));
    }
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`));
  }, [conta, API]);
  if (csp) await ctx.route(`${APP}**`, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } }); });
  await ctx.route('https://github.com/**', (r) => r.fulfill({ status: 404, headers: CORS, body: '' }));
  if (conta) await rota(ctx, API, economiaFalsa(chamadas));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push(e.message));
  // o 404 do update.json é proposital; o resto é erro de verdade
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  return { ctx, page, chamadas, ir: (h) => page.goto(`${APP}#${h}`) };
}

cenario('M1. Escola: baú diário e resgate de missão', async (browser, erros) => {
  const { ctx, page, chamadas, ir } = await app(browser, erros);
  try {
    await ir('/train?aba=escola');
    await page.getByText('Meu progresso', { exact: true }).click();
    await page.getByText('Resolva 3 puzzles').first().waitFor({ state: 'attached' });
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); // seções recolhidas
    await page.locator('.jx-missao__btn:not([disabled])').first().click();
    await sleep(1500);
    assert(chamadas.includes('POST /online/missoes/resgatar'), 'resgate não chamou o servidor');
    const bau = page.getByRole('button', { name: 'Abrir o baú grátis de hoje' });
    await bau.click();
    await page.getByText(/você ganhou 25 moedas e 10 XP/).first().waitFor({ state: 'attached' });
    assert(chamadas.includes('POST /online/bau'), 'baú não chamou o servidor');
  } finally { await ctx.close(); }
});

cenario('M2. Loja: sem conta só olha; com conta compra com confirmação', async (browser, erros) => {
  const sem = await app(browser, erros, { conta: false });
  try {
    await sem.ir('/loja');
    await sem.page.getByText('Entre na conta para comprar').waitFor();
    assert(await sem.page.getByRole('button', { name: /^Comprar .* por/ }).count() === 0, 'comprou sem conta');
  } finally { await sem.ctx.close(); }
  const { ctx, page, chamadas, ir } = await app(browser, erros);
  try {
    await ir('/loja');
    await page.getByRole('button', { name: 'Comprar Aurora por 300 moedas' }).click();
    assert(!chamadas.includes('POST /online/loja/comprar'), 'comprou sem confirmar');
    await page.getByRole('button', { name: 'Comprar por 300 moedas' }).click();
    await page.getByRole('button', { name: 'Comprar por 300 moedas' }).waitFor({ state: 'detached' });
    assert(chamadas.includes('POST /online/loja/comprar'), 'compra não chamou o servidor');
  } finally { await ctx.close(); }
});

cenario('M3. ADM: sem token pede login; com token lista os usuários', async (browser, erros) => {
  const ctx = await browser.newContext();
  const chamadas = [];
  await rota(ctx, ADM_API, (metodo, p) => {
    chamadas.push(`${metodo} ${p}`);
    return [200, { login: 'dono', usuarios: [{ id: 'u1', apelido: 'Beto', rating: 1500 }], proximo: null }];
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push(e.message));
  try {
    await page.goto(ADM);
    await page.getByText(/GitHub/).first().waitFor();
    assert(chamadas.length === 0, 'chamou o ADM sem token');
    const token = `a.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url')}.c`;
    await page.goto('about:blank');
    await page.goto(`${ADM}#token=${token}`);
    await page.getByRole('link', { name: 'Beto' }).waitFor();
    assert(!page.url().includes('token='), 'token ficou na URL');
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.getByText(/GitHub/).first().waitFor();
  } finally { await ctx.close(); }
});

cenario('CSP. App sob o Content-Security-Policy: motor responde e telas abrem sem bloqueio', async (browser, erros) => {
  const { ctx, page, ir } = await app(browser, erros, { csp: true });
  try {
    await ir('/play');
    await page.getByRole('radio', { name: 'Pretas' }).click();
    await page.getByRole('button', { name: 'Começar a partida' }).click();
    // jogando de pretas, o primeiro lance só aparece se o Stockfish rodou
    await page.waitForFunction(() => /brancas jogaram/.test(document.querySelector('details.textmoves p')?.textContent || ''), null, { timeout: 60000 });
    for (const h of ['/train', '/loja', '/colecao', '/profile', '/']) { await ir(h); await sleep(1500); }
  } finally { await ctx.close(); }
});

(async () => {
  const servidores = [];
  let browser;
  const falhas = [];
  try {
    if (process.env.E2E_SKIP_BUILD !== '1') { npm('build'); npm('admin:build', { VITE_API_URL: ADM_API }); }
    servidores.push(preview(['--port', '4176']), preview(['--config', 'admin/vite.config.ts', '--port', '4177']));
    await Promise.all([esperar(APP), esperar(ADM)]);
    browser = await chromium.launch();
    for (const c of cenarios) {
      const erros = [];
      let falha = null;
      try { await c.fn(browser, erros); } catch (e) { falha = e; }
      if (falha || erros.length) {
        falhas.push(c.nome);
        console.log(`FALHOU  ${c.nome}`);
        if (falha) console.log('   ' + String(falha.message).split('\n').slice(0, 5).join('\n   '));
        [...new Set(erros)].forEach((e) => console.log('   [navegador] ' + e.slice(0, 200)));
      } else console.log(`PASSOU  ${c.nome}`);
    }
  } catch (e) {
    console.log('ERRO NA INFRAESTRUTURA: ' + e.message);
    falhas.push('infra');
  } finally {
    await browser?.close().catch(() => {});
    servidores.forEach(parar);
  }
  console.log(falhas.length ? `\nE2E FALHOU: ${falhas.length}` : '\nE2E OK: todos os cenários passaram.');
  process.exit(falhas.length ? 1 : 0);
})();
