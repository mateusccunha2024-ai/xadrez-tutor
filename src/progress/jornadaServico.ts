// Ponte entre o núcleo puro (jornada.ts), o armazenamento local e o servidor. As telas chamam só estas funções.
// Nunca lança e nunca espera rede: o envio ao servidor roda em segundo plano e a fila local guarda o que falhar.
import { lerConta, onlineConfigurado } from '../online/api';
import { sincronizarFila, type Missoes } from '../online/economia';
import {
  aplicarAcao, descontarFila, enfileirar, filaDaConta, JORNADA_KEY, marcarNivelVisto, nivelPorXp, parseJornada, podeEmpurrarMissoes, recompensaNivel, type AcaoJornada, type JornadaEstado, type ResultadoAcao, type SubiuNivel,
} from './jornada';
import { lerEventos, lerSilencio } from './tilt';

interface Armazem { getItem(k: string): string | null; setItem(k: string, v: string): void }
const mem = new Map<string, string>();
const memoria: Armazem = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
function armazem(): Armazem {
  try { if (typeof localStorage !== 'undefined') return localStorage; } catch { /* modo privado */ }
  return memoria;
}

export const lerJornada = (s: Armazem = armazem()): JornadaEstado => { try { return parseJornada(s.getItem(JORNADA_KEY)); } catch { return parseJornada(null); } };
const gravar = (e: JornadaEstado, s: Armazem = armazem()): void => { try { s.setItem(JORNADA_KEY, JSON.stringify(e)); } catch { /* sem armazenamento */ } };

/** XP que o servidor já creditou (missões, baú), guardado só para mostrar o nível total. Pertence a UMA conta: "id:xp". */
export const SRV_XP_KEY = 'xt.jornada.srvxp';
const idConta = (): string => { try { return lerConta()?.id ?? ''; } catch { return ''; } };
export function lerXpServidor(s: Armazem = armazem()): number {
  try {
    const [id, xp] = (s.getItem(SRV_XP_KEY) ?? '').split(':');
    const n = Number(xp);
    return id && id === idConta() && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; // outra conta (ou sem conta): não vale
  } catch { return 0; }
}
export function gravarXpServidor(xp: number, s: Armazem = armazem()): void { try { s.setItem(SRV_XP_KEY, `${idConta()}:${Math.max(0, Math.floor(xp))}`); } catch { /* sem armazenamento */ } }

/** O servidor creditou XP (resgate/baú): guarda o novo total, avisa as telas e detecta subida de nível. */
export function creditarXpServidor(xpServidorTotal: number, ganho: number): SubiuNivel | null {
  const local = lerJornada().xp;
  const antes = nivelPorXp(local + lerXpServidor()).nivel;
  gravarXpServidor(xpServidorTotal);
  const depois = nivelPorXp(local + lerXpServidor()).nivel;
  const subiu = depois > antes ? subida(antes, depois) : null;
  const e = lerJornada();
  emitir({ origem: 'servidor', xp: ganho, mult: 1, combo: e.combo, teto: false, subiu, estado: e });
  return subiu;
}
const subida = (de: number, para: number): SubiuNivel => ({ de, para, recompensas: Array.from({ length: para - de }, (_, i) => recompensaNivel(de + 1 + i)) });

// ---- atividade em andamento (exercício/puzzle): a tela de nível espera acabar ----
let ativas = 0;
const ouveAtiv = new Set<() => void>();
export function marcarAtividade(on: boolean): void { ativas = Math.max(0, ativas + (on ? 1 : -1)); if (ativas === 0) for (const f of [...ouveAtiv]) f(); }
export const emAtividade = (): boolean => ativas > 0;
export function escutarFimAtividade(fn: () => void): () => void { ouveAtiv.add(fn); return () => { ouveAtiv.delete(fn); }; }

export interface EventoJornada { origem: AcaoJornada | 'servidor'; xp: number; mult: number; combo: number; teto: boolean; subiu: SubiuNivel | null; estado: JornadaEstado }
const ouvintes = new Set<(e: EventoJornada) => void>();
/** Escuta ganhos de XP (para "+XP" voando, aria-live e tela de nível). Devolve a função que cancela. */
export function escutarJornada(fn: (e: EventoJornada) => void): () => void { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; }
const emitir = (e: EventoJornada) => { for (const f of [...ouvintes]) { try { f(e); } catch { /* ouvinte com defeito não derruba o estudo */ } } };

/** Registra uma ação de estudo (lição, exercício, prova, revisão, puzzle, partida). `ok` = acertou. */
export function registrarAcao(acao: AcaoJornada, ok = true, agora: Date = new Date()): ResultadoAcao {
  const r = aplicarAcao(lerJornada(), acao, ok, agora, lerXpServidor(), idConta());
  gravar(r.estado);
  emitir({ origem: acao, xp: r.xp, mult: r.mult, combo: r.combo, teto: r.teto, subiu: r.subiu, estado: r.estado });
  if (r.estado.fila.length) agendarSincronia();
  return r;
}

/** Partida contra o computador terminada (Rankings: "Top partidas" e, se venceu, "Top bots"). Sem XP extra; o servidor limita. */
/** Lição sem nenhum erro (aprendizado com maestria): +5 na Escola e na liga. O servidor limita a 10 por dia. */
export function registrarPerfeita(): void {
  const conta = idConta();
  if (!conta) return;
  const j = lerJornada();
  gravar({ ...j, fila: enfileirar(j.fila, 'perfeita', 1, conta) });
  agendarSincronia();
}

/** `rating`: força do bot vencido. Com ele, a vitória também rende moedas e, às vezes, um baú (o servidor decide e limita). */
export function registrarPartidaBot(venceu: boolean, rating?: number): void {
  const conta = idConta();
  if (!conta) return; // sem conta não há ranking
  const j = lerJornada();
  let fila = enfileirar(j.fila, 'bot', 1, conta);
  if (venceu) fila = enfileirar(fila, 'botv', 1, conta);
  gravar({ ...j, fila });
  agendarSincronia();
  if (venceu && rating !== undefined) void import('../online/recompensaBot').then((m) => m.pedirRecompensaBot(rating)).catch(() => {});
}

/** Disparado depois que eventos de estudo/partida chegaram ao servidor (detail: tipos enviados). */
export const EVENTO_PONTOS = 'xt:pontos-enviados';
/** O servidor parou de contar um tipo hoje (teto diário): a tela avisa o aluno, 1 vez por dia e tipo. */
export const EVENTO_LIMITE = 'xt:limite-dia';

export function marcarVisto(nivel: number): void { gravar(marcarNivelVisto(lerJornada(), nivel)); }

export function missoesPermitidas(agora = Date.now()): boolean {
  const s = armazem();
  return podeEmpurrarMissoes(lerEventos(s), agora, lerSilencio(s));
}

// ---- envio ao servidor (em segundo plano) ----
let emVoo = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const ESPERA_MIN = 12_000; // acima do intervalo mínimo do servidor; junta eventos em poucas chamadas
const ESPERA_MAX = 10 * 60_000;
let espera = ESPERA_MIN;
const contaPronta = (): boolean => { try { return onlineConfigurado() && !!lerConta()?.token; } catch { return false; } };
function agendarSincronia(): void {
  if (timer || typeof setTimeout === 'undefined' || !contaPronta()) return; // sem conta não há o que enviar: não fica acordando
  timer = setTimeout(() => { timer = null; void sincronizar(); }, espera);
}

const LOCK = 'xt.jornada.lock';
/** Uma aba por vez envia a fila (navigator.locks; sem ele, uma chave com validade no localStorage). */
async function comTrava<T>(fn: () => Promise<T>): Promise<T | null> {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }) : undefined;
  if (nav?.locks?.request) return (await nav.locks.request('xt-jornada-sync', { ifAvailable: true }, async (lock) => (lock ? fn() : null))) as T | null;
  const s = armazem();
  const agora = Date.now();
  try {
    if (Number(s.getItem(LOCK)) > agora) return null;
    s.setItem(LOCK, String(agora + 30_000));
  } catch { /* sem armazenamento: segue sem trava */ }
  try { return await fn(); } finally { try { s.setItem(LOCK, '0'); } catch { /* ok */ } }
}

/** Envia a fila local. Silencioso: sem conta/servidor/rede ela fica guardada. Só itens da conta logada; os de outra conta são descartados. */
export async function sincronizar(): Promise<Missoes | null> {
  if (emVoo || !contaPronta()) return null;
  const id = idConta();
  const inicial = lerJornada();
  const propria = filaDaConta(inicial.fila, id);
  if (propria.length !== inicial.fila.length) gravar({ ...inicial, fila: propria }); // troca/saída de conta: fila alheia não vai para esta
  if (!propria.length) return null;
  emVoo = true;
  try {
    const r = await comTrava(() => sincronizarFila(propria));
    if (!r) { agendarSincronia(); return null; } // outra aba está enviando
    if (r.enviou) {
      // descontar só o que saiu; itens novos que chegaram durante o envio ficam
      let atual = lerJornada();
      for (const i of propria) {
        const resta = r.fila.find((x) => x.tipo === i.tipo && x.conta === i.conta)?.n ?? 0;
        atual = { ...atual, fila: descontarFila(atual.fila, i.tipo, i.n - resta, i.conta) };
      }
      gravar(atual);
      // Rankings: avisa a tela que pontos chegaram ao servidor (o "quase lá" consulta a posição nova)
      const tipos = propria.filter((i) => (r.fila.find((x) => x.tipo === i.tipo && x.conta === i.conta)?.n ?? 0) < i.n).map((i) => i.tipo);
      if (tipos.length && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_PONTOS, { detail: tipos }));
    }
    if (r.limiteDia?.length && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_LIMITE, { detail: r.limiteDia }));
    espera = r.falhou ? Math.min(espera * 2, ESPERA_MAX) : ESPERA_MIN;
    if (lerJornada().fila.length) agendarSincronia();
    return r.missoes;
  } catch { espera = Math.min(espera * 2, ESPERA_MAX); return null; } finally { emVoo = false; }
}

/** Uma tentativa ao abrir o app (com o mesmo guarda de conta). */
let tentouNoBoot = false;
export function sincronizarNoBoot(): void { if (tentouNoBoot) return; tentouNoBoot = true; void sincronizar(); }
/** Só para testes. */
export const _esperaAtual = (): number => espera;
