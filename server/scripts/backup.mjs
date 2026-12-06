// Backup do servidor: lista as contas pela API da Cloudflare e baixa tudo pelo próprio servidor (ADMIN_SECRET).
import { writeFileSync } from 'node:fs';
const API = 'https://api.cloudflare.com/client/v4';
const { CLOUDFLARE_API_TOKEN: T, ADMIN_SECRET: S, SERVIDOR } = process.env;
if (!T || !S || !SERVIDOR) throw new Error('Faltam CLOUDFLARE_API_TOKEN, ADMIN_SECRET ou SERVIDOR.');
const cf = async (p) => { const j = await (await fetch(API + p, { headers: { authorization: `Bearer ${T}` } })).json(); if (!j.success) throw new Error(`${p}: ${JSON.stringify(j.errors)}`); return j; };
const sv = async (m, p, b) => {
  const r = await fetch(SERVIDOR + p, { method: m, headers: { authorization: `Bearer ${S}`, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  if (!r.ok) throw new Error(`${p}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
const lotes = (l, n = 40) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

const acc = (await cf('/accounts')).result[0].id;
const ns = (await cf(`/accounts/${acc}/workers/durable_objects/namespaces?per_page=100`)).result.find((n) => n.class === 'Conta' && n.script === 'xadrez-tutor-server');
if (!ns) throw new Error('Namespace Conta não encontrado.');
const ids = [];
for (let cursor = ''; ;) {
  const j = await cf(`/accounts/${acc}/workers/durable_objects/namespaces/${ns.id}/objects?limit=1000${cursor ? `&cursor=${cursor}` : ''}`);
  ids.push(...j.result.filter((o) => o.hasStoredData !== false).map((o) => o.id));
  cursor = j.result_info?.cursor;
  if (!cursor || !j.result.length) break;
}
const contas = {};
for (const l of lotes(ids)) Object.assign(contas, (await sv('POST', '/online/admin/backup/contas', { ids: l })).objetos);
const nomesChat = [...new Set(Object.values(contas).flatMap((d) => (d?.soc?.conversas ?? []).map((c) => c.id)).filter(Boolean))];
const chats = {};
for (const l of lotes(nomesChat)) Object.assign(chats, (await sv('POST', '/online/admin/backup/chats', { nomes: l })).chats);
const kv = [];
for (let cursor = ''; ;) {
  const j = await sv('GET', `/online/admin/backup/kv${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  kv.push(...j.chaves);
  if (!j.cursor) break;
  cursor = j.cursor;
}
writeFileSync('backup.json', JSON.stringify({ versao: 1, em: new Date().toISOString(), contas, chats, kv }));
const nContas = Object.values(contas).filter((d) => d?.c).length;
console.log(`Backup: ${nContas} contas (${ids.length} objetos), ${Object.keys(chats).length} conversas, ${kv.length} chaves KV.`);
