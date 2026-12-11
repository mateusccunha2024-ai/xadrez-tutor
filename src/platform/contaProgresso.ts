import { useEffect, useState } from 'preact/hooks';
import { anotar } from './sino';
import { tituloPorId } from '../progress/titulos';
import { api, ApiError, lerConta, salvarConta, type ContaLocal } from '../online/api';
import { lerEstado, salvarEstado } from './push';

/** `em` (relógio do servidor) do progresso da conta que este aparelho conhece: vai como base no envio. */
export const PROG_EM_KEY = 'xt.prog.em';
/** Conta em que o envio automático está pausado (entrou numa conta sem progresso: o deste aparelho só sobe se a pessoa pedir). */
export const PROG_PAUSA_KEY = 'xt.prog.pausa';
/** Chaves que são do aparelho (conta, push) e não vão para a conta. */
const FORA = new Set(['xt.online.conta', 'xt.push', 'xt.adm.dados', PROG_EM_KEY, PROG_PAUSA_KEY]);
const DADOS_KEY = 'xt.adm.dados';
/** Chaves ligadas à conta logada: saem ao sair da conta (o progresso do aparelho fica). */
export const CHAVES_DA_CONTA = ['xt.online.conta', PROG_EM_KEY, PROG_PAUSA_KEY, DADOS_KEY, 'xt.perfil.avatar.sync', 'xt.loja.posse', 'xt.jornada.srvxp', 'xt.rank.pos'];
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

type KVR = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const marcarEm = (em: number | null | undefined, s: KVR) => { try { s.setItem(PROG_EM_KEY, String(typeof em === 'number' ? em : Date.now())); } catch { /* sem storage */ } };

/** Resultado do envio: `baixado` = a conta tinha progresso mais novo (de outro aparelho) e ele veio para cá. */
export type ResultadoEnvio = 'enviado' | 'baixado' | 'conflito';
/**
 * Guarda o progresso na conta mandando a versão que o aparelho conhece. Se a conta tem uma mais nova (409):
 * `aoConflito: 'baixar'` traz a da conta; `'avisar'` só devolve 'conflito'. `forcar` substitui sem conferir.
 */
export async function enviarProgresso(c: ContaLocal, o: { aoConflito?: 'baixar' | 'avisar'; forcar?: boolean } = {}, s: KVR & KV = localStorage): Promise<ResultadoEnvio> {
  const base = o.forcar ? undefined : Number(s.getItem(PROG_EM_KEY) || 0) || 0;
  try {
    const r = await api.salvarProgresso(c.token, fotografar(s), base);
    marcarEm(r?.em, s);
    try { s.removeItem(PROG_PAUSA_KEY); } catch { /* sem storage */ }
    return 'enviado';
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 409)) throw e;
    if (o.aoConflito === 'avisar') return 'conflito';
    await baixarProgresso(c, s);
    return 'baixado';
  }
}
/** Traz o progresso guardado na conta (substitui o deste aparelho). Devolve false se a conta não tem nada guardado. */
export async function baixarProgresso(c: ContaLocal, s: KVR = localStorage): Promise<boolean> {
  const r = await api.progresso(c.token);
  if (!r.dados) return false;
  restaurar(JSON.parse(r.dados), s);
  marcarEm(r.em, s);
  try { s.removeItem(PROG_PAUSA_KEY); } catch { /* sem storage */ }
  return true;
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

/** Entrou numa conta que não tem progresso: não sobe o deste aparelho sozinho (pode ser de outra conta). */
export function pausarEnvio(contaId: string, s: Pick<Storage, 'setItem' | 'removeItem'> = localStorage): void {
  try { s.removeItem(PROG_EM_KEY); s.setItem(PROG_PAUSA_KEY, contaId); } catch { /* sem storage */ }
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
      anotar({ id: `adm:${x}:${Date.now()}`, titulo: 'Presente da administração', corpo: x.startsWith('t:') ? `Você ganhou um título: ${tituloPorId(x.slice(2))?.nome ?? x.slice(2)}` : 'Você ganhou uma conquista!', rota: '#/profile' });
    }
    localStorage.setItem(DADOS_KEY, novo);
    if (mudou && typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_DADOS));
    salvarConta({ ...c, admin: me.admin ?? null, temSenha: !!me.temSenha });
    const ult = Number(localStorage.getItem(PROG_EM_KEY) || 0);
    const pausado = localStorage.getItem(PROG_PAUSA_KEY) === c.id;
    // aparelho com progresso velho (outro aparelho guardou um mais novo): traz o da conta em vez de apagar o novo
    if (me.temSenha && !pausado && Date.now() - ult > SEIS_H && (await enviarProgresso(c, { aoConflito: 'baixar' })) === 'baixado' && typeof location !== 'undefined') location.reload();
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
