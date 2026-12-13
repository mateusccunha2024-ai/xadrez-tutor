// Varredura de layout fluido: nenhuma tela pode rolar para os lados.
// Larguras 320/360/412 px × fonte 100/130/200% (--fs-k, o mesmo que a fonte do sistema usa) × estilos.
// Uso: rode o vite (npx vite --port 5199) e depois `npm run e2e:fluido -- [url-base]`.
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:5199/';
const TELAS = ['/', '/train', '/train?aba=escola', '/play', '/bots', '/online', '/rankings', '/profile', '/aparencia', '/loja', '/amigos', '/analise-livre'];
const LARGURAS = [320, 360, 412];
const FONTES = [1, 1.3, 2];
const ESTILOS = ['classico', 'estudio'];

// Elementos que passam da borda direita sem um pai com rolagem/corte que os contenha.
const medir = () => {
  const W = innerWidth;
  const fora = [];
  for (const e of document.querySelectorAll('.shell__main *, .bnav *, .topbar *')) {
    const r = e.getBoundingClientRect();
    if (!r.width || r.right <= W + 1) continue;
    let p = e.parentElement, contido = false;
    while (p) {
      if (getComputedStyle(p).overflowX !== 'visible' && p.getBoundingClientRect().right <= W + 1) { contido = true; break; }
      p = p.parentElement;
    }
    if (!contido) fora.push(`${typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : e.tagName} →${Math.round(r.right)}`);
  }
  return { sw: document.documentElement.scrollWidth, W, fora: [...new Set(fora)].slice(0, 6) };
};

(async () => {
  const browser = await chromium.launch();
  let falhas = 0;
  for (const estilo of ESTILOS) {
    for (const w of LARGURAS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      await ctx.addInitScript((e) => {
        const s = JSON.parse(localStorage.getItem('xt.settings') || '{}');
        localStorage.setItem('xt.settings', JSON.stringify({ ...s, onboarded: true, estilo: e }));
      }, estilo);
      const page = await ctx.newPage();
      for (const tela of TELAS) {
        await page.goto(BASE + '#' + tela);
        await page.waitForTimeout(900);
        for (const k of FONTES) {
          await page.evaluate((v) => document.documentElement.style.setProperty('--fs-k', String(v)), k);
          await page.waitForTimeout(120);
          const r = await page.evaluate(medir);
          if (r.sw > r.W || r.fora.length) {
            falhas++;
            console.log(`✗ ${estilo} ${w}px ${Math.round(k * 100)}% ${tela}: scrollWidth ${r.sw}/${r.W} ${r.fora.join(' ')}`);
          }
        }
      }
      await ctx.close();
    }
  }
  await browser.close();
  console.log(falhas ? `${falhas} combinações com estouro` : 'ok: nenhuma tela rola para os lados');
  process.exit(falhas ? 1 : 0);
})();
