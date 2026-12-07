import { useEffect, useState } from 'preact/hooks';
import { anotar } from './sino';
import { tituloPorId } from '../progress/titulos';
import { api, lerConta, salvarConta, type ContaLocal } from '../online/api';

/** Chaves que são do aparelho (conta, push) e não vão para a conta. */
const FORA = new Set(['xt.online.conta', 'xt.push', 'xt.adm.dados', 'xt.prog.em']);
const DADOS_KEY = 'xt.adm.dados';
const SEIS_H = 6 * 3600_000;
/** Disparado quando chegam títulos/conquistas dados pela administração (as telas se redesenham). */
export const EVENTO_DADOS = 'xt:dados-adm';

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
    const novo = JSON.stringify(me.dados ?? []);
    const antes = lerDadosAdm();
    const mudou = localStorage.getItem(DADOS_KEY) !== novo;
    for (const x of me.dados ?? []) if (!antes.includes(x) && localStorage.getItem(DADOS_KEY) !== null) {
      anotar({ id: `adm:${x}:${Date.now()}`, titulo: '🎁 Presente da administração', corpo: x.startsWith('t:') ? `Você ganhou um título: ${tituloPorId(x.slice(2))?.nome ?? x.slice(2)}` : 'Você ganhou uma conquista!', rota: '#/profile' });
    }
    localStorage.setItem(DADOS_KEY, novo);
    if (mudou && typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_DADOS));
    salvarConta({ ...c, admin: me.admin ?? null, temSenha: !!me.temSenha });
    const ult = Number(localStorage.getItem('xt.prog.em') || 0);
    if (me.temSenha && Date.now() - ult > SEIS_H) await enviarProgresso(c);
  } catch { /* sem rede: tenta na próxima */ }
}

/** Presentes da administração chegam sem reabrir o app: busca de novo ao voltar para o app (no máx. 1 vez por minuto). */
export function sincronizarAoVoltar(): void {
  let ult = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - ult < 60_000) return;
    ult = Date.now();
    void sincronizarConta();
  });
}

/** Hook: número que muda quando chegam presentes da administração (use nas dependências do useMemo). */
export function useDadosAdm(): number {
  const [n, setN] = useState(0);
  useEffect(() => { const f = () => setN((v) => v + 1); window.addEventListener(EVENTO_DADOS, f); return () => window.removeEventListener(EVENTO_DADOS, f); }, []);
  return n;
}
