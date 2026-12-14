// Gera src/content/aberturas/dados.json a partir do banco aberto do Lichess (CC0).
// Uso: node scripts/aberturas.mjs [pasta-com-a..e.tsv]   (sem pasta, baixa do GitHub)
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';
const ler = async (f) => (process.argv[2] ? readFileSync(`${process.argv[2]}/${f}`, 'utf8') : (await fetch(BASE + f)).text());

const raiz = { kids: new Map(), n: 0 };
let total = 0;
for (const l of ['a', 'b', 'c', 'd', 'e']) {
  for (const linha of (await ler(`${l}.tsv`)).split('\n').slice(1)) {
    const [eco, nome, pgn] = linha.trim().split('\t');
    if (!pgn) continue;
    const jogo = new Chess();
    let no = raiz;
    for (const lance of pgn.split(/\s+/).filter((t) => !/^\d+\./.test(t))) {
      const { san } = jogo.move(lance);
      no.n++;
      if (!no.kids.has(san)) no.kids.set(san, { kids: new Map(), n: 0 });
      no = no.kids.get(san);
    }
    no.n++;
    no.eco = eco;
    no.nome = nome;
    total++;
  }
}
// filhos do mais explorado ao menos: o primeiro é a linha principal
const sair = (no) => [...no.kids.entries()].sort((a, b) => b[1].n - a[1].n)
  .map(([san, k]) => (k.nome ? [san, sair(k), k.eco, k.nome] : [san, sair(k)]));
writeFileSync(new URL('../src/content/aberturas/dados.json', import.meta.url), JSON.stringify(sair(raiz)));
console.log(`${total} linhas`);
