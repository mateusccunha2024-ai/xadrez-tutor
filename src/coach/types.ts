import type { Color, Square } from 'chess.js';
import type { MoveReview } from '../analysis';

export type CorSeta = 'verde' | 'vermelho' | 'amarelo' | 'azul';

export interface Seta {
  de: Square;
  para: Square;
  cor: CorSeta;
}

export interface Opcao {
  id: string;
  texto: string;
}

/**
 * Papel da fala no roteiro didático: observar → perguntar → dica → porquê → regra → mini-checagem.
 * A UI usa para escolher o estado do mascote (acerto → comemorando, erro → preocupado, ...).
 */
export type TipoFala = 'observar' | 'pergunta' | 'dica' | 'porque' | 'regra' | 'checagem' | 'acerto' | 'erro' | 'elogio';

/** Mensagem do professor para a UI. */
export interface CoachMessage {
  fala: string;
  /** Papel da fala no roteiro (define o estado do mascote). */
  tipo?: TipoFala;
  /** Mini-checagem: pergunta que o aluno responde sozinho antes do próximo lance. */
  checagem?: string;
  opcoes?: Opcao[];
  setas?: Seta[];
  destaque?: Square[];
  /** Só no diálogo socrático: a conversa acabou. */
  fim?: boolean;
  /** Só no diálogo socrático: resultado da última resposta. */
  acertou?: boolean;
}

/** Pedido de explicação. Com `review`, explica o lance; sem ele, a posição `fen`. */
export interface CoachContext {
  fen: string;
  review?: MoveReview;
  /** Lado do aluno (padrão: quem jogou no review, ou quem joga na FEN). */
  aluno?: Color;
  seed?: number;
  /** Lances UCI que a resposta pode citar/desenhar (padrão: todos os legais). */
  allowedMoves?: string[];
}
