// Salvamento automático do progresso na conta: junta as mudanças e sobe em lote.
// Quando: 30 s depois da última mudança, 5 s depois de terminar lição/partida, ao pausar o app e ao voltar a rede.
// Barato: no máximo 1 envio a cada 3 min (ao pausar, 30 s) e nada se a conta já tem a mesma foto.
// Sem rede: fica marcado em `xt.prog.sujo` (sobrevive a fechar o app) e sobe quando a conexão voltar.
import { lerConta } from '../online/api';
import { PROG_SUJO_KEY, silencio, sincroniza, sincronizar } from './contaProgresso';
import { TS_KEY } from './sincMerge';

export const ESPERA = 30_000;
export const ESPERA_MARCO = 5_000;
export const INTERVALO = 3 * 60_000;
export const INTERVALO_PAUSA = 30_000;
const NOVA_TENTATIVA = 2 * 60_000;
/** Evento do IndexedDB (partida salva, erro novo, dia de estudo): `detail.marco` = fim de partida. */
export const EVENTO_IDB = 'xt:idb';
/** Mudanças nestas chaves = fim de lição/etapa: sobe logo. */
export const MARCOS = new Set(['xt.lessons', 'xt.escola', 'xt.escola.finais', 'xt.escola.desafio', 'xt.escola.provaSeg', 'xt.finais', 'xt.jornada']);

let timer: ReturnType<typeof setTimeout> | null = null;
let ultimo = 0;
let enviando = false;
let recarregar = false;
let iniciado = false;
let setOrig: Storage['setItem'] | null = null;

const ls = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

function agendar(ms: number): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void salvarAgora(); }, Math.max(ms, ultimo + INTERVALO - Date.now()));
}

/** Algo do progresso mudou. `marco` = terminou lição/partida (sobe em poucos segundos). */
export function marcarMudanca(marco = false): void {
  try { ls()?.setItem(PROG_SUJO_KEY, '1'); } catch { /* sem storage */ }
  agendar(marco ? ESPERA_MARCO : ESPERA);
}

/** Sobe agora, se houver mudança, conta com senha e rede. `pausa` = app indo para o fundo (intervalo menor). */
export async function salvarAgora(pausa = false): Promise<void> {
  const s = ls();
  if (!s || enviando || s.getItem(PROG_SUJO_KEY) !== '1') return;
  const c = lerConta();
  if (!c?.temSenha) return; // sem senha não dá para entrar em outro aparelho: guarda quando criar a senha
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // o evento 'online' retoma
  if (Date.now() - ultimo < (pausa ? INTERVALO_PAUSA : INTERVALO)) { if (!pausa) agendar(0); return; }
  enviando = true;
  ultimo = Date.now();
  try {
    s.removeItem(PROG_SUJO_KEY); // mudança durante o envio marca de novo
    const r = await sincronizar(c);
    if (r.mudouLocal) recarregar = true;
  } catch {
    try { s.setItem(PROG_SUJO_KEY, '1'); } catch { /* sem storage */ }
    agendar(NOVA_TENTATIVA);
  } finally { enviando = false; }
}

function anotarHorario(s: Storage, k: string): void {
  try {
    const ts = JSON.parse(s.getItem(TS_KEY) || '{}') as Record<string, number>;
    ts[k] = Date.now();
    setOrig!.call(s, TS_KEY, JSON.stringify(ts));
  } catch { /* horário ilegível: recomeça */ try { setOrig!.call(s, TS_KEY, JSON.stringify({ [k]: Date.now() })); } catch { /* cheio */ } }
}

/** Liga uma vez ao abrir o app: vigia o localStorage e o IndexedDB e sobe sozinho. */
export function iniciarAutoSalvar(): void {
  const s = ls();
  if (iniciado || !s || typeof Storage === 'undefined') return;
  iniciado = true;
  const proto = Storage.prototype;
  setOrig = proto.setItem;
  const set = setOrig;
  proto.setItem = function (this: Storage, k: string, v: string) {
    const mudou = this === s && !silencio.on && k !== TS_KEY && sincroniza(k) && this.getItem(k) !== String(v);
    set.call(this, k, v);
    if (mudou) { anotarHorario(this, k); marcarMudanca(MARCOS.has(k)); }
  };
  window.addEventListener(EVENTO_IDB, (e) => { if (!silencio.on) marcarMudanca(!!(e as CustomEvent<{ marco?: boolean }>).detail?.marco); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void salvarAgora(true);
    else if (recarregar) location.reload(); // veio progresso de outro aparelho enquanto estava aqui: redesenha ao voltar
  });
  window.addEventListener('pagehide', () => void salvarAgora(true));
  window.addEventListener('online', () => void salvarAgora(true));
  if (s.getItem(PROG_SUJO_KEY) === '1') agendar(ESPERA); // ficou mudança da última vez (sem rede ou app fechado)
}
