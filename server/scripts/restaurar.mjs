// Restaura o backup.json no servidor novo (ADMIN_SECRET igual ao do backup).
import { readFileSync } from 'node:fs';
const { ADMIN_SECRET: S, SERVIDOR } = process.env;
if (!S || !SERVIDOR) throw new Error('Faltam ADMIN_SECRET ou SERVIDOR.');
const sv = async (p, b) => {
  const r = await fetch(SERVIDOR + p, { method: 'POST', headers: { authorization: `Bearer ${S}`, 'content-type': 'application/json' }, body: JSON.stringify(b) });
  if (!r.ok) throw new Error(`${p}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
const lotes = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));
const bk = JSON.parse(readFileSync('backup.json', 'utf8'));
const objs = Object.values(bk.contas);
// conta: nome = c.id; reserva de apelido trocado: nome = c.alias do dono
const aliasDe = Object.fromEntries(objs.filter((d) => d?.c?.alias).map((d) => [d.c.id, d.c.alias]));
const contas = objs.map((d) => (d?.c ? { nome: d.c.id, dados: d } : d?.alias && aliasDe[d.alias.dono] ? { nome: aliasDe[d.alias.dono], dados: d } : null)).filter(Boolean);
let n = 0;
for (const l of lotes(contas, 5)) n += (await sv('/online/admin/restaurar/conta', { objetos: l })).ok;
let c = 0;
for (const l of lotes(Object.entries(bk.chats).map(([nome, dados]) => ({ nome, dados })), 10)) c += (await sv('/online/admin/restaurar/chat', { objetos: l })).ok;
let k = 0;
for (const l of lotes(bk.kv, 40)) k += (await sv('/online/admin/restaurar/kv', { chaves: l })).ok;
console.log(`Restaurado: ${n} objetos de conta, ${c} conversas, ${k} chaves KV (de backup de ${bk.em}).`);
