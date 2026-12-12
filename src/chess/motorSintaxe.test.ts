// O Stockfish roda num Web Worker carregado direto de public/engine, fora do Vite (que compila o app
// para es2020). Se esses arquivos usarem sintaxe mais nova, o WebView antigo abre o app mas não o
// motor: a aba Jogar mostra "Não consegui carregar o motor de xadrez" (bug de 2026-12-11).
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { transform, version as esbuildVersion } from 'esbuild';
import { describe, expect, it } from 'vitest';

const DIR = 'public/engine';
const arquivos = readdirSync(DIR).filter((f) => /\.m?js$/.test(f));
const OPTS = { loader: 'js', minifyWhitespace: true } as const;

// Cache do veredito (só de aprovação): mesmo conteúdo + mesma versão do esbuild + mesmas opções
// dão a mesma saída, então reler o resultado é a mesma prova. Fica em node_modules/.cache (o CI
// começa sem ele e roda a conferência completa).
const CACHE_DIR = 'node_modules/.cache/metchess';
const CACHE = `${CACHE_DIR}/motor-es2020.json`;
const lerCache = (): Record<string, true> => {
  try { return JSON.parse(readFileSync(CACHE, 'utf8')); } catch { return {}; }
};
const chave = (src: string) =>
  createHash('sha256').update(`${esbuildVersion}\n${JSON.stringify(OPTS)}\n`).update(src).digest('hex');

describe('motor em public/engine', () => {
  it('tem os dois motores (WASM e asm.js)', () => {
    expect(arquivos).toEqual(expect.arrayContaining(['stockfish-19-lite-single.js', 'stockfish-19-asm.js']));
  });

  it.each(arquivos)('%s não usa sintaxe além de ES2020', async (f) => {
    const src = readFileSync(`${DIR}/${f}`, 'utf8');
    const k = chave(src);
    if (lerCache()[k] === true) return;
    // o esbuild só muda o código ao rebaixar sintaxe: se es2020 == esnext, não há nada novo demais.
    // As duas transformações rodam juntas (o esbuild usa várias threads).
    const [novo, velho] = await Promise.all([
      transform(src, { ...OPTS, target: 'esnext' }),
      transform(src, { ...OPTS, target: 'es2020' }),
    ]);
    expect(velho.code === novo.code, `${f} usa sintaxe nova (ex.: ??=). Rode: node scripts/motor-es2020.mjs`).toBe(true);
    try {
      mkdirSync(CACHE_DIR, { recursive: true });
      writeFileSync(CACHE, JSON.stringify({ ...lerCache(), [k]: true }));
    } catch { /* sem cache: só fica mais lento na próxima vez */ }
  }, 60_000); // o asm.js tem 3,4 MB
});
