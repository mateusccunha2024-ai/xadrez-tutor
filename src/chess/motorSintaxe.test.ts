// O Stockfish roda num Web Worker carregado direto de public/engine, fora do Vite (que compila o app
// para es2020). Se esses arquivos usarem sintaxe mais nova, o WebView antigo abre o app mas não o
// motor: a aba Jogar mostra "Não consegui carregar o motor de xadrez" (bug de 2026-12-11).
import { readdirSync, readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

const DIR = 'public/engine';
const arquivos = readdirSync(DIR).filter((f) => /\.m?js$/.test(f));

describe('motor em public/engine', () => {
  it('tem os dois motores (WASM e asm.js)', () => {
    expect(arquivos).toEqual(expect.arrayContaining(['stockfish-19-lite-single.js', 'stockfish-19-asm.js']));
  });

  it.each(arquivos)('%s não usa sintaxe além de ES2020', (f) => {
    const src = readFileSync(`${DIR}/${f}`, 'utf8');
    // o esbuild só muda o código ao rebaixar sintaxe: se es2020 == esnext, não há nada novo demais
    const opts = { loader: 'js', minifyWhitespace: true } as const;
    const novo = transformSync(src, { ...opts, target: 'esnext' }).code;
    const velho = transformSync(src, { ...opts, target: 'es2020' }).code;
    expect(velho === novo, `${f} usa sintaxe nova (ex.: ??=). Rode: node scripts/motor-es2020.mjs`).toBe(true);
  }, 60_000); // o asm.js tem 3,4 MB
});
