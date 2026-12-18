/**
 * Baús de skins (PURO): estoque, prêmios por jogar, compra com moedas ganhas e sorteio.
 * O Durable Object `Conta` chama estas funções sem `await` no meio e grava uma vez (atômico).
 */
import { creditar, darFicha, debitar, pagasDe, saldoDe, MAX_INVENTARIO, type EcoCampos, type Falha } from './carteira';
import {
  BAUS, DIAS_POR_BAU_REAL, TIPOS_BAU, GARANTIA_EPICO, LIMITE_GRATIS_DIA, MOEDAS_REPETIDO, RARIDADES_SKIN, SKINS, VITORIAS_POR_BAU,
  type RaridadeSkin, type TipoBau,
} from './skins';
import { guardarCopia, type CopiasDef } from './copias';

export interface RegistroBau { em: number; bau: TipoBau; item: string; repetido: boolean; moedas: number; garantido?: boolean; copia?: boolean }
export interface BausRec {
  madeira: number;
  prata: number;
  real: number;
  mestre: number;
  /** Baús abertos em seguida sem Épico ou melhor. */
  semEpico: number;
  /** Vitórias que ainda não viraram baú. */
  vitorias: number;
  dia: string;
  gratisDia: number;
  /** Total de baús diários abertos (para o Baú Real). */
  diarios: number;
  /** Semana da Liga já premiada. */
  ligaSemana?: string;
  log: RegistroBau[];
}
export const MAX_ESTOQUE = 99;
export const MAX_LOG_BAUS = 30;

/** Estoque da conta. Contas de antes dos baús novos (ou com valor estranho) ganham 0 nos tipos que faltam. */
export function bausDe(c: EcoCampos): BausRec {
  const b = (c.baus ??= { madeira: 0, prata: 0, real: 0, mestre: 0, semEpico: 0, vitorias: 0, dia: '', gratisDia: 0, diarios: 0, log: [] });
  for (const t of TIPOS_BAU) if (!Number.isInteger(b[t]) || b[t] < 0) b[t] = 0;
  return b;
}

function virarDia(b: BausRec, dia: string) {
  if (b.dia !== dia) { b.dia = dia; b.gratisDia = 0; }
}
const somar = (b: BausRec, tipo: TipoBau) => { b[tipo] = Math.min(MAX_ESTOQUE, b[tipo] + 1); };

/** Baú grátis do dia; devolve false se o limite de hoje já foi usado. */
export function darGratis(c: EcoCampos, dia: string): boolean {
  const b = bausDe(c);
  virarDia(b, dia);
  if (b.gratisDia >= LIMITE_GRATIS_DIA) return false;
  b.gratisDia++;
  somar(b, 'madeira');
  return true;
}

/** Baú de recompensa maior (semanal, Liga, sequência): não conta no limite diário. */
export const darPremio = (c: EcoCampos, tipo: TipoBau) => somar(bausDe(c), tipo);

export function contarVitoriaBau(c: EcoCampos, n: number, dia: string) {
  const b = bausDe(c);
  b.vitorias = Math.min(VITORIAS_POR_BAU * LIMITE_GRATIS_DIA, b.vitorias + n); // vitórias além do limite não se acumulam sem fim
  while (b.vitorias >= VITORIAS_POR_BAU && darGratis(c, dia)) b.vitorias -= VITORIAS_POR_BAU;
}

/** Baú diário aberto: ganha um Baú de Madeira e, a cada 7 (não precisa ser seguido), um Baú Real. */
export function contarDiario(c: EcoCampos, dia: string) {
  const b = bausDe(c);
  darGratis(c, dia);
  b.diarios++;
  if (b.diarios % DIAS_POR_BAU_REAL === 0) somar(b, 'real');
}

/** Virou a semana: quem pontuou na Liga ganha um baú (Real a partir de 100 pontos). Uma vez por semana. */
export function premiarLiga(c: EcoCampos, semanaDosPontos: string, pontos: number, semanaAtual: string) {
  if (semanaDosPontos >= semanaAtual || pontos <= 0) return;
  const b = bausDe(c);
  if (b.ligaSemana && b.ligaSemana >= semanaDosPontos) return;
  b.ligaSemana = semanaDosPontos;
  somar(b, pontos >= 100 ? 'real' : 'madeira');
  darFicha(c); // quem pontuou na Liga ganha 1 ficha de troca
}

/** Moedas que vieram do jogo (as compradas não abrem baú). */
export const moedasGanhas = (c: EcoCampos) => Math.max(0, saldoDe(c) - pagasDe(c));

/** Compra um baú com moedas ganhas. */
export function comprarBau(c: EcoCampos, tipo: TipoBau, now: number): { ok: true; saldo: number } | Falha {
  const preco = BAUS[tipo].preco;
  if (moedasGanhas(c) < preco) return { ok: false, codigo: saldoDe(c) >= preco ? 'so_moedas_ganhas' : 'saldo_insuficiente', status: 402 };
  if (bausDe(c)[tipo] >= MAX_ESTOQUE) return { ok: false, codigo: 'estoque_cheio', status: 409 };
  const pagas = pagasDe(c);
  const r = debitar(c, preco, `bau:${tipo}`, now);
  if (!r.ok) return r;
  c.moedasPagas = pagas; // o baú sai só do saldo ganho
  somar(bausDe(c), tipo);
  return { ok: true, saldo: r.saldo };
}

/** Raridade por peso; `minimo` restringe (garantia). `r` ∈ [0,1). */
export function sortearRaridade(tipo: TipoBau, r: number, garantido = false): RaridadeSkin {
  const lista: readonly RaridadeSkin[] = garantido ? RARIDADES_SKIN.slice(2) : RARIDADES_SKIN;
  const chances = BAUS[tipo].chances;
  let alvo = Math.min(Math.max(r, 0), 0.999999999) * lista.reduce((t, x) => t + chances[x], 0);
  for (const x of lista) {
    if (alvo < chances[x]) return x;
    alvo -= chances[x];
  }
  return lista[lista.length - 1];
}

/** `copia`: o repetido virou uma cópia extra na coleção (em vez de moedas). */
export interface Abertura { item: string; raridade: RaridadeSkin; repetido: boolean; moedas: number; garantido: boolean; copia: boolean; ficha: boolean }

/**
 * Abre um baú do estoque. `rnd` devolve [0,1) (no servidor: gerador criptográfico).
 * Repetido: com `copias.ativa`, vira uma cópia extra (que dá para desmanchar pelas mesmas moedas); sem lugar para a cópia, vira moedas como antes.
 */
export function abrirBauSkin(c: EcoCampos, tipo: TipoBau, rnd: () => number, now: number, copias?: CopiasDef): ({ ok: true } & Abertura) | Falha {
  const b = bausDe(c);
  if (b[tipo] <= 0) return { ok: false, codigo: 'sem_bau', status: 409 };
  const garantido = b.semEpico >= GARANTIA_EPICO;
  const raridade = sortearRaridade(tipo, rnd(), garantido);
  const opcoes = SKINS.filter((s) => s.r === raridade);
  const skin = opcoes[Math.min(opcoes.length - 1, Math.floor(rnd() * opcoes.length))];
  const inv = c.inventario ?? [];
  const repetido = inv.includes(skin.id) || inv.length >= MAX_INVENTARIO;
  const copia = repetido && !!copias?.ativa && guardarCopia(c, skin.id, copias.maxPorItem);
  const moedas = repetido && !copia ? MOEDAS_REPETIDO[raridade] : 0;
  b[tipo]--;
  b.semEpico = RARIDADES_SKIN.indexOf(raridade) >= 2 ? 0 : b.semEpico + 1;
  if (moedas > 0) creditar(c, moedas, `repetido:${skin.id}`, now);
  else if (!repetido) c.inventario = [...inv, skin.id];
  b.log = [{ em: now, bau: tipo, item: skin.id, repetido, moedas, ...(garantido ? { garantido } : {}), ...(copia ? { copia } : {}) }, ...b.log].slice(0, MAX_LOG_BAUS);
  const ficha = tipo === 'real'; // Baú Real também traz 1 ficha de troca
  if (ficha) darFicha(c);
  return { ok: true, item: skin.id, raridade, repetido, moedas, garantido, copia, ficha };
}

/** Até quantos baús abrem de uma vez (o estoque também é 99). */
export const MAX_ABRIR_VEZ = MAX_ESTOQUE;

/**
 * Abre `qtd` baús do mesmo tipo em seguida (botões 3, 10 e Todos). Para quando o estoque acaba, se ao menos um abriu.
 * Cada um é sorteado como uma abertura normal (garantia de Épico e repetidos valem baú a baú).
 */
export function abrirVariosBaus(c: EcoCampos, tipo: TipoBau, qtd: number, rnd: () => number, now: number, copias?: CopiasDef): { ok: true; aberturas: Abertura[] } | Falha {
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_ABRIR_VEZ) return { ok: false, codigo: 'corpo_invalido', status: 400 };
  const aberturas: Abertura[] = [];
  for (let i = 0; i < qtd; i++) {
    const r = abrirBauSkin(c, tipo, rnd, now, copias);
    if (!r.ok) {
      if (aberturas.length) break;
      return r;
    }
    const { ok: _ok, ...a } = r;
    aberturas.push(a);
  }
  return { ok: true, aberturas };
}
