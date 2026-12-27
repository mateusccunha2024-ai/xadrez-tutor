// Bateria E2E do Metchess. Uso: npm run e2e
// Usa o Playwright já instalado no ambiente (require('playwright')); sem dependência nova.
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4174;
const BASE = `http://localhost:${PORT}/`;
const SKIP_BUILD = process.env.E2E_SKIP_BUILD === '1';
const ONLY = process.env.E2E_ONLY ? process.env.E2E_ONLY.split(',') : null;

const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function build() {
  log('> npm run build (VITE_VERSION_CODE=5, VITE_VERSION_NAME=0.1.5)');
  const r = spawnSync('npm', ['run', 'build'], {
    cwd: ROOT, stdio: 'inherit',
    env: { ...process.env, VITE_VERSION_CODE: '5', VITE_VERSION_NAME: '0.1.5' },
  });
  if (r.status !== 0) throw new Error('npm run build falhou');
}

function ping() {
  return new Promise((res) => {
    const q = http.get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
    q.on('error', () => res(false));
    q.setTimeout(1000, () => { q.destroy(); res(false); });
  });
}

async function startServer() {
  const child = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
    cwd: ROOT, stdio: 'ignore', detached: true,
  });
  for (let i = 0; i < 60; i++) {
    if (await ping()) return child;
    await sleep(500);
  }
  stopServer(child);
  throw new Error('vite preview não subiu na porta ' + PORT);
}
function stopServer(child) {
  try { process.kill(-child.pid, 'SIGTERM'); } catch { /* já saiu */ }
}

/* ---------- infraestrutura de contexto ---------- */
let browser;
let errors = [];

async function newCtx({ onboarded = true, routes } = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  if (onboarded) {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('xt.settings')) localStorage.setItem('xt.settings', JSON.stringify({ onboarded: true }));
    });
  }
  // Rede externa nunca sai do teste: tudo que não é o app responde vazio (rotas específicas vêm depois e têm prioridade).
  await ctx.route((url) => url.hostname !== 'localhost', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  if (routes) await routes(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()} (${m.location().url})`); });
  return { ctx, page };
}

const go = async (page, hash) => { await page.goto(BASE + '#' + hash); };
const hashOf = (page) => page.evaluate(() => location.hash);
const btn = (page, name, opts = {}) => page.getByRole('button', { name, ...opts });
async function expectHash(page, re, what) {
  await page.waitForFunction((s) => new RegExp(s).test(location.hash), re.source, { timeout: 10000 }).catch(async () => {
    throw new Error(`${what}: hash esperado ${re}, veio "${await hashOf(page)}"`);
  });
}
function assert(c, msg) { if (!c) throw new Error(msg); }

/** Centro de uma casa do chessground (orientação branca por padrão). */
async function squareXY(page, sq, orientation = 'white') {
  const box = await page.locator('.board__host cg-board').first().boundingBox();
  assert(box, 'tabuleiro sem bounding box');
  let f = sq.charCodeAt(0) - 97, r = Number(sq[1]) - 1;
  if (orientation === 'black') { f = 7 - f; r = 7 - r; }
  const s = box.width / 8;
  return { x: box.x + (f + 0.5) * s, y: box.y + (7 - r + 0.5) * s };
}
async function clickMove(page, from, to, orientation) {
  const a = await squareXY(page, from, orientation);
  await page.mouse.click(a.x, a.y);
  await sleep(150);
  const b = await squareXY(page, to, orientation);
  await page.mouse.click(b.x, b.y);
}

/* ---------- cenários ---------- */
const scenarios = [];
const scenario = (name, fn) => scenarios.push({ name, fn });

scenario('1. Primeira abertura, teste de nível e saudação', async () => {
  const { ctx, page } = await newCtx({ onboarded: false });
  try {
    await page.goto(BASE);
    await expectHash(page, /^#\/welcome$/, 'primeira abertura');
    await page.locator('input[name="nome"]').fill('Mateus');
    await btn(page, 'Fazer o teste de nível').click();
    const fim = btn(page, 'Começar a treinar');
    for (let i = 0; i < 8; i++) {
      if (await fim.isVisible().catch(() => false)) break;
      await btn(page, 'Não sei, pular').click({ timeout: 20000 });
      await page.getByRole('button', { name: /^(Próxima posição|Ver meu nível)$/ }).click();
    }
    await fim.waitFor({ timeout: 10000 });
    assert(await page.getByText('Prazer, Mateus!').count() > 0, 'resultado não saudou o nome');
    await fim.click();
    await expectHash(page, /^#\/$/, 'depois de concluir');
    await page.getByText(/(Bom dia|Boa tarde|Boa noite), Mateus!/).first().waitFor({ timeout: 15000 });
    const onb = await page.evaluate(() => JSON.parse(localStorage.getItem('xt.settings')).onboarded);
    assert(onb === true, 'settings.onboarded não ficou true');
  } finally { await ctx.close(); }
});

scenario('2. Jogar: partida vs Computador nível 1, dica, desistir, análise', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/play');
    await page.getByRole('radio', { name: /^Stockfish 1,/ }).click();
    await page.getByRole('radio', { name: 'Brancas' }).click();
    await btn(page, 'Começar a partida').click();
    const listBtns = page.locator('.movelist button'); // existe só na vez do aluno
    await listBtns.first().waitFor({ state: 'attached', timeout: 60000 });
    await clickMove(page, 'e2', 'e4', 'white');
    const ultimo = () => page.locator('details.textmoves p').first().textContent();
    // o motor responde (o último lance passa a ser das pretas)
    await page.waitForFunction(() => /Último lance: pretas jogaram/.test(document.querySelector('details.textmoves p')?.textContent || ''), null, { timeout: 60000 });
    const l1 = await ultimo();
    await listBtns.first().waitFor({ state: 'attached', timeout: 20000 });
    await clickMove(page, 'g1', 'f3', 'white');
    await page.waitForFunction((x) => { const t = document.querySelector('details.textmoves p')?.textContent || ''; return t !== x && /pretas jogaram/.test(t); }, l1, { timeout: 60000 });
    const plies = await page.locator('.board__host piece').count();
    assert(plies >= 30, 'peças não renderizadas no tabuleiro');
    // dica
    await listBtns.first().waitFor({ state: 'attached', timeout: 20000 });
    await btn(page, 'Dica', { exact: true }).click();
    await btn(page, 'Fechar dica').waitFor({ timeout: 40000 });
    await btn(page, 'Fechar dica').click();
    await btn(page, 'Dica', { exact: true }).waitFor();
    // desistir
    await btn(page, 'Desistir').click();
    await btn(page, 'Sim, desistir').click();
    await page.getByText('Fim da partida').waitFor();
    await btn(page, 'Analisar com o professor').click();
    await expectHash(page, /^#\/review/, 'ir para análise');
    await page.getByText('Lances por tipo').waitFor({ timeout: 120000 });
    assert(await page.getByText('precisão').count() >= 2, 'resumo da análise sem precisão');
    // Análise com o professor: explicação, outras opções e variante clicável
    await page.getByRole('heading', { name: 'Outras opções' }).first().waitFor({ timeout: 120000 });
    await page.getByText(/é o melhor porque|mais sólido/).first().waitFor({ timeout: 20000 });
    await page.locator('.xp__alt').first().click();
    await btn(page, 'Voltar à partida').waitFor();
    await btn(page, 'Próximo lance da variante').waitFor();
    await btn(page, 'Voltar à partida').click();
  } finally { await ctx.close(); }
});

scenario('3. Puzzles (solução, próximo) e Lições (deep link)', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/train');
    const sol = btn(page, 'Ver solução');
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Ver solução'); return b && !b.disabled; }, null, { timeout: 30000 });
    const antes = await page.locator('.turn').textContent();
    await sol.click();
    await page.getByText(/Solução:/).first().waitFor();
    const prox = btn(page, 'Próximo puzzle');
    await prox.click();
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Ver solução'); return b && !b.disabled; }, null, { timeout: 30000 });
    assert(await page.getByText(/Solução:/).count() === 0, 'solução continuou visível no puzzle novo');
    const depois = await page.locator('.turn').textContent();
    log(`   puzzle: "${antes}" -> "${depois}"`);
    // Lições por deep link
    await go(page, '/train?aba=licoes');
    await page.getByRole('tab', { name: 'Lições', selected: true }).waitFor();
    await page.getByText(/Concluídas:/).waitFor();
    const row = page.locator('.lesson-row').first();
    const titulo = (await row.locator('span').nth(1).textContent()).trim();
    await row.click();
    await page.getByRole('heading', { name: titulo }).waitFor();
    await btn(page, /^Praticar/).click();
    await page.getByText(/Exercício 1 de/).waitFor();
    await btn(page, 'Dica').click();
    await page.locator('.board__host cg-board').waitFor();
  } finally { await ctx.close(); }
});

scenario('4. Temas de cores e persistência', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/profile?cfg=geral');
    const temas = page.locator('.pf-theme:not([disabled])');
    await temas.first().waitFor();
    const n = await temas.count();
    assert(n >= 5, `esperava 5 temas, achei ${n}`);
    const ids = [];
    for (let i = 0; i < n; i++) {
      const t = temas.nth(i);
      await t.click();
      await page.waitForFunction(() => document.querySelectorAll('.pf-theme[aria-checked="true"]').length === 1);
      const id = await page.evaluate(() => document.documentElement.dataset.theme);
      const marcado = await temas.nth(i).getAttribute('aria-checked');
      assert(marcado === 'true', `tema ${i} não ficou marcado`);
      assert(id && !ids.includes(id), `dataset.theme inesperado após clicar no tema ${i}: ${id}`);
      ids.push(id);
      await page.reload();
      await temas.first().waitFor();
      const apos = await page.evaluate(() => document.documentElement.dataset.theme);
      assert(apos === id, `tema ${id} não persistiu após reload (veio ${apos})`);
    }
    log(`   temas: ${ids.join(', ')}`);
  } finally { await ctx.close(); }
});

const manifest = (over = {}) => JSON.stringify({
  versionCode: 6, versionName: '0.1.6', notas: ['Melhorias'],
  apkUrl: 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/v0.1.6/app.apk', ...over,
});
const updateRoute = (body) => async (ctx) => {
  await ctx.route('https://github.com/**/update.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
};

scenario('5a. Atualização: aviso, "Agora não" e não volta após reload', async () => {
  const { ctx, page } = await newCtx({ routes: updateRoute(manifest()) });
  try {
    await go(page, '/');
    await page.getByRole('dialog', { name: /Nova versão 0\.1\.6/ }).waitFor({ timeout: 8000 });
    await btn(page, 'Agora não').click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    // força nova checagem (sem esperar 12h) mantendo o skipVersion
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('xt.update')); s.lastCheck = 0; localStorage.setItem('xt.update', JSON.stringify(s)); });
    await page.reload();
    await sleep(6500);
    assert(await page.getByRole('dialog').count() === 0, 'aviso voltou após "Agora não"');
  } finally { await ctx.close(); }
});

scenario('5b. Atualização: manifesto com host estranho não avisa', async () => {
  const { ctx, page } = await newCtx({ routes: updateRoute(manifest({ apkUrl: 'https://evil.example/x.apk' })) });
  try {
    await page.goto(BASE + '#/');
    await page.evaluate(() => localStorage.removeItem('xt.update'));
    await page.reload();
    await sleep(6500);
    assert(await page.getByRole('dialog').count() === 0, 'aviso apareceu com apkUrl de host estranho');
    assert(await page.getByText(/Nova versão/).count() === 0, 'texto "Nova versão" visível com host estranho');
  } finally { await ctx.close(); }
});

scenario('6. Chess.com: aviso Fair Play e estado vazio', async () => {
  const { ctx, page } = await newCtx({
    routes: async (c) => {
      await c.route('https://api.chess.com/**', (r) => {
        const u = r.request().url();
        const body = /games\/archives$/.test(u) ? { archives: [] } : {};
        r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
      });
    },
  });
  try {
    await go(page, '/chesscom');
    await page.getByText('Fair Play e privacidade').waitFor();
    await page.getByText(/já terminadas/).waitFor();
    await page.getByLabel('Seu usuário do chess.com').fill('hikaru');
    await btn(page, 'Buscar partidas terminadas').click();
    await page.getByText('Nenhuma partida terminada').waitFor();
    await page.getByText(/Não encontramos partidas recentes/).waitFor();
    assert(await page.locator('[role="alert"].cc__error').count() === 0, 'erro exibido no estado vazio');
    // validação de usuário inválido
    await page.getByLabel('Seu usuário do chess.com').fill('a!');
    await btn(page, 'Buscar partidas terminadas').click();
    await page.getByRole('alert').getByText(/Usuário inválido/).waitFor();
  } finally { await ctx.close(); }
});

scenario('7. Navegação pela barra inferior', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/');
    const itens = [['Treinar', /^#\/train/], ['Jogar', /^#\/play/], ['Liga', /^#\/rankings/], ['Perfil', /^#\/profile/], ['Início', /^#\/$/]];
    const nav = page.getByRole('navigation', { name: 'Principal' });
    for (const [label, re] of itens) {
      await nav.getByRole('link', { name: new RegExp('^' + label + '$') }).click();
      await expectHash(page, re, `aba ${label}`);
      await page.waitForFunction((l) => document.querySelector('.bnav [aria-current="page"]')?.textContent.trim() === l.replace('\\', ''), label);
      await page.locator('#main h1, #main .tk, #main [class]').first().waitFor();
      await sleep(300);
    }
  } finally { await ctx.close(); }
});

scenario('8. Escola: lista, aprender e praticar', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/train?aba=escola');
    await page.getByRole('tab', { name: 'Escola', selected: true }).waitFor();
    await page.getByText('Escola do Clever Hans').waitFor();
    await page.getByRole('link', { name: 'Continuar' }).waitFor();
    await page.getByRole('heading', { name: 'Plano de hoje' }).waitFor();
    await btn(page, /^Biblioteca/).first().click();
    await page.getByRole('searchbox', { name: 'Buscar lição' }).fill('london');
    await page.locator('.escola__card').first().click();
    await page.getByRole('heading', { name: 'Sistema London' }).waitFor();
    await btn(page, /Avançar/).click();
    await page.getByText(/1\. d4/).first().waitFor();
    await page.getByRole('tab', { name: /Praticar/ }).click();
    await page.getByText(/Sua vez/).first().waitFor();
    await page.getByRole('tab', { name: /Jogar/ }).click();
    await btn(page, 'Desistir').waitFor();
  } finally { await ctx.close(); }
});

/* Servidor falso do jogo online (HTTP + WebSocket), só para o teste. */
const FEN0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FEN1 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
const FEN2 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
const carteiraFake = { moedas: 0, inventario: [], xp: 0, nivel: { nivel: 1, xp: 0, xpNoNivel: 0, xpDoNivel: 0, xpProximo: null, faltam: null }, missoes: { dia: '', semana: '', diarias: [], semanais: [] }, evento: null, historicoMoedas: [] };
const ligaFake = { div: 0, nome: 'Peão', melhor: '', escudos: 0, semana: '2026-12-21', sobem: 5, descem: 5, ultimo: null, grupo: null };
const fakeOnline = (sent) => async (ctx) => {
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  let meChamadas = 0;
  await ctx.route('https://fake.online.test/online/**', (r) => {
    const q = r.request();
    const u = new URL(q.url());
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(o) });
    if (u.pathname === '/online/conta') { sent.push('conta:' + JSON.parse(q.postData()).apelido); return json({ id: 'u1', token: 'tok1', apelido: 'Tester', rating: 1500 }); }
    if (u.pathname === '/online/me') { meChamadas++; return json({ id: 'u1', apelido: 'Tester', rating: meChamadas > 4 ? 1516 : 1500, jogoId: meChamadas >= 3 ? 'g1' : undefined }); }
    if (u.pathname === '/online/carteira') return json(carteiraFake);
    if (u.pathname === '/online/ranking/liga') return json(ligaFake);
    if (u.pathname === '/online/social/conversas') return json({ conversas: [] });
    if (u.pathname === '/online/fila' && q.method() === 'POST') { sent.push('fila'); return json({ esperando: true }); }
    if (u.pathname === '/online/fila') return json({});
    if (u.pathname === '/online/bloquear') { sent.push('bloquear'); return json({ ok: true }); }
    if (u.pathname === '/online/social/idade') { sent.push('idade:' + JSON.parse(q.postData()).maior13); return json({ maior13: JSON.parse(q.postData()).maior13 }); }
    if (u.pathname === '/online/denuncia') { sent.push('denuncia'); return json({ ok: true }); }
    return json({ erro: 'não encontrado' }, 404);
  });
  await ctx.routeWebSocket(/fake\.online\.test\/online\/jogo\/g1/, (ws) => {
    let livre = false; let ult = [FEN0, '', 'b'];
    const estado = (fen, pgn, vez, fim) => { ult = [fen, pgn, vez]; ws.send(JSON.stringify({ t: 'estado', fen, pgn, brancas: 'Tester', pretas: 'Bot', relogio: { b: 300000, p: 300000 }, vez, ...(livre ? { textoLivre: true } : {}), ...(fim ? { fim } : {}) })); };
    estado(FEN0, '', 'b');
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      sent.push('ws:' + m.t + (m.uci ? ':' + m.uci : '') + (m.id ? ':' + m.id : ''));
      if (m.t === 'lance') { estado(FEN1, '1. e4', 'p'); setTimeout(() => estado(FEN2, '1. e4 e5', 'b'), 300); }
      if (m.t === 'desistir') estado(FEN2, '1. e4 e5', 'b', { resultado: '0-1', motivo: 'desistencia' });
      if (m.t === 'chat') { livre = true; estado(...ult); }
      if (m.t === 'texto') ws.send(JSON.stringify({ t: 'texto', de: 'Bot', texto: 'Recebi: ' + m.texto }));
    });
  });
};

scenario('9a. Online: sem servidor configurado, explica que não foi ativado', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/play');
    await page.getByRole('link', { name: 'Jogar online' }).click();
    await expectHash(page, /^#\/online$/, 'botão Jogar online');
    await page.getByText('O online ainda não foi ativado').waitFor();
  } finally { await ctx.close(); }
});

scenario('9b. Online: conta, fila, partida com relógio, chat, desistir e análise (servidor falso)', async () => {
  const sent = [];
  const { ctx, page } = await newCtx({ routes: async (c) => {
    await c.addInitScript(() => localStorage.setItem('xt.online.url', 'https://fake.online.test'));
    await fakeOnline(sent)(c);
  } });
  try {
    await go(page, '/online');
    await page.getByLabel('Escolha um apelido').fill('Tester');
    await btn(page, 'Criar conta').click();
    await page.getByText('Rating 1500').waitFor();
    await btn(page, 'Procurar adversário').click();
    await page.getByText('Procurando adversário…').waitFor();
    await page.getByText('Sua vez').waitFor({ timeout: 15000 });
    await page.getByRole('dialog', { name: 'Chat da partida' }).getByRole('button', { name: 'Sim, tenho 13+' }).click();
    assert(await page.getByLabel(/Relógio das brancas/).textContent().then((t) => /^[45]:\d\d$/.test(t.trim())), 'relógio inesperado');
    assert(await btn(page, 'Dica', { exact: true }).count() === 0, 'dica visível em partida online');
    await clickMove(page, 'e2', 'e4', 'white');
    await page.getByText(/Vez de Bot/).waitFor();
    await page.getByText('Sua vez').waitFor();
    assert(await page.getByRole('button', { name: 'Frases prontas' }).count() === 0, 'frases prontas ainda aparecem');
    await page.getByLabel('Mensagem', { exact: true }).fill('Que abertura é essa? 😄');
    await btn(page, 'Enviar').click();
    await page.locator('.on__chatmsg', { hasText: 'Bot' }).filter({ hasText: 'Recebi: Que abertura é essa? 😄' }).first().waitFor();
    await page.getByRole('button', { name: 'Segurança', exact: true }).click();
    await btn(page, 'Bloquear').click();
    await btn(page, 'Denunciar').click();
    await btn(page, 'Suspeita de trapaça').click();
    await page.getByText('Denúncia enviada').waitFor();
    await btn(page, 'Desistir').click();
    await btn(page, 'Sim, desistir').click();
    await page.getByRole('heading', { name: 'Fim da partida' }).waitFor();
    await page.waitForFunction(() => localStorage.getItem('xt.online.hist'));
    const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('xt.online.hist')));
    assert(hist.length === 1 && hist[0].resultado === 0 && hist[0].adversario === 'Bot', 'histórico online não salvou a partida');
    for (const k of ['conta:Tester', 'fila', 'ws:lance:e2e4', 'ws:texto', 'ws:desistir', 'denuncia', 'bloquear']) assert(sent.includes(k), `servidor falso não recebeu ${k}: ${sent.join(',')}`);
    await btn(page, 'Analisar com o professor').click();
    await expectHash(page, /^#\/review/, 'ir para a análise');
  } finally { await ctx.close(); }
});

scenario('H. Escola: currículo até mestre (uma lição de cada nível) e método', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/train?aba=escola&sub=curriculo');
    await page.getByText(/Oito níveis/).waitFor();
    const nomes = ['Peão', 'Cavalo', 'Bispo', 'Torre', 'Dama', 'Rei', 'Mestre', 'Grande Mestre'];
    for (let n = 1; n <= 8; n++) {
      await btn(page, new RegExp(`^Nível ${n}, ${nomes[n - 1]},`)).click();
      await page.getByRole('heading', { name: new RegExp(`Nível ${n} · ${nomes[n - 1]}`) }).waitFor();
      await page.locator('.escola__card').first().click();
      await page.getByRole('tab', { name: /1 · Aprender/, selected: true }).waitFor();
      await page.getByText('Objetivo', { exact: true }).waitFor();
      await page.getByRole('tab', { name: /2 · Exercícios/ }).click();
      await page.getByText(/Exercício 1\//).waitFor();
      await btn(page, /Ver solução/).click();
      await page.getByText(/A solução é/).first().waitFor();
      await btn(page, new RegExp(`^← Nível ${n}`)).click();
      await btn(page, /← Níveis/).click();
    }
    await btn(page, /^Método$/).click();
    await page.getByText(/O plano usa os temas/).waitFor();
    await btn(page, /^30 min/).click();
    await page.getByText(/Total: 30 minutos/).waitFor();
    await btn(page, /^Radar$/).click();
    await page.getByRole('img', { name: /Radar:/ }).waitFor();
    await btn(page, /Jogue como o mestre/).click();
    await page.getByText(/A Ópera \(Morphy\)/).waitFor();
  } finally { await ctx.close(); }
});


/* Servidor falso do social (Fase J). */
const fakeSocial = (sent, opt = {}) => async (ctx) => {
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  let maior13 = opt.maior13 ?? null;
  const pedidos = [{ id: 'u3', apelido: 'Carla', em: Date.now() }];
  const amigos = [{ id: 'u2', apelido: 'Beto', online: true, rating: 1400 }];
  const conv = () => ({ id: 'a'.repeat(24), tipo: 'dm', membros: [{ id: 'u1', apelido: 'Tester', admin: true }, { id: 'u2', apelido: 'Beto', admin: false }], criador: 'u1', temporarias: 'off', restrita: maior13 === false, fechada: false, naoLidas: 0, lidos: {} });
  const msgs = [{ id: 1, de: 'u2', apelido: 'Beto', tipo: 'texto', texto: 'Bora jogar?', em: Date.now() - 5000 }];
  await ctx.route('https://fake.online.test/online/**', (r) => {
    const q = r.request(); const u = new URL(q.url());
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(o) });
    const body = () => { try { return JSON.parse(q.postData() || '{}'); } catch { return {}; } };
    const p = u.pathname;
    if (p === '/online/me') return json({ id: 'eu1', apelido: 'Eu', rating: 1500, partidas: 0, historico: [], bloqueados: [], temSenha: false, admin: null, dados: [] });
    if (p === '/online/carteira') return json(carteiraFake);
    if (p === '/online/ranking/liga') return json(ligaFake);
    if (p === '/online/social/estado') return json({ maior13, amigos, recebidos: pedidos, enviados: [] });
    if (p === '/online/social/idade') { maior13 = body().maior13; sent.push('idade:' + maior13); return json({ maior13 }); }
    if (p === '/online/social/conversas') return json({ conversas: [{ ...conv(), ultima: msgs[msgs.length - 1] }] });
    if (p === '/online/social/conversas/dm') return json({ conversa: conv() });
    if (p === '/online/social/amigos/aceitar') { sent.push('aceitar:' + body().id); pedidos.length = 0; return json({ ok: true }); }
    if (p === '/online/social/amigos/pedir') { sent.push('pedir:' + body().codigo); return json({ estado: 'enviado' }); }
    if (p.endsWith('/mensagens')) return json({ mensagens: msgs, fim: true });
    if (p.endsWith('/mensagem')) { const b = body(); sent.push('msg:' + (b.texto ?? b.frase)); const m = { id: msgs.length + 1, de: 'u1', apelido: 'Tester', tipo: b.texto ? 'texto' : 'frase', texto: b.texto, frase: b.frase, em: Date.now() }; msgs.push(m); return json(m); }
    if (p === '/online/social/denunciar') { sent.push('denunciar:' + body().motivo); return json({ ok: true, id: 'd1' }); }
    return json({ erro: 'não encontrado', codigo: 'nao_encontrado' }, 404);
  });
  await ctx.routeWebSocket(/fake\.online\.test\/online\/social\/conversa\/.*\/ws/, (ws) => {
    ws.send(JSON.stringify({ t: 'oi', resumo: conv(), stun: 'stun:stun.cloudflare.com:3478' }));
    ws.onMessage((raw) => { const m = JSON.parse(String(raw)); sent.push('ws:' + m.t); });
  });
};
const contaFake = (c) => c.addInitScript(() => {
  localStorage.setItem('xt.online.url', 'https://fake.online.test');
  localStorage.setItem('xt.online.conta', JSON.stringify({ id: 'u1', token: 'tok1', apelido: 'Tester', rating: 1500 }));
});

scenario('J1. Social: idade, amigos, pedido, chat, frases e denúncia (servidor falso)', async () => {
  const sent = [];
  const { ctx, page } = await newCtx({ routes: async (c) => { await contaFake(c); await fakeSocial(sent)(c); } });
  try {
    await go(page, '/amigos');
    await page.getByText('Você tem 13 anos ou mais?').waitFor();
    await btn(page, /^Sim, tenho 13 anos/).click();
    await page.getByRole('heading', { name: 'Amigos' }).waitFor();
    await page.getByRole('list', { name: 'Lista de amigos' }).getByText('Beto').waitFor();
    assert(sent.includes('idade:true'), 'idade não enviada');
    await page.getByLabel('Apelido ou código do amigo').fill('Maria');
    await btn(page, 'Enviar pedido').click();
    await page.getByText('Pedido enviado.').waitFor();
    await page.getByRole('tab', { name: /^Pedidos/ }).click();
    await btn(page, 'Aceitar').click();
    await page.waitForFunction(() => true);
    assert(sent.includes('aceitar:u3'), 'aceitar não enviado');
    await page.getByRole('tab', { name: 'Amigos' }).click();
    await page.getByRole('list', { name: 'Lista de amigos' }).getByText('Beto').click();
    await page.getByText('Bora jogar?').waitFor();
    await page.getByLabel('Mensagem', { exact: true }).fill('Oi Beto');
    await btn(page, 'Enviar').click();
    await page.getByText('Oi Beto').waitFor();
    await page.getByRole('button', { name: 'Boa sorte!' }).click();
    await page.getByText('Boa sorte!', { exact: true }).last().waitFor();
    assert(sent.includes('msg:Oi Beto') && sent.includes('msg:boa-sorte'), 'mensagens não enviadas: ' + sent.join(','));
    await page.locator('.so__bub:not(.so__bub--me)').filter({ hasText: 'Bora jogar?' }).first().click(); // toque na bolha mostra as opções
    await page.getByRole('button', { name: 'Denunciar mensagem' }).first().click();
    await btn(page, 'Ofensivo').click();
    await page.getByText(/Denúncia enviada/).waitFor();
    assert(sent.includes('denunciar:ofensivo'), 'denúncia não enviada');
    // limpar chat é só local
    await btn(page, 'Mais opções').click();
    await btn(page, /^Limpar chat/).click();
    await page.getByText('Nenhuma mensagem ainda. Diga oi!').waitFor();
  } finally { await ctx.close(); }
});

scenario('J2. Social: menor de 13 só vê frases prontas', async () => {
  const sent = [];
  const { ctx, page } = await newCtx({ routes: async (c) => { await contaFake(c); await fakeSocial(sent)(c); } });
  try {
    await go(page, '/amigos');
    await btn(page, /^Não, tenho menos de 13/).click();
    await page.getByRole('list', { name: 'Lista de amigos' }).getByText('Beto').click();
    await page.getByText(/frases prontas: não há texto livre/).waitFor();
    assert(await page.getByLabel('Mensagem', { exact: true }).count() === 0, 'menor viu campo de texto');
    assert(await page.getByRole('button', { name: 'Ligação de voz' }).count() === 0, 'menor viu ligação');
    assert(await page.getByLabel('Enviar imagem').count() === 0, 'menor viu imagem');
    await page.getByRole('button', { name: 'Oi!' }).click();
    await page.getByText('Oi!', { exact: true }).last().waitFor();
    assert(sent.includes('msg:oi'), 'frase não enviada');
  } finally { await ctx.close(); }
});

scenario('J4. Social sem servidor configurado explica que não foi ativado', async () => {
  const { ctx, page } = await newCtx();
  try {
    await go(page, '/amigos');
    await page.getByText('O social ainda não foi ativado').waitFor();
  } finally { await ctx.close(); }
});

scenario('W1. Web desktop: animações ativas mesmo com preferência de movimento reduzido e layout amplo', async () => {
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  await ctx.addInitScript(() => {
    localStorage.setItem('xt.settings', JSON.stringify({ onboarded: true, animacoes: true }));
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(BASE);
    await page.locator('.shell__main').waitFor();
    await page.locator('.xt-tela').waitFor();
    const visual = await page.evaluate(() => {
      const root = document.documentElement;
      const main = document.querySelector('.shell__main');
      const tela = document.querySelector('.xt-tela');
      return {
        motionPreference: matchMedia('(prefers-reduced-motion: reduce)').matches,
        enabled: root.classList.contains('animacoes-ativas'),
        disabled: root.classList.contains('sem-animacao'),
        width: main?.getBoundingClientRect().width ?? 0,
        animation: tela ? getComputedStyle(tela).animationDuration : 'none',
      };
    });
    assert(visual.motionPreference, 'teste não ativou prefers-reduced-motion');
    assert(visual.enabled && !visual.disabled, 'preferência do app não habilitou animações');
    assert(visual.width >= 1500, 'layout desktop continua estreito: ' + visual.width + 'px');
    assert(visual.animation !== '0s' && visual.animation !== '1e-05s', 'animação de entrada foi suprimida: ' + visual.animation);
  } finally { await ctx.close(); }
});

/* ---------- execução ---------- */
(async () => {
  let server, failed = [];
  try {
    if (!SKIP_BUILD) build();
    server = await startServer();
    browser = await chromium.launch();
    for (const s of scenarios) {
      if (ONLY && !ONLY.some((o) => s.name.startsWith(o))) continue;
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
  if (failed.length) { log(`\nE2E FALHOU: ${failed.length} cenário(s): ${failed.join(' | ')}`); process.exit(1); }
  log('\nE2E OK: todos os cenários passaram.');
})();
