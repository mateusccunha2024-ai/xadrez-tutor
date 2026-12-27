// Bateria de desempenho das animações (celular simulado). Uso: npm run perf:anim
// Mede cada cena do cinema do tabuleiro e cada celebração em tela cheia, num Pixel 5 simulado
// com a CPU desacelerada (4x ≈ Android médio, 6x ≈ Android antigo). Usa o Playwright já instalado.
//
// Layouts extras: além da linha de base; montar e desmontar a cena custa ~10; acima de 25 algo anima
// propriedade de layout (width, top, filhos de SVG...).
// Para cada cena: quadros por segundo, quadro p95, % de quadros travados (>34 ms), tarefas longas,
// layouts e recálculos de estilo durante a cena (animação boa = só transform/opacity = ~0 layouts).
// Depois de todas as cenas, confere vazamentos: overlays que ficaram no DOM, animações rodando à toa,
// will-change esquecido e o rei tombado em posição nova.
//
// Variáveis: PERF_SKIP_BUILD=1 (usa o dist/ atual) · PERF_PERFIS=4,6 · PERF_SO=Captura,Baú · PERF_SEM_FALHA=1
// Saída: tabela no terminal e docs/perf/animacoes.json (+ .md).
// Aviso: o Chromium sem GPU rasteriza em software; os números servem para comparar antes/depois e
// achar regressões, não substituem o teste no aparelho real.
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4176;
const BASE = `http://localhost:${PORT}/`;
const PERFIS = (process.env.PERF_PERFIS || '4,6').split(',').map(Number);
const SO = process.env.PERF_SO ? process.env.PERF_SO.split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Orçamento por perfil de CPU. Cenas do tabuleiro são mais curtas e precisam ser mais lisas. */
// cada cena roda 3 vezes e vale a mediana (uma rodada isolada oscila com GC)
const REPETICOES = Number(process.env.PERF_REPETICOES || 3);
const ORCAMENTO = {
  4: { fpsMin: 50, p95Max: 34, travadosMax: 10, layoutsMax: 25, longasMax: 1 },
  6: { fpsMin: 40, p95Max: 50, travadosMax: 25, layoutsMax: 25, longasMax: 2 },
};

/** Tela parada: no máximo isto de layouts e de recálculos de estilo por segundo (60 = refaz a cada quadro). */
const REPOUSO_MAX = 5;

/** Cenas: botão da página #/design, quanto tempo medir e como fechar. */
const CENAS = [
  { nome: 'Lance', grupo: 'tabuleiro', ms: 450 + 400 },
  { nome: 'Captura', grupo: 'tabuleiro', ms: 450 + 700 },
  { nome: 'Xeque', grupo: 'tabuleiro', ms: 450 + 1000 },
  { nome: 'Promoção', grupo: 'tabuleiro', ms: 450 + 1400 },
  { nome: 'Xeque-mate', grupo: 'tabuleiro', ms: 450 + 2700 },
  { nome: 'Puzzle resolvido', grupo: 'tabuleiro', ms: 2400 },
  { nome: 'Moedas voando', grupo: 'tabuleiro', ms: 1300 },
  // peça pendurada respirando: depois de aparecer, deve rodar sem layout (só opacity)
  { nome: 'Avisos (toque numa peça)', grupo: 'tabuleiro', ms: 2500 },
  { nome: 'Subiu de nível', grupo: 'celebração', ms: 2600, fechar: true },
  { nome: 'Baú', grupo: 'celebração', ms: 3000, fechar: true },
  { nome: 'VS', grupo: 'celebração', ms: 2400, fechar: true },
  { nome: 'Resultado', grupo: 'celebração', ms: 2400, fechar: true },
  { nome: 'Promoção de liga', grupo: 'celebração', ms: 2600, fechar: true },
  { nome: 'Conquista', grupo: 'celebração', ms: 3600 },
  { nome: 'Confete', grupo: 'celebração', ms: 1300 },
];

function ping() {
  return new Promise((res) => {
    const q = http.get(BASE, (r) => { r.resume(); res(r.statusCode === 200); });
    q.on('error', () => res(false));
    q.setTimeout(1000, () => { q.destroy(); res(false); });
  });
}

async function subirServidor() {
  if (process.env.PERF_SKIP_BUILD !== '1') {
    const r = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('npm run build falhou');
  }
  const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
  for (let i = 0; i < 40 && !(await ping()); i++) await sleep(250);
  if (!(await ping())) throw new Error('vite preview não subiu');
  return () => { try { process.kill(-srv.pid); } catch { /* já saiu */ } };
}

/** Coletor dentro da página: tempo de cada quadro (rAF) e tarefas longas. */
const COLETOR = `(() => {
  if (window.__perf) return;
  const p = window.__perf = { quadros: [], longas: 0, ativo: false, det: [], t0: 0 };
  let ult = 0;
  const passo = (t) => { if (p.ativo) { if (ult) p.quadros.push(t - ult); ult = t; } else ult = 0; requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
  try { new PerformanceObserver((l) => { if (p.ativo) { p.longas += l.getEntries().length; for (const e of l.getEntries()) p.det.push([Math.round(e.startTime - p.t0), Math.round(e.duration)]); } }).observe({ type: 'longtask', buffered: false }); } catch {}
  p.iniciar = () => { p.quadros = []; p.longas = 0; p.det = []; p.t0 = performance.now(); p.ativo = true; };
  p.parar = () => { p.ativo = false; return { quadros: p.quadros, longas: p.longas, det: p.det }; };
})()`;

function resumo(quadros) {
  if (!quadros.length) return { fps: 0, p95: 0, travados: 100, n: 0 };
  const ord = [...quadros].sort((a, b) => a - b);
  const media = quadros.reduce((s, x) => s + x, 0) / quadros.length;
  const p95 = ord[Math.min(ord.length - 1, Math.floor(ord.length * 0.95))];
  const travados = (quadros.filter((x) => x > 34).length / quadros.length) * 100;
  return { fps: Math.round(1000 / media), p95: Math.round(p95), travados: Math.round(travados), n: quadros.length };
}

/** Espera a página ficar quieta (menos de 60 ms de trabalho num segundo). Devolve quanto demorou (ms). */
async function esperarQuieto(cdp, maxMs = 20000) {
  const t0 = Date.now();
  let ant = await metricas(cdp);
  let janelasQuietas = 0;
  while (Date.now() - t0 < maxMs) {
    await sleep(1000);
    const agora = await metricas(cdp);
    const tarefas = agora.tarefasMs - ant.tarefasMs;
    const layouts = agora.layouts - ant.layouts;
    const estilos = agora.estilos - ant.estilos;
    // Só mede a tela parada depois de duas janelas estáveis, incluindo recálculo de estilo.
    if (tarefas < 60 && layouts <= REPOUSO_MAX && estilos <= REPOUSO_MAX) janelasQuietas++;
    else janelasQuietas = 0;
    if (janelasQuietas >= 2) return Date.now() - t0;
    ant = agora;
  }
  return maxMs;
}

async function metricas(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  return { layouts: m.LayoutCount, estilos: m.RecalcStyleCount, layoutMs: m.LayoutDuration * 1000, scriptMs: m.ScriptDuration * 1000, tarefasMs: m.TaskDuration * 1000 };
}

async function medirPerfil(browser, cpu) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });

  // repouso: telas paradas não podem recalcular layout a cada quadro (gasta bateria sem ninguém ver)
  const repouso = [];
  for (const [nome, rota] of [['Início', '#/'], ['Jogar', '#/play'], ['Treinar', '#/train'], ['Ranking', '#/rankings'], ['Perfil', '#/profile']]) {
    await page.goto(`${BASE}${rota}`);
    const carga = await esperarQuieto(cdp); // espera carregar dados e terminar as entradas da tela
    const a = await metricas(cdp);
    await sleep(2000);
    const d = await metricas(cdp);
    repouso.push({ tela: nome, cargaMs: carga, layoutsPorSeg: Math.round((d.layouts - a.layouts) / 2), estilosPorSeg: Math.round((d.estilos - a.estilos) / 2) });
  }

  await page.goto(`${BASE}#/design`);
  await page.getByRole('heading', { name: 'Cinema do tabuleiro' }).waitFor();
  await page.evaluate(COLETOR);
  // o próprio coletor (requestAnimationFrame) conta ~1 layout por quadro: mede e desconta
  await page.evaluate(() => window.__perf.iniciar());
  const b0 = await metricas(cdp);
  await sleep(1500);
  const b1 = await metricas(cdp);
  await page.evaluate(() => window.__perf.parar());
  const basePorMs = (b1.layouts - b0.layouts) / 1500;
  const estBasePorMs = (b1.estilos - b0.estilos) / 1500;

  const linhas = [];
  for (const c of CENAS) {
    if (SO && !SO.includes(c.nome)) continue;
    const btn = page.getByRole('button', { name: c.nome, exact: true });
    await btn.scrollIntoViewIfNeeded();
    // centraliza o tabuleiro de demonstração na tela para as cenas dele
    if (c.grupo === 'tabuleiro') await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find((x) => x.textContent === 'Cinema do tabuleiro'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 60); });
    const rodadas = [];
    for (let rep = 0; rep < REPETICOES; rep++) {
    await sleep(300);
    const antes = await metricas(cdp);
    await page.evaluate(() => window.__perf.iniciar());
    await btn.click();
    await sleep(c.ms);
    const r = await page.evaluate(() => window.__perf.parar());
    const depois = await metricas(cdp);
    if (c.fechar) { await page.keyboard.press('Escape'); await sleep(400); }
    await sleep(c.grupo === 'tabuleiro' ? 300 : 700);
    const s = resumo(r.quadros);
    rodadas.push({
      cena: c.nome, grupo: c.grupo, cpu, ...s, longas: r.longas, ...(process.env.PERF_DET ? (console.log('  det', c.nome, cpu, JSON.stringify(r.det)), {}) : {}),
      // excesso sobre a linha de base do coletor (0 = animação toda na GPU)
      layouts: Math.max(0, Math.round(depois.layouts - antes.layouts - basePorMs * c.ms)),
      estilos: Math.max(0, Math.round(depois.estilos - antes.estilos - estBasePorMs * c.ms)),
      layoutMs: Math.round(depois.layoutMs - antes.layoutMs),
      scriptMs: Math.round(depois.scriptMs - antes.scriptMs),
    });
    }
    linhas.push(mediana(rodadas));
  }

  // vazamentos: depois de tudo, nada de efeito deve sobrar rodando
  await sleep(800);
  const vaz = await page.evaluate(() => {
    const rodando = document.getAnimations().filter((a) => a.playState === 'running');
    const infinitas = rodando.filter((a) => a.effect && a.effect.getTiming().iterations === Infinity);
    const nomes = [...new Set(rodando.map((a) => a.animationName || a.id || '?'))];
    return {
      overlays: document.querySelectorAll('.cine, .xt-confete, .xt-voa, .fx-raiz').length,
      animacoesRodando: rodando.length - infinitas.length,
      infinitas: infinitas.length,
      nomes,
      willChangeCamera: document.querySelectorAll('.board.cine--impacto, .board.cine--xeque, .board.cine--mate').length,
      nos: document.getElementsByTagName('*').length,
    };
  });
  await ctx.close();
  return { linhas, vaz, erros, repouso };
}

/** Junta as rodadas de uma cena pela mediana de cada número (tira o ruído de GC e do agendador). */
function mediana(rodadas) {
  const out = { ...rodadas[0] };
  for (const k of Object.keys(out)) {
    if (typeof out[k] !== 'number') continue;
    const v = rodadas.map((r) => r[k]).sort((a, b) => a - b);
    out[k] = v[Math.floor(v.length / 2)];
  }
  return out;
}

function avaliar(l) {
  const o = ORCAMENTO[l.cpu] || ORCAMENTO[6];
  const f = [];
  if (l.fps < o.fpsMin) f.push(`fps ${l.fps} < ${o.fpsMin}`);
  if (l.p95 > o.p95Max) f.push(`p95 ${l.p95}ms > ${o.p95Max}`);
  if (l.travados > o.travadosMax) f.push(`travados ${l.travados}% > ${o.travadosMax}%`);
  if (l.layouts > o.layoutsMax) f.push(`layouts ${l.layouts} > ${o.layoutsMax}`);
  if (l.longas > o.longasMax) f.push(`tarefas longas ${l.longas} > ${o.longasMax}`);
  return f;
}

(async () => {
  const parar = await subirServidor();
  const browser = await chromium.launch();
  const tudo = [];
  const falhas = [];
  try {
    for (const cpu of PERFIS) {
      console.log(`\n== CPU ${cpu}x (Pixel 5 simulado) ==`);
      const { linhas, vaz, erros, repouso } = await medirPerfil(browser, cpu);
      for (const r of repouso) {
        const ok = r.layoutsPorSeg <= REPOUSO_MAX && r.estilosPorSeg <= REPOUSO_MAX;
        console.log(`${(r.tela + ' parado:').padEnd(18)} ${r.layoutsPorSeg} layouts/s, ${r.estilosPorSeg} estilos/s ${ok ? '✓' : `✗ (máx. ${REPOUSO_MAX})`}  (abriu em ~${(r.cargaMs / 1000).toFixed(1)} s)`);
        if (!ok) falhas.push(`${r.tela} parado @${cpu}x: ${r.layoutsPorSeg} layouts/s, ${r.estilosPorSeg} estilos/s (máx. ${REPOUSO_MAX})`);
      }
      console.log('cena'.padEnd(26), 'fps', ' p95', 'trav%', 'longas', 'layouts', 'estilos', 'scriptMs');
      for (const l of linhas) {
        const f = avaliar(l);
        console.log(l.cena.padEnd(26), String(l.fps).padStart(3), String(l.p95).padStart(4), String(l.travados).padStart(5), String(l.longas).padStart(6), String(l.layouts).padStart(7), String(l.estilos).padStart(7), String(l.scriptMs).padStart(8), f.length ? `  ✗ ${f.join('; ')}` : '  ✓');
        if (f.length) falhas.push(`${l.cena} @${cpu}x: ${f.join('; ')}`);
      }
      console.log('vazamentos:', JSON.stringify(vaz));
      if (vaz.overlays) falhas.push(`@${cpu}x: ${vaz.overlays} overlay(s) de efeito ficaram no DOM`);
      if (vaz.animacoesRodando) falhas.push(`@${cpu}x: ${vaz.animacoesRodando} animação(ões) finita(s) ainda rodando`);
      if (vaz.willChangeCamera) falhas.push(`@${cpu}x: classe de câmera esquecida no tabuleiro`);
      for (const e of erros) falhas.push(`@${cpu}x: erro na página: ${e}`);
      tudo.push({ cpu, linhas, vaz, erros, repouso });
    }
  } finally {
    await browser.close();
    parar();
  }
  const dir = path.join(ROOT, 'docs', 'perf');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'animacoes.json'), JSON.stringify({ em: new Date().toISOString(), orcamento: ORCAMENTO, perfis: tudo }, null, 2));
  const md = ['# Desempenho das animações', '', `Gerado por \`npm run perf:anim\` em ${new Date().toISOString().slice(0, 10)}. Pixel 5 simulado, Chromium sem GPU.`, ''];
  for (const p of tudo) {
    md.push(`## CPU ${p.cpu}x`, '', ...p.repouso.map((r) => `- ${r.tela} parado: ${r.layoutsPorSeg} layouts/s, ${r.estilosPorSeg} estilos/s (ficou quieta em ~${(r.cargaMs / 1000).toFixed(1)} s)`), '', '| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |', '|---|---|---|---|---|---|---|');
    for (const l of p.linhas) md.push(`| ${l.cena} | ${l.fps} | ${l.p95} | ${l.travados} | ${l.longas} | ${l.layouts} | ${l.estilos} |`);
    md.push('', `Vazamentos depois de tudo: ${p.vaz.overlays} overlays, ${p.vaz.animacoesRodando} animações finitas rodando, ${p.vaz.infinitas} infinitas (${p.vaz.nomes.join(', ') || 'nenhuma'}).`, '');
  }
  fs.writeFileSync(path.join(dir, 'animacoes.md'), md.join('\n'));
  if (falhas.length) {
    console.log(`\n${falhas.length} fora do orçamento:\n- ${falhas.join('\n- ')}`);
    if (process.env.PERF_SEM_FALHA !== '1') process.exitCode = 1;
  } else console.log('\nTudo dentro do orçamento.');
})().catch((e) => { console.error(e); process.exit(1); });
