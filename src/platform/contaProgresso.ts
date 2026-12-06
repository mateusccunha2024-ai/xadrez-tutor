import { api, lerConta, salvarConta, type ContaLocal } from '../online/api';

/** Chaves que são do aparelho (conta, push) e não vão para a conta. */
const FORA = new Set(['xt.online.conta', 'xt.push', 'xt.adm.dados', 'xt.prog.em']);
const DADOS_KEY = 'xt.adm.dados';
const SEIS_H = 6 * 3600_000;

type KV = Pick<Storage, 'getItem' | 'setItem' | 'key' | 'length'>;

/** Foto de todo o progresso deste aparelho (Escola, puzzles, partidas, títulos, ajustes...). */
export function fotografar(s: KV = localStorage): Record<string, string> {
  const o: Record<string, string> = {};
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && k.startsWith('xt.') && !FORA.has(k)) { const v = s.getItem(k); if (v !== null) o[k] = v; }
  }
  return o;
}
export function restaurar(o: unknown, s: Pick<Storage, 'setItem'> = localStorage): number {
  if (!o || typeof o !== 'object') return 0;
  let n = 0;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (k.startsWith('xt.') && !FORA.has(k) && typeof v === 'string') { s.setItem(k, v); n++; }
  }
  return n;
}

/** Títulos (t:id) e conquistas (m:id) dados pela administração. */
export function lerDadosAdm(s: Pick<Storage, 'getItem'> = localStorage): string[] {
  try { const v = JSON.parse(s.getItem(DADOS_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}

export async function enviarProgresso(c: ContaLocal): Promise<void> {
  await api.salvarProgresso(c.token, fotografar());
  try { localStorage.setItem('xt.prog.em', String(Date.now())); } catch { /* sem storage */ }
}
/** Traz o progresso guardado na conta (substitui o deste aparelho). Devolve false se a conta não tem nada guardado. */
export async function baixarProgresso(c: ContaLocal): Promise<boolean> {
  const r = await api.progresso(c.token);
  if (!r.dados) return false;
  restaurar(JSON.parse(r.dados));
  return true;
}

/** Ao abrir o app: atualiza ADM/senha/itens dados e, com senha, guarda o progresso na conta a cada 6 h. */
export async function sincronizarConta(): Promise<void> {
  const c = lerConta();
  if (!c) return;
  try {
    const me = await api.me(c.token);
    localStorage.setItem(DADOS_KEY, JSON.stringify(me.dados ?? []));
    salvarConta({ ...c, admin: me.admin ?? null, temSenha: !!me.temSenha });
    const ult = Number(localStorage.getItem('xt.prog.em') || 0);
    if (me.temSenha && Date.now() - ult > SEIS_H) await enviarProgresso(c);
  } catch { /* sem rede: tenta na próxima */ }
}
