import fs from 'node:fs';
import path from 'node:path';

// Geração determinística das 12 artes adicionais. Somente Node.js nativo + SVG.
const OUT = path.resolve('public/backgrounds');
const SIZE = 2048;
const themes = [
  ['mogno','wood','#8e4934','#4b211d','#1d1114','#d18b68'],
  ['ebano','wood','#34383d','#171b20','#07090c','#8e9aa5'],
  ['marmore-verde','marble','#315e50','#0c332d','#061c1b','#b9cbb0'],
  ['onix','marble','#35333b','#111117','#050509','#d5b77c'],
  ['sala-torneio','hall','#392c29','#171719','#090b10','#e2b77d'],
  ['clube-privado','hall','#4a3428','#201b19','#0c1010','#d4a45e'],
  ['estudio-cinema','studio','#35425b','#111827','#080c16','#b5d4e8'],
  ['azul-petroleo','silk','#237b82','#0d3e4d','#061d2b','#9ce2dc'],
  ['carmesim','silk','#8e2947','#43152e','#160e1d','#ef9b9e'],
  ['ouro-noturno','gold','#b18a45','#44331f','#111116','#f0d69a'],
  ['gotico','gothic','#52677c','#202b3b','#0a101b','#c5d9e7'],
  ['couro','leather','#81563d','#452b22','#1d1412','#d4a17c']
];
function random(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function render(theme) {
  const id = theme[0], type = theme[1], a = theme[2], b = theme[3], c = theme[4], hi = theme[5];
  const rnd = random(Array.from(id).reduce((n, ch) => n + ch.charCodeAt(0), 0));
  const defs = '<linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset=".48" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>' +
    '<radialGradient id="light" cx=".32" cy=".22" r=".82"><stop stop-color="' + hi + '" stop-opacity=".32"/><stop offset="1" stop-color="' + hi + '" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="shade"><stop offset=".38" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".48"/></radialGradient>';
  let art = '';
  if (type === 'wood') {
    for (let i = 0; i < 9; i++) {
      const x = i * 256;
      art += '<rect x="' + x + '" width="256" height="' + SIZE + '" fill="' + (i % 2 ? a : b) + '" opacity=".34"/>';
      art += '<path d="M' + (x + 18) + ' 0 C' + (x - 12) + ' 460 ' + (x + 48) + ' 980 ' + (x + 14) + ' 2048" fill="none" stroke="' + hi + '" stroke-opacity=".12" stroke-width="3"/>';
      for (let j = 0; j < 9; j++) {
        const y = rnd() * SIZE;
        art += '<path d="M' + (x - 30) + ' ' + y + ' C' + (x + 55) + ' ' + (y - 18 + rnd() * 36) + ' ' + (x + 160) + ' ' + (y + 16 - rnd() * 32) + ' ' + (x + 290) + ' ' + (y - 8 + rnd() * 16) + '" fill="none" stroke="' + (j % 2 ? c : hi) + '" stroke-opacity=".14" stroke-width="' + (1 + rnd() * 5) + '"/>';
      }
    }
    art += '<g fill="none" stroke="' + hi + '" opacity=".12"><ellipse cx="560" cy="720" rx="150" ry="48" stroke-width="8"/><ellipse cx="560" cy="720" rx="96" ry="28" stroke-width="4"/><ellipse cx="1540" cy="1510" rx="210" ry="64" stroke-width="8"/></g>';
  } else if (type === 'marble') {
    for (let i = 0; i < 38; i++) {
      const y = rnd() * 2200 - 80, x = rnd() * 1200 - 300, w = 700 + rnd() * 1200;
      art += '<path d="M' + x + ' ' + y + ' C' + (x + w * .22) + ' ' + (y - 120 + rnd() * 240) + ' ' + (x + w * .58) + ' ' + (y + 120 - rnd() * 240) + ' ' + (x + w) + ' ' + (y - 60 + rnd() * 120) + '" fill="none" stroke="' + (i % 5 === 0 ? hi : (i % 2 ? a : c)) + '" stroke-width="' + (i % 5 === 0 ? 1.4 : 3 + rnd() * 9) + '" stroke-opacity=".16"/>';
    }
  } else if (type === 'hall' || type === 'gothic') {
    art += '<path d="M0 0H2048V520Q1024 300 0 520Z" fill="' + c + '" opacity=".65"/><path d="M0 1600Q1024 1360 2048 1600V2048H0Z" fill="#05070b" opacity=".5"/>';
    for (let i = 0; i < 5; i++) {
      const x = 100 + i * 430, w = 260, top = type === 'gothic' ? 90 : 260, base = type === 'gothic' ? 360 : 520;
      art += '<path d="M' + x + ' 1600V' + base + ' Q' + x + ' ' + top + ' ' + (x + w / 2) + ' ' + top + ' Q' + (x + w) + ' ' + top + ' ' + (x + w) + ' ' + base + 'V1600" fill="none" stroke="' + hi + '" stroke-opacity=".18" stroke-width="18"/>';
    }
    art += '<ellipse cx="1024" cy="560" rx="760" ry="420" fill="url(#light)"/>';
  } else if (type === 'studio') {
    art += '<path d="M0 0L760 0 1320 2048H0Z" fill="' + hi + '" opacity=".055"/><path d="M2048 0H1480L920 2048H2048Z" fill="' + hi + '" opacity=".045"/><path d="M0 1560Q1024 1360 2048 1560V2048H0Z" fill="#05070c" opacity=".7"/>';
  } else if (type === 'silk') {
    for (let i = 0; i < 26; i++) {
      const y = i * 86 - 160;
      art += '<path d="M-100 ' + y + ' C420 ' + (y - 260 + rnd() * 180) + ' 780 ' + (y + 260 - rnd() * 160) + ' 1180 ' + (y - 80 + rnd() * 200) + ' S1760 ' + (y - 180 + rnd() * 220) + ' 2200 ' + (y + 30) + '" fill="none" stroke="' + (i % 3 === 0 ? hi : a) + '" stroke-width="' + (8 + rnd() * 32) + '" stroke-opacity=".06"/>';
    }
  } else if (type === 'gold') {
    art += '<circle cx="1024" cy="1024" r="780" fill="none" stroke="' + hi + '" stroke-opacity=".11" stroke-width="2"/><circle cx="1024" cy="1024" r="650" fill="none" stroke="' + hi + '" stroke-opacity=".09"/><path d="M-100 1540Q520 1200 1050 1510T2200 1320" fill="none" stroke="' + hi + '" stroke-width="46" stroke-opacity=".07"/>';
    for (let i = 0; i < 48; i++) art += '<circle cx="' + (rnd() * SIZE) + '" cy="' + (rnd() * SIZE) + '" r="' + (1 + rnd() * 2) + '" fill="' + hi + '" opacity=".28"/>';
  } else {
    art += '<rect x="64" y="64" width="1920" height="1920" rx="52" fill="none" stroke="' + hi + '" stroke-opacity=".28" stroke-width="4" stroke-dasharray="18 20"/><rect x="94" y="94" width="1860" height="1860" rx="40" fill="none" stroke="#050505" stroke-opacity=".25" stroke-width="16"/>';
    for (let i = 0; i < 800; i++) art += '<circle cx="' + (rnd() * SIZE).toFixed(1) + '" cy="' + (rnd() * SIZE).toFixed(1) + '" r="' + (.4 + rnd() * 1.5).toFixed(1) + '" fill="' + (i % 2 ? hi : c) + '" opacity=".08"/>';
  }
  let grain = '';
  for (let i = 0; i < 36; i++) grain += '<circle cx="' + (rnd() * 96).toFixed(1) + '" cy="' + (rnd() * 96).toFixed(1) + '" r="' + (.5 + rnd() * 1.2).toFixed(1) + '" fill="' + hi + '" opacity=".1"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048"><defs>' + defs + '<pattern id="grain" width="96" height="96" patternUnits="userSpaceOnUse">' + grain + '</pattern></defs><rect width="2048" height="2048" fill="url(#base)"/><rect width="2048" height="2048" fill="url(#light)"/>' + art + '<rect width="2048" height="2048" fill="url(#grain)" opacity=".42"/><rect width="2048" height="2048" fill="url(#shade)"/></svg>';
}
fs.mkdirSync(OUT, { recursive: true });
for (const theme of themes) {
  const file = path.join(OUT, theme[0] + '.svg');
  fs.writeFileSync(file, render(theme), 'utf8');
  console.log(theme[0] + ': ' + (fs.statSync(file).size / 1024).toFixed(1) + ' KB');
}
