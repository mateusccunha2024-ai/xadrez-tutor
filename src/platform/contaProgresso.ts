import { useEffect, useState } from 'preact/hooks';
import { anotar } from './sino';
import { tituloPorId } from '../progress/titulos';
import { api, ApiError, lerConta, salvarConta, type ContaLocal } from '../online/api';
import { lerEstado, salvarEstado } from './push';
import { hashFoto, IDB_KEY, mesclarFotos } from './sincMerge';

/** `em` (relógio do servidor) do progresso da conta que este aparelho conhece: vai como base no envio. */
export const PROG_EM_KEY = 'xt.prog.em';
/** Antigo: envio pausado. Não é mais usado (o progresso sempre se junta ao da conta); só é limpo. */
export const PROG_PAUSA_KEY = 'xt.prog.pausa';
/** Impressão digital da última foto que a conta recebeu (não reenvia o que ela já tem). */
export const PROG_HASH_KEY = 'xt.prog.hash';
/** '1' = há mudança que ainda não subiu (sobrevive a fechar o app e a ficar sem rede). */
export const PROG_SUJO_KEY = 'xt.prog.sujo';
const DADOS_KEY = 'xt.adm.dados';
/** Chaves que são do aparelho (conta, push, filas, caches do servidor) e não vão para a conta. */
const FORA = new Set(['xt.online.conta', 'xt.push', DADOS_KEY, PROG_EM_KEY, PROG_PAUSA_KEY, PROG_HASH_KEY, PROG_SUJO_KEY,
  'xt.moedas.pendentes', 'xt.loja.posse', 'xt.jornada.srvxp', 'xt.rank.pos', 'xt.autobackup', 'xt.update', 'xt.online.url',
  'xt.review.input', 'xt.review.pgn', 'xt.review.result', 'xt.push.soneca', 'xt.perfil.avatar.sync', IDB_KEY]);
/** Chaves ligadas à conta logada: saem ao sair da conta (o progresso do aparelho fica). */
export const CHAVES_DA_CONTA = ['xt.online.conta', PROG_EM_KEY, PROG_PAUSA_KEY, PROG_HASH_KEY, PROG_SUJO_KEY, DADOS_KEY, 'xt.perfil.avatar.sync', 'xt.loja.posse', 'xt.jornada.srvxp', 'xt.rank.pos'];
/** Disparado quando chegam títulos/conquistas dados pela administração (as telas se redesenham). */
export const EVENTO_DADOS = 'xt:dados-adm';
/** Ligado enquanto o merge grava no aparelho (o salvamento automático não conta isso como mudança). */
export const silencio = { on: false };

type KV = Pick<Storage, 'getItem' | 'setItem' | 'key' | 'length'>;
type KVR = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Arm = KV & KVR;
/** O IndexedDB do aluno (rating, partidas, erros, dias): só exportar e importar. */
export interface Idb { exportJson(): Promise<string>; importJson(json: string): Promise<void> }
const idbPadrao = async (): Promise<Idb> => (await import('../services')).getProgress();

/** Esta chave vai para a conta? */
export const sincroniza = (k: string): boolean => k.startsWith('xt.') && !FORA.has(k);

/** Foto do progresso deste aparelho no localStorage (Escola, puzzles, títulos, ajustes...). */
export function fotografar(s: KV = localStorage): Record<string, string> {
  const o: Record<string, string> = {};
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && sincroniza(k)) { const v = s.getItem(k); if (v !== null) o[k] = v; }
  }
  return o;
}
/** Foto completa: localStorage + IndexedDB. Grande demais: tira os lances das partidas antigas. */
export async function fotoCompleta(s: KV = localStorage, idb?: Idb): Promise<Record<string, string>> {
  const o = fotografar(s);
  try {
    let j = await (idb ?? (await idbPadrao())).exportJson();
    if (j.length > 900_000) {
      const b = JSON.parse(j) as { data?: { games?: Record<string, { uci?: unknown }> } };
      for (const g of Object.values(b.data?.games ?? {})) delete g.uci;
      j = JSON.stringify(b);
    }
    const d = (JSON.parse(j) as { data?: Record<string, object> }).data ?? {};
    if (Object.values(d).some((c) => c && Object.keys(c).length)) o[IDB_KEY] = j;
  } catch { /* sem IndexedDB: vai só o localStorage */ }
  return o;
}
/** Só as chaves que vão para a conta (tira as de aparelho que fotos de APKs antigos traziam). */
const filtrar = (f: Record<string, string>) => Object.fromEntries(Object.entries(f).filter(([k, v]) => (k === IDB_KEY || sincroniza(k)) && typeof v === 'string'));

const mesmosDados = (a: string, b: string) => { try { return JSON.stringify(JSON.parse(a).data) === JSON.stringify(JSON.parse(b).data); } catch { return false; } };
/** Grava a foto juntada no aparelho (só o que mudou). Devolve se algo mudou aqui. */
export async function aplicarFoto(f: Record<string, string>, s: KVR, idb?: Idb, idbLocal?: string): Promise<boolean> {
  let mudou = false;
  silencio.on = true;
  try {
    for (const [k, v] of Object.entries(f)) {
      if (k === IDB_KEY) {
        if (v === idbLocal || (idbLocal && mesmosDados(v, idbLocal))) continue;
        try { await (idb ?? (await idbPadrao())).importJson(v); mudou = true; } catch { /* backup inválido: fica o do aparelho */ }
      } else if (sincroniza(k) && s.getItem(k) !== v) { s.setItem(k, v); mudou = true; }
    }
  } finally { silencio.on = false; }
  return mudou;
}

/** Restaura sem juntar (usado pela administração/backup antigo). */
export function restaurar(o: unknown, s: Pick<Storage, 'setItem'> = localStorage): number {
  if (!o || typeof o !== 'object') return 0;
  let n = 0;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (sincroniza(k) && typeof v === 'string') { s.setItem(k, v); n++; }
  }
  return n;
}

/** Títulos (t:id) e conquistas (m:id) dados pela administração. */
export function lerDadosAdm(s: Pick<Storage, 'getItem'> = localStorage): string[] {
  try { const v = JSON.parse(s.getItem(DADOS_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}

const marcarEm = (em: number | null | undefined, s: KVR) => { try { s.setItem(PROG_EM_KEY, String(typeof em === 'number' ? em : Date.now())); } catch { /* sem storage */ } };
const guardar = (s: KVR, k: string, v: string) => { try { s.setItem(k, v); } catch { /* sem storage */ } };

/** Resultado: `enviado` = a conta recebeu a foto; `mudouLocal` = veio progresso de outro aparelho (recarregar as telas). */
export interface ResultadoSinc { enviado: boolean; mudouLocal: boolean; contaTinha: boolean }

/**
 * Junta o progresso deste aparelho com o da conta e guarda o resultado nos dois lados. NUNCA apaga:
 * manda com a versão conhecida (`base`); se outro aparelho guardou antes (409), baixa, junta e manda de novo.
 * `puxar`: baixa primeiro (login, ou a conta tem versão mais nova que a deste aparelho).
 */
export async function sincronizar(c: ContaLocal, o: { puxar?: boolean } = {}, s: Arm = localStorage, idb?: Idb): Promise<ResultadoSinc> {
  let base = o.puxar ? -1 : Number(s.getItem(PROG_EM_KEY) || 0) || 0;
  const local = await fotoCompleta(s, idb);
  let foto = local;
  let mudouLocal = false, contaTinha = false;
  if (!o.puxar && hashFoto(foto) === s.getItem(PROG_HASH_KEY)) return { enviado: false, mudouLocal, contaTinha: true };
  for (let tent = 0; tent < 4; tent++) {
    if (base >= 0) {
      try {
        const r = await api.salvarProgresso(c.token, foto, base);
        marcarEm(r?.em, s);
        guardar(s, PROG_HASH_KEY, hashFoto(foto));
        try { s.removeItem(PROG_PAUSA_KEY); } catch { /* sem storage */ }
        return { enviado: true, mudouLocal, contaTinha };
      } catch (e) { if (!(e instanceof ApiError && e.status === 409)) throw e; }
    }
    // a conta tem versão mais nova: junta com ela (a deste aparelho nunca se perde)
    const r = await api.progresso(c.token);
    base = typeof r.em === 'number' ? r.em : 0;
    if (!r.dados) continue; // conta vazia: manda a deste aparelho
    contaTinha = true;
    const conta = filtrar(JSON.parse(r.dados) as Record<string, string>);
    foto = filtrar(mesclarFotos(foto, conta));
    mudouLocal = (await aplicarFoto(foto, s, idb, local[IDB_KEY])) || mudouLocal;
    if (hashFoto(foto) === hashFoto(conta)) { // nada novo para a conta: não gasta escrita
      marcarEm(r.em, s);
      guardar(s, PROG_HASH_KEY, hashFoto(foto));
      return { enviado: false, mudouLocal, contaTinha };
    }
  }
  throw new ApiError(409, 'Outro aparelho está guardando ao mesmo tempo. Tente de novo.', 'progresso_desatualizado');
}

/**
 * Sai da conta neste aparelho: tira o token de push da conta no servidor (melhor esforço), desliga os avisos
 * e apaga as chaves ligadas à conta. O progresso do aparelho (Escola, puzzles...) fica.
 */
export async function sairDaConta(s: KVR = localStorage, remover: (token: string, push: string) => Promise<unknown> = api.removerPush): Promise<void> {
  const c = lerConta(s);
  const { token } = lerEstado(s);
  if (c && token) { try { await remover(c.token, token); } catch { /* sem rede: o servidor troca o dono quando outra conta registrar o token */ } }
  // sem `desligou`: entrando em outra conta, o push volta a ser registrado nela ao abrir o app
  salvarEstado({ ativo: false, token: undefined }, s);
  for (const k of CHAVES_DA_CONTA) { try { s.removeItem(k); } catch { /* sem storage */ } }
}

/** Ao abrir o app: atualiza ADM/senha/itens dados e traz o progresso que outro aparelho guardou (juntando). */
export async function sincronizarConta(): Promise<void> {
  const c = lerConta();
  if (!c) return;
  try {
    const me = await api.me(c.token);
    const novo = JSON.stringify(me.dados ?? []);
    const antes = lerDadosAdm();
    const mudou = localStorage.getItem(DADOS_KEY) !== novo;
    for (const x of me.dados ?? []) if (!antes.includes(x) && localStorage.getItem(DADOS_KEY) !== null) {
      anotar({ id: `adm:${x}:${Date.now()}`, titulo: 'Presente da administração', corpo: x.startsWith('t:') ? `Você ganhou um título: ${tituloPorId(x.slice(2))?.nome ?? x.slice(2)}` : 'Você ganhou uma conquista!', rota: '#/profile' });
    }
    localStorage.setItem(DADOS_KEY, novo);
    if (mudou && typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_DADOS));
    salvarConta({ ...c, admin: me.admin ?? null, temSenha: !!me.temSenha });
    if (!me.temSenha) return;
    // versão antiga pausava o envio (conta vazia): agora junta e sobe
    if (localStorage.getItem(PROG_PAUSA_KEY) !== null) { localStorage.removeItem(PROG_PAUSA_KEY); localStorage.setItem(PROG_SUJO_KEY, '1'); }
    const ult = Number(localStorage.getItem(PROG_EM_KEY) || 0);
    // a conta tem versão mais nova (outro aparelho guardou): baixa (só leitura) e junta; sobe só se este tiver algo a mais
    if (typeof me.progEm === 'number' && me.progEm > ult) {
      const r = await sincronizar(c, { puxar: true });
      if (r.mudouLocal && typeof location !== 'undefined') location.reload();
    }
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
