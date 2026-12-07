// Junta as falas FIXAS do Clever Hans (frases, Escola, lições) em public/voz/falas.json para gravar no Voice Studio.
// Uso: npx tsx scripts/voz-falas.ts
import { writeFileSync } from 'node:fs';
import { CHECAGENS, FRASES, PORQUES, REGRAS } from '../src/coach/persona';
import { CHECAGEM_RAZAO, REGRA_RAZAO } from '../src/screens/train/escolaPorque';
import { DICAS_ESCADA } from '../src/screens/train/escolaDicas';
import * as escola from '../src/content/escola';
import * as licoes from '../src/content/lessons';
import { normalizarFala, vozId } from '../src/platform/vozid';

const falas = new Map<string, string>();
const ehFala = (s: string) => s.length >= 12 && s.length <= 600 && /\s/.test(s) && /[a-zà-ú]{3}/i.test(s) && !/^[rnbqkpRNBQKP1-8/]+ [wb] /.test(s) && !s.includes('${');
function coletar(v: unknown, vistos = new Set<unknown>()): void {
  if (typeof v === 'string') { const t = normalizarFala(v); if (ehFala(t)) falas.set(vozId(t), t); return; }
  if (!v || typeof v !== 'object' || vistos.has(v)) return;
  vistos.add(v);
  for (const x of Array.isArray(v) ? v : Object.values(v)) coletar(x, vistos);
}
coletar(FRASES); coletar(REGRAS); coletar(PORQUES); coletar(CHECAGENS); coletar(REGRA_RAZAO); coletar(CHECAGEM_RAZAO); coletar(DICAS_ESCADA); coletar(escola); coletar(licoes);
const lista = [...falas].map(([id, texto]) => ({ id, texto }));
writeFileSync('public/voz/falas.json', JSON.stringify(lista, null, 1));
console.log(`${lista.length} falas, ${lista.reduce((n, f) => n + f.texto.length, 0)} caracteres → public/voz/falas.json`);
