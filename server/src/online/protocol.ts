// Protocolo do jogo online (compartilhado com server/src/online/protocol.ts). Ver docs/FASES_H_I.md.

export type Ritmo = '1+0' | '3+2' | '5+0' | '10+0' | '15+10' | '30+0';
export const RITMOS: Ritmo[] = ['1+0', '3+2', '5+0', '10+0', '15+10', '30+0'];

/** Frases prontas (não há chat livre). */
export const FRASES: { id: string; texto: string }[] = [
  { id: 'boa-partida', texto: 'Boa partida!' },
  { id: 'boa-sorte', texto: 'Boa sorte!' },
  { id: 'bom-lance', texto: 'Bom lance!' },
  { id: 'obrigado', texto: 'Obrigado!' },
  { id: 'ops', texto: 'Ops, errei.' },
  { id: 'tempo', texto: 'Vamos com calma?' },
  { id: 'revanche', texto: 'Revanche?' },
  { id: 'gg', texto: 'Bem jogado!' },
];

// ---------- HTTP ----------
export interface ContaReq { apelido: string }
export interface ContaResp { id: string; token: string; apelido: string; rating: number }
export interface HistoricoItem {
  jogoId: string; oponente: string; cor: 'b' | 'p'; resultado: '1-0' | '0-1' | '1/2-1/2'; motivo: string;
  ritmo: Ritmo; valendo: boolean; delta: number; data: number;
}
/** jogoId = partida em andamento (para voltar a ela). */
export interface MeResp {
  id: string; apelido: string; rating: number; jogoId?: string;
  rd?: number; partidas?: number; historico?: HistoricoItem[]; bloqueados?: string[];
}
export interface FilaReq { ritmo: Ritmo; valendo: boolean }
export type FilaResp = { jogoId: string } | { esperando: true };
export interface DesafioReq { ritmo: Ritmo; valendo?: boolean }
export interface DesafioResp { codigo: string }
export interface DesafioAceitoResp { jogoId: string }
/** GET /online/desafio/:codigo (só quem criou): pronto quando alguém aceitou. */
export interface DesafioStatusResp { pronto: boolean; jogoId?: string }
/** POST /online/bloquear|desbloquear {apelido}|{jogoId}; POST /online/denuncia {jogoId, motivo} (alias /online/denunciar). */
export interface BloquearReq { apelido?: string; jogoId?: string }
export type MotivoDenuncia = 'trapaca' | 'ofensivo' | 'apelido' | 'abandono' | 'outro';
export interface DenunciaReq { jogoId?: string; apelido?: string; motivo: MotivoDenuncia }

// ---------- WebSocket: GET /online/jogo/:id?token=... ----------
export type MsgCliente =
  | { t: 'lance'; uci: string }
  | { t: 'empate' }
  | { t: 'desistir' }
  | { t: 'revanche' }
  | { t: 'msg'; id: string };

/** motivo: xeque-mate | tempo | desistencia | abandono | afogamento | empate-acordado | material | repeticao | 50-lances | abortada.
 *  rating: só em partida valendo, com a variação já aplicada. */
export interface Fim {
  resultado: '1-0' | '0-1' | '1/2-1/2'; motivo: string;
  rating?: { b: { rating: number; delta: number }; p: { rating: number; delta: number } };
}
export interface Estado {
  t: 'estado';
  fen: string;
  pgn: string;
  brancas: string;
  pretas: string;
  /** Tempo restante em ms: b = brancas, p = pretas. */
  relogio: { b: number; p: number };
  /** De quem é a vez: 'b' brancas, 'p' pretas. */
  vez: 'b' | 'p';
  fim?: Fim;
  /** Oferta de empate pendente (cor de quem ofereceu). */
  empate?: 'b' | 'p';
  /** Quem já pediu revanche (só depois do fim). */
  revanche?: ('b' | 'p')[];
}
export type MsgServidor =
  | Estado
  | { t: 'erro'; msg: string }
  | { t: 'msg'; de: string; id: string }
  | { t: 'empate'; de: 'b' | 'p' }
  | { t: 'revanche'; jogoId: string };
