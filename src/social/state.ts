// Lógica pura do social: idade, limpar chat local, rótulos, convite, mensagens. Sem rede.
import { MAX_TEXTO, SOCIAL_FRASES, type Mensagem, type ResumoConversa } from './protocol';

const IDADE_KEY = 'xt.social.maior13';
const LIMPO_KEY = 'xt.social.limpo';

type R = Pick<Storage, 'getItem'>;
type W = Pick<Storage, 'setItem'>;

/** Idade guardada no aparelho (só o booleano). null = ainda não respondeu. */
export function lerIdade(s: R = localStorage): boolean | null {
  try { const v = s.getItem(IDADE_KEY); return v === '1' ? true : v === '0' ? false : null; } catch { return null; }
}
export function salvarIdade(v: boolean, s: W = localStorage): void {
  const antes = 'getItem' in s ? lerIdade(s as unknown as R) : null;
  try { s.setItem(IDADE_KEY, v ? '1' : '0'); } catch { /* sem storage */ }
  if (antes === v) return;
  // a foto de perfil pode ter ficado presa no aparelho esperando a idade: avisa o AvatarWatcher
  try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(IDADE_EVENT)); } catch { /* sem window */ }
}
/** Disparado quando a idade é salva no aparelho. */
export const IDADE_EVENT = 'xt:idade';
/** Mudar de "não" para "sim" exige confirmação; "sim" nunca volta a "não". */
export function podeMudarIdade(atual: boolean | null, novo: boolean): 'ok' | 'confirmar' | 'negado' {
  if (atual === true && !novo) return 'negado';
  if (atual === false && novo) return 'confirmar';
  return 'ok';
}

/** "Limpar chat (só para mim)": guarda o último id visível por conversa. */
export function lerLimpos(s: R = localStorage): Record<string, number> {
  try { const o = JSON.parse(s.getItem(LIMPO_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}
export function limparLocal(conv: string, ate: number, s: R & W = localStorage): void {
  try { s.setItem(LIMPO_KEY, JSON.stringify({ ...lerLimpos(s), [conv]: ate })); } catch { /* sem storage */ }
}
export function visiveis(msgs: Mensagem[], limpoAte: number): Mensagem[] { return msgs.filter((m) => m.id > limpoAte); }

/** Junta listas de mensagens sem duplicar, em ordem crescente de id. */
export function mesclar(a: Mensagem[], b: Mensagem[]): Mensagem[] {
  const m = new Map<number, Mensagem>();
  for (const x of a) m.set(x.id, x);
  for (const x of b) m.set(x.id, { ...m.get(x.id), ...x });
  return [...m.values()].sort((x, y) => x.id - y.id);
}

export const fraseTexto = (id?: string): string => SOCIAL_FRASES.find((f) => f.id === id)?.texto ?? '';

/** Texto de uma mensagem para a lista de conversas e para notificação. */
export function resumoMsg(m?: Mensagem): string {
  if (!m) return 'Sem mensagens ainda';
  if (m.apagada) return 'Mensagem apagada';
  switch (m.tipo) {
    case 'texto': case 'sistema': return m.texto ?? '';
    case 'frase': return m.texto || fraseTexto(m.frase);
    case 'imagem': return 'Imagem';
    case 'figurinha': return 'Figurinha';
    case 'audio': return 'Áudio';
    case 'desafio': return `Desafio de partida (${m.desafio?.ritmo ?? ''})`;
    case 'ligacao': return m.ligacao?.perdida ? 'Ligação perdida' : m.ligacao?.video ? 'Chamada de vídeo' : 'Chamada de voz';
  }
}

export function nomeConversa(c: ResumoConversa, meuId: string): string {
  if (c.tipo === 'grupo') return c.nome || 'Grupo';
  return c.membros.find((m) => m.id !== meuId)?.apelido ?? 'Conversa';
}

export function outroMembro(c: ResumoConversa, meuId: string) { return c.membros.find((m) => m.id !== meuId); }

export function ordenarConversas(l: ResumoConversa[]): ResumoConversa[] {
  return [...l].sort((a, b) => (b.ultima?.em ?? 0) - (a.ultima?.em ?? 0));
}
export function totalNaoLidas(l: ResumoConversa[]): number { return l.reduce((s, c) => s + (c.naoLidas || 0), 0); }

/** Texto livre válido: não vazio e até 2000 caracteres. */
export function textoValido(t: string): boolean { const x = t.trim(); return x.length > 0 && x.length <= MAX_TEXTO; }

export function horaCurta(ms: number, agora = Date.now()): string {
  const d = new Date(ms), h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const hoje = new Date(agora);
  if (d.toDateString() === hoje.toDateString()) return h;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${h}`;
}

export function duracaoTexto(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** Link de convite: `<app>#/amigos?amigo=<apelido ou #CODIGO>`. */
export function linkConvite(origem: string, codigo: string): string {
  return `${origem.replace(/[#?].*$/, '')}#/amigos?amigo=${encodeURIComponent(codigo)}`;
}
/** Aceita apelido ou código curto (#ABC234); devolve null se não parecer válido. */
export function normalizarCodigo(t: string): string | null {
  const x = t.trim();
  if (/^#[A-Za-z0-9]{6}$/.test(x)) return x.toUpperCase();
  if (/^[\p{L}\p{N}_-]{3,16}$/u.test(x)) return x;
  return null;
}

/** Mensagem de erro amigável a partir do código do servidor. */
export function erroAmigavel(codigo: string | undefined, padrao: string): string {
  const t: Record<string, string> = {
    idade_nao_informada: 'Antes, responda se você tem 13 anos ou mais.',
    menor_restrito: 'Para menores de 13 anos só há frases prontas e desafios.',
    menor_em_grupo: 'Menores de 13 anos não entram em grupos com maiores.',
    so_amigos: 'Só dá para falar com amigos aceitos.',
    usuario_inexistente: 'Não achei essa pessoa. Confira o apelido ou código.',
    ja_amigos: 'Vocês já são amigos.',
    proprio_usuario: 'Esse é o seu próprio código.',
    limite_amigos: 'Você chegou ao limite de amigos.',
    limite_pedidos: 'Há pedidos demais pendentes.',
    grupo_cheio: 'O grupo já tem 30 membros.',
    prazo_apagar: 'Só dá para apagar até 1 hora depois de enviar.',
    midia_grande: 'O arquivo é grande demais (máx. 1 MB).',
    texto_invalido: 'Essa mensagem não pode ser enviada.',
    conta_suspensa: 'Sua conta está suspensa pela moderação.',
    conversa_fechada: 'Essa conversa foi encerrada.',
    social_desativado: 'O social está indisponível no servidor por enquanto.',
    muitas_requisicoes: 'Calma! Muitas mensagens seguidas, espere um pouco.',
  };
  return (codigo && t[codigo]) || padrao;
}

// Desafios enviados esperando o amigo aceitar (para o desafiante também cair no tabuleiro).
const PEND_KEY = 'xt.desafios.enviados';
export interface DesafioPendente { codigo: string; ritmo: string; valendo: boolean; em: number }
export function lerPendentes(now = Date.now()): DesafioPendente[] {
  try {
    const l = JSON.parse(localStorage.getItem(PEND_KEY) || '[]') as DesafioPendente[];
    return Array.isArray(l) ? l.filter((d) => d && typeof d.codigo === 'string' && now - d.em < 15 * 60_000) : [];
  } catch { return []; }
}
export function salvarPendentes(l: DesafioPendente[]): void { try { localStorage.setItem(PEND_KEY, JSON.stringify(l.slice(-5))); } catch { /* cheio */ } }
export function addPendente(d: DesafioPendente): void { salvarPendentes([...lerPendentes().filter((x) => x.codigo !== d.codigo), d]); }
export function removerPendente(codigo: string): void { salvarPendentes(lerPendentes().filter((x) => x.codigo !== codigo)); }

// ---- Visual do chat (puro, testável) ----
export type PosBolha = 'solo' | 'topo' | 'meio' | 'fim';
export interface InfoBolha { pos: PosBolha; separador: string }
/** Mensagens a mais de 5 min uma da outra deixam de formar grupo. */
export const GRUPO_MS = 5 * 60_000;
/** Acima de 30 min de pausa aparece um carimbo de hora entre as mensagens. */
export const SEPARADOR_MS = 30 * 60_000;

type MsgBase = Pick<Mensagem, 'id' | 'de' | 'em' | 'tipo'>;
const solta = (m: MsgBase) => m.tipo === 'sistema' || m.tipo === 'ligacao';

/** Rótulo do carimbo: "Hoje 14:32", "Ontem 14:32" ou "05/12 14:32". */
export function rotuloSeparador(em: number, agora = Date.now()): string {
  const d = new Date(em), a = new Date(agora);
  const h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === a.toDateString()) return `Hoje ${h}`;
  const ontem = new Date(a); ontem.setDate(a.getDate() - 1);
  if (d.toDateString() === ontem.toDateString()) return `Ontem ${h}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${h}`;
}

/** Para cada mensagem: posição no grupo de balões seguidos do mesmo autor e carimbo de tempo (vazio = nenhum). */
export function agruparBolhas(msgs: MsgBase[], agora = Date.now()): InfoBolha[] {
  const juntas = (a: MsgBase | undefined, b: MsgBase | undefined) =>
    !!a && !!b && !solta(a) && !solta(b) && a.de === b.de && b.em - a.em <= GRUPO_MS;
  return msgs.map((m, i) => {
    const ant = msgs[i - 1], prox = msgs[i + 1];
    const comAnt = juntas(ant, m), comProx = juntas(m, prox);
    const pos: PosBolha = comAnt ? (comProx ? 'meio' : 'fim') : comProx ? 'topo' : 'solo';
    const separador = !ant || m.em - ant.em > SEPARADOR_MS || new Date(ant.em).toDateString() !== new Date(m.em).toDateString()
      ? rotuloSeparador(m.em, agora) : '';
    return { pos, separador };
  });
}

/** Barras de "onda" estáveis para uma mensagem de áudio (a mídia não traz picos): alturas 0.2–1. */
export function barrasOnda(seed: number, n = 28): number[] {
  let x = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0 || 1;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    const env = 0.55 + 0.45 * Math.sin((i / (n - 1)) * Math.PI);
    out.push(Math.round((0.2 + 0.8 * (x % 1000) / 1000 * env) * 100) / 100);
  }
  return out;
}

/** Iniciais para o avatar sem foto ("Maria Silva" → "MS"). */
export function iniciais(nome: string): string {
  const p = nome.replace(/^#/, '').trim().split(/[\s_-]+/).filter(Boolean);
  if (!p.length) return '?';
  return ((p[0][0] ?? '') + (p.length > 1 ? p[p.length - 1][0] ?? '' : '')).toUpperCase();
}
/** Matiz estável (0–359) por nome, para o degradê do avatar. */
export function matizDoNome(nome: string): number {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
}

/** Texto de presença do cabeçalho do chat. */
export function textoPresenca(online: boolean | undefined, emPartida: boolean | undefined): string {
  return emPartida ? 'em partida' : online ? 'online agora' : 'offline';
}
/** Nível 0–1 do microfone a partir de amostras de tempo (0–255, centro 128). */
export function nivelMic(amostras: ArrayLike<number>): number {
  let max = 0;
  for (let i = 0; i < amostras.length; i++) max = Math.max(max, Math.abs(amostras[i] - 128));
  return Math.min(1, max / 90);
}
/** Gesto de gravar: deslizar para a esquerda cancela, para cima trava. */
export function gestoGravacao(dx: number, dy: number): 'normal' | 'cancelar' | 'travar' {
  if (dx < -80) return 'cancelar';
  if (dy < -70) return 'travar';
  return 'normal';
}
