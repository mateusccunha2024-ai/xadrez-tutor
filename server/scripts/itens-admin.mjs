// Gera src/admin-itens.ts (títulos e conquistas do app) para o painel web /admin. Rodar: node scripts/itens-admin.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = new URL('../../', import.meta.url);
const tit = readFileSync(new URL('src/progress/titulos.ts', raiz), 'utf8');
const med = readFileSync(new URL('src/platform/achievements.ts', raiz), 'utf8');
const itens = [
  ...[...tit.matchAll(/^\s+n\('([\w-]+)', '([^']+)'/gm)].map((m) => ({ id: `t:${m[1]}`, nome: m[2] })),
  ...[...med.matchAll(/^\s+alvo\('[^']*', '([\w-]+)', '([^']+)'/gm)].map((m) => ({ id: `m:${m[1]}`, nome: m[2] })),
];
writeFileSync(new URL('../src/admin-itens.ts', import.meta.url), `// GERADO por scripts/itens-admin.mjs (títulos e conquistas do app). Não editar à mão.\nexport const ITENS_ADMIN: { id: string; nome: string }[] = ${JSON.stringify(itens)};\n`);
console.log(`${itens.length} itens`);
