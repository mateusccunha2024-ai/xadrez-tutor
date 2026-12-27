// Cinema do tabuleiro: lógica pura (sem DOM) que lê o lance e decide a "cena".
// Princípios: antecipação → impacto → continuação → assentamento; câmera e luz contam a história;
// quanto mais importante o momento, mais longa e mais "câmera" (lance < captura < xeque < promoção < mate).
import { Chess } from 'chess.js';
import { pieceAt } from './board-logic';

export type TipoCena = 'lance' | 'captura' | 'xeque' | 'promocao' | 'mate';

export interface Cena {
  tipo: TipoCena;
  de: string;
  para: string;
  /** Houve captura (inclui en passant). */
  captura: boolean;
  /** Cor da peça capturada (estilhaços na cor dela). */
  corCapturada?: 'w' | 'b';
  /** Houve promoção. */
  promocao: boolean;
  /** Rei em xeque (ou mateado). */
  rei?: string;
  /** Rei vencedor, só no mate. */
  reiVencedor?: string;
  roque: boolean;
}

/** Duração de cada cena em ms (a cena some sozinha depois disso). */
export const DURACAO_CENA: Record<TipoCena, number> = {
  lance: 320,
  captura: 620,
  xeque: 900,
  promocao: 1300,
  mate: 2600,
};

/** Quanto tempo esperar antes de abrir o resultado em tela cheia depois de um mate (a câmera termina antes). */
export const ESPERA_RESULTADO_MATE = 2100;

/** Seed estável por cena e sequência: repetir o mesmo evento reproduz a mesma composição. */
export function sementeCena(cena: Pick<Cena, 'tipo' | 'de' | 'para' | 'captura' | 'promocao'>, sequencia = 0): number {
  const texto = `${sequencia}|${cena.tipo}|${cena.de}|${cena.para}|${cena.captura ? 1 : 0}|${cena.promocao ? 1 : 0}`;
  let hash = 2166136261;
  for (let i = 0; i < texto.length; i++) hash = Math.imul(hash ^ texto.charCodeAt(i), 16777619);
  return hash >>> 0;
}

/** Intensidade do bloom limitada por evento, sem filtros globais na superfície do tabuleiro. */
export function intensidadeEmissao(cena: Pick<Cena, 'tipo' | 'captura' | 'promocao'>): number {
  if (cena.tipo === 'mate') return 1;
  if (cena.promocao) return 0.95;
  if (cena.tipo === 'xeque') return 0.82;
  if (cena.captura) return 0.72;
  return 0.5;
}

function casaDoRei(c: Chess, cor: 'w' | 'b'): string | undefined {
  for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === cor) return p.square;
  return undefined;
}

/**
 * Lê o lance `de→para` que levou de `antes` para `fen` e devolve a cena.
 * `antes` pode faltar (primeira posição): aí não há como saber captura/promoção.
 */
export function lerCena(antes: string | null, fen: string, de: string, para: string): Cena {
  const movida = antes ? pieceAt(antes, de) : undefined;
  const alvo = antes ? pieceAt(antes, para) : undefined;
  const ehPeao = movida === 'P' || movida === 'p';
  // en passant: peão anda na diagonal para uma casa vazia
  const enPassant = !!antes && ehPeao && !alvo && de[0] !== para[0];
  const captura = !!alvo || enPassant;
  const corMovida = movida ? (movida === movida.toUpperCase() ? 'w' : 'b') : undefined;
  const corCapturada = alvo ? (alvo === alvo.toUpperCase() ? 'w' : 'b') : enPassant && corMovida ? (corMovida === 'w' ? 'b' : 'w') : undefined;
  const promocao = ehPeao && (para[1] === '8' || para[1] === '1');
  const roque = (movida === 'K' || movida === 'k') && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) === 2;

  let rei: string | undefined;
  let reiVencedor: string | undefined;
  let mate = false;
  let xeque = false;
  try {
    const c = new Chess(fen);
    if (c.inCheck()) {
      xeque = true;
      rei = casaDoRei(c, c.turn());
      if (c.isCheckmate()) {
        mate = true;
        reiVencedor = casaDoRei(c, c.turn() === 'w' ? 'b' : 'w');
      }
    }
  } catch { /* FEN inválida: fica só o lance */ }

  const tipo: TipoCena = mate ? 'mate' : promocao ? 'promocao' : xeque ? 'xeque' : captura ? 'captura' : 'lance';
  return { tipo, de, para, captura, corCapturada, promocao, rei, reiVencedor, roque };
}

export interface Estilhaco {
  /** Deslocamento final em % da casa (100 = uma casa). */
  dx: number; dy: number;
  /** Direção do voo em graus e distância em % da casa (para fibras orientadas). */
  ang: number; dist: number;
  rot: number;
  atraso: number;
  tam: number;
}

/**
 * Estilhaços da captura: explosão radial com gravidade (sobem, abrem e caem).
 * Só valores numéricos; o CSS anima por transform/opacity.
 */
export function gerarEstilhacos(n: number, rnd: () => number = Math.random): Estilhaco[] {
  const out: Estilhaco[] = [];
  for (let i = 0; i < n; i++) {
    // espalha em volta, com viés para cima
    const ang = ((i / Math.max(1, n)) * 360 + (rnd() - 0.5) * 40) * (Math.PI / 180);
    const forca = 55 + rnd() * 70;
    const dx = Math.round(Math.cos(ang) * forca);
    const dy = Math.round(Math.sin(ang) * forca * 0.8 - 25 + 60); // gravidade: termina mais embaixo
    out.push({
      dx, dy,
      ang: Math.round(Math.atan2(dy, dx) * 180 / Math.PI),
      dist: Math.round(Math.hypot(dx, dy)),
      rot: Math.round((rnd() - 0.5) * 540),
      atraso: Math.round(rnd() * 60),
      tam: 7 + Math.floor(rnd() * 7),
    });
  }
  return out;
}

/** Faíscas que sobem (promoção): x em % da casa, subida em %. */
export function gerarFaiscas(n: number, rnd: () => number = Math.random): { x: number; sobe: number; atraso: number; tam: number }[] {
  return Array.from({ length: n }, () => ({
    x: Math.round(15 + rnd() * 70),
    sobe: Math.round(120 + rnd() * 220),
    atraso: Math.round(rnd() * 500),
    tam: 3 + Math.floor(rnd() * 4),
  }));
}

/** Padrão de vibração (impacto físico) por cena. Vazio = não vibra. */
export function vibracao(tipo: TipoCena): number[] {
  switch (tipo) {
    case 'captura': return [18];
    case 'xeque': return [12, 60, 12];
    case 'promocao': return [10, 40, 25];
    case 'mate': return [30, 80, 60];
    default: return [];
  }
}

/** Zoom da câmera no mate. */
export const ZOOM_MATE = 1.18;

/**
 * Enquadramento do mate: zoom em volta do centro e deslocamento que traz o rei para o meio,
 * sem mostrar o fundo atrás do tabuleiro (o deslocamento máximo é o que sobra do zoom).
 * Entrada e saída em % do tabuleiro.
 */
export function enquadrar(x: number, y: number, zoom = ZOOM_MATE): { tx: number; ty: number } {
  const max = (zoom - 1) * 50;
  const lim = (v: number) => Math.max(-max, Math.min(max, v));
  const r = (v: number) => Math.round(v * 100) / 100 || 0;
  return { tx: r(lim(-(x - 50) * zoom)), ty: r(lim(-(y - 50) * zoom)) };
}

/**
 * `fen` veio de `antes` por um único lance `de→para`? Evita cenas falsas ao navegar
 * pelos lances (voltar/avançar na análise pula posições).
 */
export function lanceUnico(antes: string, fen: string, de: string, para: string): boolean {
  try {
    const c = new Chess(antes);
    const m = c.move({ from: de, to: para, promotion: 'q' });
    if (!m) return false;
    const tab = (f: string) => f.split(' ')[0];
    if (tab(c.fen()) === tab(fen)) return true;
    // promoção para outra peça: confere o resto do tabuleiro trocando só a casa de destino
    if (m.promotion) {
      for (const p of ['r', 'b', 'n'] as const) {
        const d = new Chess(antes);
        d.move({ from: de, to: para, promotion: p });
        if (tab(d.fen()) === tab(fen)) return true;
      }
    }
    return false;
  } catch { return false; }
}

/** Poeira de luz do mate: pontinhos que derivam devagar (dx/dy em % do tabuleiro). */
export function gerarPoeira(n: number, rnd: () => number = Math.random): { x: number; y: number; dx: number; dy: number; atraso: number }[] {
  return Array.from({ length: n }, () => ({
    x: Math.round(rnd() * 100),
    y: Math.round(rnd() * 100),
    dx: Math.round((rnd() - 0.5) * 300),
    dy: Math.round(-100 - rnd() * 300),
    atraso: Math.round(300 + rnd() * 700),
  }));
}

/** Nome do momento na legenda técnica ao lado da casa (o mate tem título próprio). */
export function rotuloCena(c: Cena): string | null {
  if (c.tipo === 'promocao') return 'Promoção';
  if (c.tipo === 'xeque') return 'Xeque';
  if (c.tipo === 'captura') return 'Captura';
  if (c.tipo === 'lance' && c.roque) return 'Roque';
  return null;
}
