// Gera os conjuntos de peças dos baús recolorindo o conjunto original "Plano" (arte própria do Metchess).
// Uso: npx tsx scripts/baus-pecas.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { COLECOES } from '../server/src/economia/historia/index.ts';

// id: [branca topo, branca base, traço branco, preta topo, preta base, traço preto]
const SETS = {
  argila: ['#fbe3cf', '#e3a982', '#7a4023', '#a65a3a', '#6e321d', '#34150a'],
  oceano: ['#f0fdff', '#9fe0ea', '#0f6478', '#2a7f9e', '#0d3f5c', '#04202f'],
  bosque: ['#f4f9e4', '#bcd990', '#3f6420', '#4f7a3a', '#274620', '#10240c'],
  ameixa: ['#fbeefc', '#e0b8e6', '#6b2f73', '#7d3f86', '#431b4d', '#200a27'],
  cobre: ['#fff0e0', '#f0b27a', '#8a4a1c', '#b56a35', '#5c2b12', '#2a1005'],
  gelo: ['#ffffff', '#c4e8ff', '#3b78a8', '#6c8fbf', '#2c4570', '#101d38'],
  doce: ['#fff5fb', '#ffc1e0', '#b0367a', '#7fd4ee', '#2f8fbe', '#0e3f5a'],
  lava: ['#fff6d0', '#ffb347', '#a63a00', '#7a1f12', '#2a0a08', '#ff6a2a'],
  ametista: ['#f5efff', '#c4a7ff', '#5b33a8', '#6a3fc0', '#2b1660', '#d2bcff'],
  esmeralda: ['#eafff4', '#8ee8bd', '#11704a', '#149064', '#06432e', '#a5f5cf'],
  prisma: ['#fff3b0', '#9be7ff', '#6a3fc0', '#8b2fc9', '#0b6e99', '#ffd9f6'],
  solar: ['#fffbe6', '#ffc933', '#8a5a00', '#4a2a7a', '#150a30', '#ffd257'],
};
for (const c of COLECOES) for (const [slug, , , ...cores] of c.pecas) SETS[`${c.id}-${slug}`] = cores.slice(0, 6);
const origem = new URL('../public/pieces/plano/', import.meta.url);
for (const [nome, [w1, w2, ws, b1, b2, bs]] of Object.entries(SETS)) {
  const destino = new URL(`../public/pieces/bx-${nome}/`, import.meta.url);
  mkdirSync(destino, { recursive: true });
  for (const f of readdirSync(origem).filter((x) => x.endsWith('.svg'))) {
    const branca = f[0] === 'w';
    const [a, b, traco] = branca ? [w1, w2, ws] : [b1, b2, bs];
    const fill = branca ? '#fbfaf5' : '#4b4f58';
    const stroke = branca ? '#5f5c54' : '#1f2228';
    let s = readFileSync(new URL(f, origem), 'utf8');
    s = s.replaceAll(`fill="${fill}"`, 'fill="url(#bx)"').replaceAll(stroke, traco)
      .replace('<defs>', `<defs><linearGradient id="bx" x1="0" y1="0" x2="${nome === 'prisma' ? 1 : 0}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
    writeFileSync(new URL(f, destino), s);
  }
}
console.log(Object.keys(SETS).length, 'conjuntos gerados');
