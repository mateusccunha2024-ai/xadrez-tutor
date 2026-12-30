// Gera dist-update/update.json para o release atual (lido pelo app para avisar de versão nova).
// Uso: node scripts/make-update-json.mjs <repo> <run_number> [id_nativo] [versao_minima_obrigatoria]
// Com o id nativo, o app só avisa de APK novo quando a parte nativa mudou (o resto chega pela atualização web).
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [repo, run, nativo, minima] = process.argv.slice(2);
if (!repo || !/^\d+$/.test(run ?? '')) throw new Error('uso: make-update-json.mjs <owner/repo> <run_number> [id_nativo]');
if (nativo && !/^[0-9a-f]{16,64}$/.test(nativo)) throw new Error('id nativo inválido');
if (minima && (!/^\d+$/.test(minima) || Number(minima) < 1 || Number(minima) > Number(run))) throw new Error('versão mínima obrigatória inválida');
const name = `0.1.${run}`;
const base = `https://github.com/${repo}/releases/download/v${name}`;

// notas: itens da primeira seção do CHANGELOG
const lines = readFileSync('docs/CHANGELOG.md', 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('## '));
const notas = [];
for (const l of lines.slice(start + 1)) {
  if (l.startsWith('## ')) break;
  if (l.startsWith('- ')) notas.push(l.slice(2).replace(/[`*]/g, '').trim());
}

const id = createHash('sha256').update(readFileSync('public/data/puzzles.json')).digest('hex').slice(0, 16);
mkdirSync('dist-update', { recursive: true });
writeFileSync('dist-update/update.json', JSON.stringify({
  versionCode: Number(run),
  versionName: name,
  apkUrl: `${base}/xadrez-tutor-${name}.apk`,
  notas: notas.slice(0, 5),
  conteudo: { id, puzzlesUrl: `${base}/puzzles.json` },
  ...(nativo ? { nativeId: nativo } : {}),
  ...(minima ? { minVersionCode: Number(minima) } : {}),
}, null, 2));
console.log(id);
