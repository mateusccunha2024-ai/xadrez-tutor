// Copia o Stockfish do pacote npm para public/engine, rebaixando a sintaxe para ES2020.
// Por quê: o pacote usa ??=, ||= e &&= (ES2021, Chrome 85+). Em WebView antigo o app abre
// (o Vite compila para es2020), mas o worker do motor dá erro de sintaxe e a aba Jogar mostra
// "Não consegui carregar o motor de xadrez". Rode depois de atualizar o pacote stockfish:
//   node scripts/motor-es2020.mjs
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

const ORIGEM = 'node_modules/stockfish/bin';
const DESTINO = 'public/engine';
const JS = ['stockfish-19-lite-single.js', 'stockfish-19-asm.js'];

for (const f of JS) {
  const src = readFileSync(`${ORIGEM}/${f}`, 'utf8');
  // só espaços e sintaxe: não renomeia nada (o código do Emscripten procura nomes globais)
  const licenca = src.match(/^\/\*![\s\S]*?\*\//)?.[0];
  if (!licenca) throw new Error(`${f}: cabeçalho de licença (GPL) não encontrado`);
  const { code } = transformSync(src.slice(licenca.length), { loader: 'js', target: 'es2020', minifyWhitespace: true, legalComments: 'none' });
  writeFileSync(`${DESTINO}/${f}`, `${licenca}\n${code}`);
  console.log(`${f}: ${src.length} -> ${code.length} bytes`);
}
copyFileSync(`${ORIGEM}/stockfish-19-lite-single.wasm`, `${DESTINO}/stockfish-19-lite-single.wasm`);
