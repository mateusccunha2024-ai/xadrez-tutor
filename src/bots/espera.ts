// Bot de espera do Jogar online: aparece quando ninguém é pareado e o jogador continua na fila.
// Sempre se apresenta como bot (nome próprio + selo "Bot"); nunca se passa por pessoa.
// Os lances saem do motor do aparelho (lanceComForca); o servidor não calcula nada.

/** Identidade fixa do bot: o nome já diz que é um robô. */
export const BOT_ESPERA = { nome: 'Robô Bispo', selo: 'Bot' } as const;
/** Sem pareamento depois disto, o app oferece o bot. */
export const OFERTA_BOT_MS = 15_000;

export const NIVEL_MIN = 200;
export const NIVEL_MAX = 2400;
const PASSO_INICIAL = 100;
const PASSO_MIN = 25;

export interface NivelEspera { nivel: number; partidas: number }
type KV = Pick<Storage, 'getItem' | 'setItem'>;

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const chave = (contaId: string) => `xt.botEspera.${contaId}`;

/** Nível guardado desta conta; na primeira vez, o rating online dela. */
export function lerNivelEspera(contaId: string, ratingInicial: number, s: KV = localStorage): NivelEspera {
  try {
    const j = JSON.parse(s.getItem(chave(contaId)) || 'null');
    if (j && Number.isFinite(j.nivel)) return { nivel: lim(Math.round(j.nivel), NIVEL_MIN, NIVEL_MAX), partidas: Math.max(0, Math.floor(Number(j.partidas) || 0)) };
  } catch { /* sem storage ou lixo: começa de novo */ }
  return { nivel: lim(Math.round(ratingInicial || 1500), NIVEL_MIN, NIVEL_MAX), partidas: 0 };
}
export function salvarNivelEspera(contaId: string, n: NivelEspera, s: KV = localStorage): void {
  try { s.setItem(chave(contaId), JSON.stringify(n)); } catch { /* sem storage */ }
}

/** Passo que encolhe a cada partida (100, 80, 64, ... até 25): o nível converge para a força do jogador. */
export function passoNivel(partidas: number): number {
  return Math.max(PASSO_MIN, Math.round(PASSO_INICIAL * 0.8 ** Math.max(0, partidas)));
}

/** `resultado` é do JOGADOR: ele venceu (1) e o bot sobe; perdeu (0) e o bot desce; empate não mexe. */
export function proximoNivel(n: NivelEspera, resultado: 0 | 0.5 | 1): NivelEspera {
  const d = resultado === 1 ? 1 : resultado === 0 ? -1 : 0;
  return { nivel: lim(n.nivel + d * passoNivel(n.partidas), NIVEL_MIN, NIVEL_MAX), partidas: n.partidas + 1 };
}

/** Com o relógio quase no fim o bot se apressa e erra um pouco mais (como gente). */
export function nivelNoRelogio(nivel: number, restanteMs: number): number {
  return restanteMs < 10_000 ? lim(nivel - 150, NIVEL_MIN, NIVEL_MAX) : nivel;
}

export interface SituacaoLance {
  /** Tempo do bot no relógio (ms). */
  restanteMs: number;
  incMs: number;
  /** Lances legais na posição (mais opções = posição mais complicada). */
  legais: number;
  emXeque: boolean;
  /** Meio-lances já jogados na partida. */
  ply: number;
  nivel: number;
}

/**
 * Quanto o bot "pensa" (ms) antes de jogar: parte do tempo que resta, mais em posições complicadas,
 * rápido na abertura e em lances forçados, com variação e às vezes uma pensada longa.
 */
export function atrasoBot(x: SituacaoLance, rng: () => number = Math.random): number {
  const orcamento = x.restanteMs / 35 + x.incMs * 0.8;
  let f = lim(x.legais / 30, 0.5, 1.6);
  if (x.legais <= 2) f = 0.25; // lance forçado: quase na hora
  else if (x.emXeque) f *= 0.7;
  if (x.ply < 8) f *= 0.35; // abertura: lances "de livro"
  f *= 0.8 + 0.4 * (lim(x.nivel, NIVEL_MIN, NIVEL_MAX) / NIVEL_MAX);
  f *= Math.exp((rng() - 0.5) * 1.2); // variação de ~0,55x a ~1,8x
  if (x.legais >= 25 && x.ply >= 12 && rng() < 0.1) f *= 2.5; // de vez em quando, uma pensada longa
  const teto = x.restanteMs < 10_000 ? 1_200 : Math.min(20_000, x.restanteMs * 0.12);
  return Math.round(lim(orcamento * f, 400, Math.max(400, teto)));
}
