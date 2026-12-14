// Junta o progresso de dois aparelhos (o deste e o guardado na conta) sem nunca apagar nada.
// Regras: números → maior; listas → união; objetos → chave a chave; sim/não → OU;
// preferências e textos → o mais recente vence (horário de cada chave em `xt.sync.ts`).

/** Horário (ms) da última mudança de cada chave neste aparelho. Vai junto na foto para o merge saber quem é mais novo. */
export const TS_KEY = 'xt.sync.ts';
/** Dados do IndexedDB (rating, partidas, erros, dias de estudo) dentro da foto. */
export const IDB_KEY = 'xt.idb';

/** Preferências: a chave inteira do lado mais recente vence (não mistura). */
export const PREFS = new Set(['xt.settings', 'xt.color', 'xt.fundo', 'xt.titulo', 'xt.mascote.acessorios', 'xt.chesscom.user', 'xt.caminho.objetivo', 'xt.escola.metodo', 'xt.opp', 'xt.tilt.silencio']);
/** Campos de `xt.settings` que são do aparelho: ficam sempre os locais. */
const SETTINGS_LOCAIS = ['installId', 'compra', 'lembrete'] as const;

type Foto = Record<string, string>;
type Ts = Record<string, number>;

export function lerTs(f: Foto): Ts {
  try { const v = JSON.parse(f[TS_KEY] || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v as Ts : {}; } catch { return {}; }
}
const parse = (s: string): { ok: boolean; v: unknown } => { try { return { ok: true, v: JSON.parse(s) }; } catch { return { ok: false, v: s }; } };
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const idDe = (x: unknown): string | null => (obj(x) && (typeof x.id === 'string' || typeof x.id === 'number') ? String(x.id) : null);

/** Junta dois valores JSON. `localNovo`: em conflito de texto/tipo, o local vence. */
export function mesclarValor(a: unknown, b: unknown, localNovo: boolean): unknown {
  if (a === undefined || a === null) return b ?? a;
  if (b === undefined || b === null) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
  if (Array.isArray(a) && Array.isArray(b)) return unirListas(a, b, localNovo);
  if (obj(a) && obj(b)) {
    const o: Record<string, unknown> = { ...a }; // ordem: a do aparelho primeiro (resultado igual ao local quando a conta não traz nada novo)
    for (const k of Object.keys(b)) o[k] = k in a ? mesclarValor(a[k], b[k], localNovo) : b[k];
    return o;
  }
  return localNovo ? a : b;
}

function unirListas(a: unknown[], b: unknown[], localNovo: boolean): unknown[] {
  if ([...a, ...b].every((x) => idDe(x) !== null)) {
    const out = a.slice();
    const pos = new Map(a.map((x, i) => [idDe(x)!, i]));
    for (const x of b) {
      const i = pos.get(idDe(x)!);
      if (i === undefined) { pos.set(idDe(x)!, out.length); out.push(x); } else out[i] = mesclarValor(out[i], x, localNovo);
    }
    return out;
  }
  const vistos = new Set(a.map((x) => JSON.stringify(x)));
  const out = a.slice();
  for (const x of b) { const k = JSON.stringify(x); if (!vistos.has(k)) { vistos.add(k); out.push(x); } }
  return out;
}

/** Junta uma chave do localStorage (texto). */
export function mesclarChave(k: string, a: string | undefined, b: string | undefined, tsA: number, tsB: number): string | undefined {
  if (a === undefined) return b;
  if (b === undefined || a === b) return a;
  const localNovo = tsA > tsB; // empate (ex.: foto antiga sem horário): a conta vence
  if (k === IDB_KEY) return mesclarIdb(a, b);
  const pa = parse(a), pb = parse(b);
  if (PREFS.has(k)) {
    if (k === 'xt.settings' && obj(pa.v) && obj(pb.v)) {
      const venc = { ...(localNovo ? pa.v : pb.v) } as Record<string, unknown>;
      for (const c of SETTINGS_LOCAIS) if (c in pa.v) venc[c] = pa.v[c]; else delete venc[c];
      if (pa.v.onboarded || pb.v.onboarded) venc.onboarded = true;
      return JSON.stringify(venc);
    }
    return localNovo ? a : b;
  }
  if (!pa.ok || !pb.ok) return localNovo ? a : b;
  // revisão das aberturas: por linha vence o treino mais recente (um erro novo não é desfeito pelo outro aparelho)
  if (k === 'xt.aberturas' && obj(pa.v) && obj(pb.v)) {
    const o: Record<string, unknown> = { ...pa.v };
    for (const [id, f] of Object.entries(pb.v)) {
      const meu = o[id];
      if (!obj(meu) || (obj(f) && Number(f.at) > Number(meu.at))) o[id] = f;
    }
    return JSON.stringify(o);
  }
  return JSON.stringify(mesclarValor(pa.v, pb.v, localNovo));
}

/** Junta duas fotos inteiras. Nenhuma chave some: o resultado tem a união das chaves. */
export function mesclarFotos(local: Foto, conta: Foto): Foto {
  const ta = lerTs(local), tb = lerTs(conta);
  const out: Foto = {};
  for (const k of new Set([...Object.keys(conta), ...Object.keys(local)])) {
    if (k === TS_KEY) continue;
    const v = mesclarChave(k, local[k], conta[k], ta[k] ?? 0, tb[k] ?? 0);
    if (v !== undefined) out[k] = v;
  }
  const ts: Ts = { ...tb };
  for (const [k, v] of Object.entries(ta)) ts[k] = Math.max(v, ts[k] ?? 0);
  if (Object.keys(ts).length) out[TS_KEY] = JSON.stringify(ts);
  return out;
}

// ------------------------------------------------------------------ IndexedDB (backup do Progress)
type Backup = { version: number; exportedAt?: number; data: Record<string, Record<string, unknown>> };
const lerBackup = (s: string): Backup | null => { const p = parse(s); return p.ok && obj(p.v) && obj((p.v as Backup).data) ? p.v as Backup : null; };

/** Junta dois backups do IndexedDB (mesmo formato de `Progress.exportJson`). */
export function mesclarIdb(a: string, b: string): string {
  const A = lerBackup(a), B = lerBackup(b);
  if (!A || !B || A.version !== B.version) return A ? a : b;
  const data: Record<string, Record<string, unknown>> = {};
  for (const c of new Set([...Object.keys(A.data), ...Object.keys(B.data)])) {
    const ca = obj(A.data[c]) ? A.data[c] : {}, cb = obj(B.data[c]) ? B.data[c] : {};
    const col: Record<string, unknown> = { ...ca };
    for (const k of Object.keys(cb)) col[k] = k in ca ? mesclarRegistro(c, k, ca[k], cb[k]) : cb[k];
    data[c] = col;
  }
  return JSON.stringify({ version: A.version, exportedAt: Math.max(A.exportedAt ?? 0, B.exportedAt ?? 0), data });
}

function mesclarRegistro(col: string, k: string, a: unknown, b: unknown): unknown {
  if (!obj(a) || !obj(b)) return a ?? b;
  if (col === 'profile' && k === 'me') {
    // rating: fica o do perfil com mais partidas contadas (o mais avançado); o nome, o que não é o padrão
    const pa = Number(a.partidas) || 0, pb = Number(b.partidas) || 0;
    const [venc, outro] = pb > pa ? [{ ...b }, a] : [{ ...a }, b];
    if (venc.nome === 'Aluno' && typeof outro.nome === 'string') venc.nome = outro.nome;
    return venc;
  }
  if (col === 'profile' || col === 'games') return a; // meta diária: a deste aparelho; mesma partida (mesmo id): igual
  if (col === 'puzzleStats' && typeof a.atualizadoEm === 'number' && typeof b.atualizadoEm === 'number') {
    return { ...(b.atualizadoEm > a.atualizadoEm ? b : a), acertos: Math.max(Number(a.acertos) || 0, Number(b.acertos) || 0), erros: Math.max(Number(a.erros) || 0, Number(b.erros) || 0) };
  }
  return mesclarValor(a, b, false);
}

/** Impressão digital curta da foto (para não reenviar o que a conta já tem). */
export function hashFoto(f: Foto): string {
  let h = 0x811c9dc5;
  for (const k of Object.keys(f).sort()) {
    const s = k + '\u0000' + f[k] + '\u0001';
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  }
  return (h >>> 0).toString(36) + ':' + Object.keys(f).length;
}
