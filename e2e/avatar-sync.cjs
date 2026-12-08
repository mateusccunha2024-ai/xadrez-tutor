// E2E da sincronização e exibição de foto de perfil (AvatarWatcher + ranking). Uso: node e2e/avatar-sync.cjs
// Sobe o vite (dev) e usa o Playwright já instalado; o servidor online é falso (page.route).
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4183;
const BASE = `http://localhost:${PORT}/`;
const FAKE = 'https://fake.online.test';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
function assert(c, msg) { if (!c) throw new Error(msg); }

// JPEG 1x1 válido (gerado por canvas.toDataURL('image/jpeg')).
let JPEG = '';

function ping() {
  return new Promise((res) => {
    const q = http.get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
    q.on('error', () => res(false));
    q.setTimeout(1000, () => { q.destroy(); res(false); });
  });
}
async function startServer() {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
  for (let i = 0; i < 80; i++) { if (await ping()) return child; await sleep(500); }
  stopServer(child);
  throw new Error('vite não subiu na porta ' + PORT);
}
function stopServer(c) { try { process.kill(-c.pid, 'SIGTERM'); } catch { /* já saiu */ } }

let browser;
let errors = [];

/** Contexto com conta online, servidor falso e storage inicial. `server(u, q)` devolve o corpo JSON (ou undefined → {}). */
async function newCtx(storage, server) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await ctx.addInitScript(({ st, fake }) => {
    if (sessionStorage.getItem('e2e.init')) return; // só na primeira carga; recargas mantêm o que o app gravou
    sessionStorage.setItem('e2e.init', '1');
    localStorage.clear();
    localStorage.setItem('xt.settings', JSON.stringify({ onboarded: true }));
    localStorage.setItem('xt.online.url', fake);
    localStorage.setItem('xt.online.conta', JSON.stringify({ id: 'a1b2c3d4e5f60718', token: 'tok1', apelido: 'Tester', rating: 1500 }));
    for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v);
  }, { st: storage, fake: FAKE });
  const reqs = [];
  await ctx.route((url) => url.hostname !== 'localhost', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await ctx.route(FAKE + '/**', async (r) => {
    const q = r.request();
    const u = new URL(q.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    reqs.push({ m: q.method(), p: u.pathname, body: q.postData() });
    const body = (await server(u, q)) ?? {};
    return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return { ctx, page, reqs };
}
const postsFoto = (reqs) => reqs.filter((r) => r.m === 'POST' && r.p === '/online/avatar');

const scenarios = [];
const scenario = (name, fn) => scenarios.push({ name, fn });

scenario('1+2. Foto local sobe quando o servidor não tem; recarregar com f:x não reenvia', async () => {
  let meAvatar = null;
  const { ctx, page, reqs } = await newCtx({ 'xt.perfil.avatar': 'f:' + JPEG }, (u, q) => {
    if (u.pathname === '/online/me') return { id: 'a1b2c3d4e5f60718', apelido: 'Tester', rating: 1500, avatar: meAvatar };
    if (u.pathname === '/online/avatar' && q.method() === 'POST') return { avatar: 'f:x' };
  });
  try {
    await page.goto(BASE + '#/');
    for (let i = 0; i < 40 && !postsFoto(reqs).length; i++) await sleep(200);
    const p = postsFoto(reqs);
    assert(p.length === 1, `esperava 1 POST /online/avatar, veio ${p.length} (reqs: ${reqs.map((r) => r.m + ' ' + r.p).join(', ')})`);
    const corpo = JSON.parse(p[0].body);
    assert(typeof corpo.foto === 'string' && corpo.foto === JPEG.slice(JPEG.indexOf(',') + 1), 'corpo do POST sem {foto} em base64 puro');
    await page.waitForFunction(() => !!localStorage.getItem('xt.perfil.avatar.sync'), null, { timeout: 5000 })
      .catch(() => { throw new Error('xt.perfil.avatar.sync não foi gravado'); });

    // 2) recarrega: o servidor já tem 'f:x' e a marca bate → nenhum POST novo
    meAvatar = 'f:x';
    const antes = reqs.length;
    await page.reload();
    for (let i = 0; i < 40 && !reqs.slice(antes).some((r) => r.p === '/online/me'); i++) await sleep(200);
    assert(reqs.slice(antes).some((r) => r.p === '/online/me'), 'AvatarWatcher não chamou /online/me após recarregar');
    await sleep(2500);
    const novos = postsFoto(reqs.slice(antes));
    assert(novos.length === 0, `após recarregar houve ${novos.length} POST /online/avatar indevido(s)`);
  } finally { await ctx.close(); }
});

scenario('3. Menor de 13 (idade "0"): foto nunca sobe', async () => {
  const { ctx, page, reqs } = await newCtx({ 'xt.perfil.avatar': 'f:' + JPEG, 'xt.social.maior13': '0' }, (u) => {
    if (u.pathname === '/online/me') return { id: 'a1b2c3d4e5f60718', apelido: 'Tester', rating: 1500, avatar: null };
  });
  try {
    await page.goto(BASE + '#/');
    for (let i = 0; i < 40 && !reqs.some((r) => r.p === '/online/me'); i++) await sleep(200);
    assert(reqs.some((r) => r.p === '/online/me'), 'AvatarWatcher não chamou /online/me');
    await sleep(3000);
    assert(postsFoto(reqs).length === 0, 'POST /online/avatar enviado para menor de 13');
    const sync = await page.evaluate(() => localStorage.getItem('xt.perfil.avatar.sync'));
    assert(sync === null, 'marca de sync gravada para menor de 13');
  } finally { await ctx.close(); }
});

scenario('4. Ranking mostra a foto de outra conta (f:abc → GET /online/avatar/<id>)', async () => {
  const outro = '0123456789abcdef';
  const fotoB64 = JPEG.slice(JPEG.indexOf(',') + 1);
  const { ctx, page, reqs } = await newCtx({}, (u) => {
    if (u.pathname === '/online/me') return { id: 'a1b2c3d4e5f60718', apelido: 'Tester', rating: 1500 };
    if (u.pathname === '/online/ranking') {
      return {
        cat: u.searchParams.get('cat') || 'jogador', periodo: u.searchParams.get('periodo') || 'semana', total: 2, semana: '2026-12-07',
        top: [
          { pos: 1, apelido: 'Fulano', avatar: 'f:abc', id: outro, valor: 40 },
          { pos: 2, apelido: 'Tester', valor: 10, eu: true },
        ],
        perto: [], eu: { pos: 2, valor: 10, faltaParaSubir: 30 },
        voce: { aparece: true, escolha: true, maior13: true, ocultoAdm: false },
      };
    }
    if (u.pathname === '/online/ranking/liga') return undefined;
    if (u.pathname === `/online/avatar/${outro}`) return { foto: fotoB64, mime: 'image/jpeg' };
  });
  try {
    await page.goto(BASE + '#/rankings');
    await page.getByText('Fulano').first().waitFor();
    const ok = await page.waitForFunction(() => [...document.querySelectorAll('.so__av')].some((e) => /url\("?data:image/.test(getComputedStyle(e).backgroundImage)), null, { timeout: 8000 })
      .then(() => true).catch(() => false);
    const pediu = reqs.some((r) => r.m === 'GET' && r.p === `/online/avatar/${outro}`);
    assert(pediu, 'não pediu GET /online/avatar/<id> da foto');
    assert(ok, 'nenhum .so__av com background-image data:image');
  } finally { await ctx.close(); }
});

(async () => {
  let server; const failed = [];
  try {
    server = await startServer();
    browser = await chromium.launch();
    const p0 = await browser.newPage();
    JPEG = await p0.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 2, 2); return c.toDataURL('image/jpeg', 0.8); });
    await p0.close();
    assert(JPEG.startsWith('data:image/jpeg;base64,'), 'não gerou JPEG');
    for (const s of scenarios) {
      errors = [];
      const t0 = Date.now();
      let err = null;
      try { await s.fn(); } catch (e) { err = e; }
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      const uniq = [...new Set(errors)];
      if (err || uniq.length) {
        failed.push(s.name);
        log(`FALHOU  ${s.name} (${secs}s)`);
        if (err) log('   ' + String(err.message).split('\n').slice(0, 6).join('\n   '));
        uniq.forEach((e) => log('   [erro do navegador] ' + e));
      } else log(`PASSOU  ${s.name} (${secs}s)`);
    }
  } catch (e) {
    log('ERRO NA INFRAESTRUTURA: ' + e.message);
    failed.push('infra');
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) stopServer(server);
  }
  if (failed.length) { log(`\nE2E FALHOU: ${failed.join(' | ')}`); process.exit(1); }
  log('\nE2E OK: todos os cenários passaram.');
})();
