// Baixa os modelos Maia-1 (ONNX, GPL-3) do Hugging Face para public/models/.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models');
await mkdir(dir, { recursive: true });
for (const lvl of [1100, 1500, 1900]) {
  const out = join(dir, `maia-${lvl}.onnx`);
  try { if ((await stat(out)).size > 1e6) { console.log('ok', out); continue; } } catch {}
  const url = `https://huggingface.co/shermansiu/maia-${lvl}/resolve/main/model.onnx`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  await writeFile(out, Buffer.from(await r.arrayBuffer()));
  console.log('baixado', out);
}
