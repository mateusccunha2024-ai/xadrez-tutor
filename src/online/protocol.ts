// Protocolo do jogo online (compartilhado com server/src/online/protocol.ts). Ver docs/FASES_H_I.md.

// Ritmos (K3). "X+Y" = X minutos + Y segundos de incremento; "Nd" = N dias por lance (correspondência).
// Os valores antigos ('1+0','3+2','5+0','10+0','15+10','30+0') continuam válidos.
export type Ritmo =
  | '1+0' | '1+1' | '2+1' | '3+0' | '3+2' | '5+0' | '5+3' | '10+0' | '10+5' | '15+10' | '30+0' | '30+20'
  | '1d' | '2d' | '3d';
export const RITMOS: Ritmo[] = [
  '1+0', '1+1', '2+1', '3+0', '3+2', '5+0', '5+3', '10+0', '10+5', '15+10', '30+0', '30+20', '1d', '2d', '3d',
];
export type RitmoGrupo = 'bullet' | 'blitz' | 'rapida' | 'classica' | 'diaria';
/** Pool de rating (Glicko-2): clássica entra em "rapida". */
export type PoolRating = 'bullet' | 'blitz' | 'rapida' | 'diaria';
export const POOLS: PoolRating[] = ['bullet', 'blitz', 'rapida', 'diaria'];
export const RITMO_GRUPOS: { grupo: RitmoGrupo; nome: string; ritmos: Ritmo[] }[] = [
  { grupo: 'bullet', nome: 'Bullet', ritmos: ['1+0', '1+1', '2+1'] },
  { grupo: 'blitz', nome: 'Blitz', ritmos: ['3+0', '3+2', '5+0', '5+3'] },
  { grupo: 'rapida', nome: 'Rápida', ritmos: ['10+0', '10+5', '15+10'] },
  { grupo: 'classica', nome: 'Clássica', ritmos: ['30+0', '30+20'] },
  { grupo: 'diaria', nome: 'Diária', ritmos: ['1d', '2d', '3d'] },
];
export const RITMO_PADRAO: Ritmo = '5+0';

export const isRitmoValido = (v: unknown): v is Ritmo => typeof v === 'string' && (RITMOS as string[]).includes(v);
export const ehDiaria = (r: string): boolean => /^[1-3]d$/.test(r);
/** Dias por lance de um ritmo diário (0 se não for diário). */
export const diasDoRitmo = (r: string): number => (ehDiaria(r) ? Number(r[0]) : 0);
/** Minutos base e incremento em segundos de "X+Y" (null se for diário ou inválido). */
export function parseRitmo(r: string): { baseMin: number; incSeg: number } | null {
  const m = /^(\d{1,2})\+(\d{1,2})$/.exec(r);
  return m ? { baseMin: Number(m[1]), incSeg: Number(m[2]) } : null;
}
export function grupoDoRitmo(r: string): RitmoGrupo {
  return RITMO_GRUPOS.find((g) => (g.ritmos as string[]).includes(r))?.grupo ?? 'blitz';
}
export function poolDoRitmo(r: string): PoolRating {
  const g = grupoDoRitmo(r);
  return g === 'classica' ? 'rapida' : g;
}
/** Texto curto para chips: "3+2" -> "3+2"; "2d" -> "2 dias". */
export function rotuloRitmo(r: string): string {
  const d = diasDoRitmo(r);
  return d ? (d === 1 ? '1 dia' : `${d} dias`) : r;
}

/** Frases prontas (todas as partidas). Texto livre só entre amigos 13+ (Estado.textoLivre). */
export const FRASES: { id: string; texto: string }[] = [
  { id: 'boa-partida', texto: 'Boa partida!' },
  { id: 'boa-sorte', texto: 'Boa sorte!' },
  { id: 'bom-lance', texto: 'Bom lance!' },
  { id: 'obrigado', texto: 'Obrigado!' },
  { id: 'ops', texto: 'Ops, errei.' },
  { id: 'tempo', texto: 'Vamos com calma?' },
  { id: 'revanche', texto: 'Revanche?' },
  { id: 'gg', texto: 'Bem jogado!' },
  { id: 'oi', texto: 'Olá!' },
  { id: 'pensando', texto: 'Deixa eu pensar…' },
  { id: 'boa-defesa', texto: 'Boa defesa!' },
  { id: 'por-pouco', texto: 'Foi por pouco!' },
  { id: 'valeu', texto: 'Valeu pela partida!' },
  { id: 'ate-mais', texto: 'Até a próxima!' },
];
/** Reações rápidas (todas as partidas, como as frases prontas): aparecem por cima do tabuleiro do outro jogador. */
export const REACOES: { id: string; emoji: string; texto: string }[] = [
  { id: 'uau', emoji: '😮', texto: 'Uau!' },
  { id: 'boa', emoji: '👏', texto: 'Boa!' },
  { id: 'ops', emoji: '😅', texto: 'Ops!' },
  { id: 'hmm', emoji: '🤔', texto: 'Hmm…' },
  { id: 'fogo', emoji: '🔥', texto: 'Que jogada!' },
  { id: 'gg', emoji: '🤝', texto: 'Bom jogo!' },
];
/** Intervalo mínimo entre duas reações do mesmo jogador (o servidor descarta as que chegam antes). */
export const REACAO_INTERVALO_MS = 1500;
/** Tamanho máximo de uma mensagem livre no chat da partida. */
export const MAX_TEXTO = 200;
/** Figurinha: tamanho máximo da imagem em bytes e lado em pixels. */
export const MAX_FIGURINHA_BYTES = 200 * 1024;
export const LADO_FIGURINHA = 256;

// ---------- HTTP ----------
export interface ContaReq { apelido: string }
export interface ContaResp { id: string; token: string; apelido: string; rating: number }
export interface Previsao { vitoria: number; empate: number; derrota: number }
export interface HistoricoItem {
  jogoId: string; oponente: string; cor: 'b' | 'p'; resultado: '1-0' | '0-1' | '1/2-1/2'; motivo: string;
  ritmo: Ritmo; valendo: boolean; delta: number; data: number;
}
/** jogoId = partida em andamento (para voltar a ela). */
export interface MeResp {
  /** Conta com senha (entra em outro aparelho); admin; títulos/conquistas dados pela administração; quando o progresso foi guardado. */
  temSenha?: boolean;
  admin?: 'dono' | 'extra' | null;
  dados?: string[];
  progEm?: number | null;
  /** Banimento em vigor e último presente de baús da administração. */
  suspensao?: { ate: number | null; em: number; motivo?: string };
  presente?: { em: number; bau: 'madeira' | 'prata' | 'real' | 'mestre'; qtd: number };
  id: string; apelido: string; rating: number; jogoId?: string;
  rd?: number; partidas?: number; historico?: HistoricoItem[]; bloqueados?: string[];
  /** Rating por pool (bullet/blitz/rapida/diaria); `rating` continua sendo o de blitz (compatível). */
  ratings?: Partial<Record<PoolRating, number>>;
  /** Partidas valendo jogadas em cada ritmo. */
  partidasPool?: Partial<Record<PoolRating, number>>;
  /** Glicko: RD atual de cada ritmo (acima de 110 = provisório), melhor rating já tido e rating depois de cada partida (as últimas 60). */
  rds?: Partial<Record<PoolRating, number>>;
  melhores?: Partial<Record<PoolRating, number>>;
  series?: Partial<Record<PoolRating, number[]>>;
  /** Partidas diárias em andamento ("minhas partidas diárias"). */
  diarias?: DiariaRef[];
  /** Avatar: 'p:<preset>' ou 'f:<versão>'. */
  avatar?: string;
  /** Última troca de apelido (ms epoch): dá para trocar de novo 7 dias depois. */
  renomeadoEm?: number;
}
export interface DiariaRef {
  jogoId: string; adversario: string; ritmo: Ritmo; cor: 'b' | 'p';
  /** De quem é a vez e até quando (ms epoch). */
  vez: 'b' | 'p'; prazo: number; lances: number; valendo?: boolean;
}
export interface FilaReq { ritmo: Ritmo; valendo: boolean }
export type FilaResp = { jogoId: string } | { esperando: true };
/** Igual a server/src/online/par.ts: partidas valendo por par de amigos por dia. */
export const MAX_VALENDO_PAR_DIA = 3;
export interface DesafioReq { ritmo: Ritmo; valendo?: boolean }
export interface DesafioResp { codigo: string }
/** `limiteRating`: o desafio pedia rating, mas os dois já jogaram o limite de partidas valendo do dia entre si. */
export interface DesafioAceitoResp { jogoId: string; valendo?: boolean; limiteRating?: boolean }
/** GET /online/desafio/:codigo (só quem criou): pronto quando alguém aceitou. */
/** Para quem criou: se já começou. Para quem abriu o link: `convite` (quem desafiou, ritmo, se vale rating). */
export interface DesafioStatusResp { pronto: boolean; jogoId?: string; valendo?: boolean; limiteRating?: boolean; convite?: { apelido: string; ritmo: Ritmo; valendo: boolean; aceito: boolean } }
/** POST /online/bloquear|desbloquear {apelido}|{jogoId}; POST /online/denuncia {jogoId, motivo} (alias /online/denunciar). */
export interface BloquearReq { apelido?: string; jogoId?: string }
export type MotivoDenuncia = 'trapaca' | 'ofensivo' | 'apelido' | 'abandono' | 'outro';
export interface DenunciaReq { jogoId?: string; apelido?: string; motivo: MotivoDenuncia }

// ---------- WebSocket: GET /online/jogo/:id?token=... ----------
export type MsgCliente =
  | { t: 'lance'; uci: string; /** lance saído da fila de pré-lances */ pre?: boolean }
  | { t: 'empate' }
  | { t: 'desistir' }
  | { t: 'revanche' }
  | { t: 'msg'; id: string }
  | { t: 'reacao'; id: string }
  | { t: 'texto'; texto: string }
  /** Reconfere se o texto livre já vale (alguém acabou de confirmar a idade). */
  | { t: 'chat' }
  /** Figurinha (imagem WebP/PNG ≤ 60 KB em base64): só entre amigos 13+ (Estado.amigos). */
  | { t: 'figurinha'; img: string }
  /** Keepalive: o servidor responde {t:'pong', c} com a mesma marca `c` (o app mede o RTT). `rtt` = último RTT medido (ms). */
  | { t: 'ping'; c: number; rtt?: number }
  /** Pede o estado completo se o `ply` do app estiver diferente do servidor. */
  | { t: 'sync'; ply: number };

/** motivo: xeque-mate | tempo | desistencia | abandono | afogamento | empate-acordado | material | repeticao | 50-lances | inatividade | abortada.
 *  rating: só em partida valendo, com a variação já aplicada. */
export interface Fim {
  resultado: '1-0' | '0-1' | '1/2-1/2'; motivo: string;
  rating?: { b: { rating: number; delta: number }; p: { rating: number; delta: number } };
  /** Partida combinada que pedia rating, mas acabou antes do 10º lance de cada um: não valeu. */
  semRating?: 'curta';
}
export interface Estado {
  t: 'estado';
  fen: string;
  pgn: string;
  brancas: string;
  pretas: string;
  /** Ids das contas (para achar a própria cor mesmo depois de trocar o apelido). Ausente em servidores antigos. */
  ids?: { b: string; p: string };
  /** Rating de cada jogador ao começar a partida (para os cartões). Ausente em servidores antigos. */
  /** Títulos equipados (ids da lista do app). */
  titulos?: { b?: string; p?: string };
  /** Avatares ('p:<preset>' ou 'f:<versão>'). */
  avatares?: { b?: string; p?: string };
  ratings?: { b: number; p: number };
  /** Glicko, só no começo de partida valendo: quanto cada um ganha/perde (vitória/empate/derrota) e quem está com rating provisório. */
  previsao?: { b: Previsao; p: Previsao };
  provisorio?: { b?: boolean; p?: boolean };
  /** Tempo restante em ms: b = brancas, p = pretas. */
  relogio: { b: number; p: number };
  /** De quem é a vez: 'b' brancas, 'p' pretas. */
  vez: 'b' | 'p';
  fim?: Fim;
  /** Número de lances (meios-lances) já jogados. Ausente em servidores antigos. */
  ply?: number;
  /** Hora do servidor (ms epoch) em que este estado foi montado. */
  ts?: number;
  /** Partida diária: prazo (ms epoch) de quem está na vez. Sem relógio correndo. */
  prazo?: number;
  /** Partida ao vivo: ms até quem é da vez perder por inatividade. */
  inativoMs?: number;
  /** Oferta de empate pendente (cor de quem ofereceu). */
  empate?: 'b' | 'p';
  /** Quem já pediu revanche (só depois do fim). */
  revanche?: ('b' | 'p')[];
  /** Chat livre liberado (os dois têm 13+ confirmado, amigos ou não). Sem isso, só frases prontas. */
  textoLivre?: boolean;
  /** Os dois são amigos aceitos (libera figurinhas se textoLivre). */
  amigos?: boolean;
  /** A partida vale rating (ausente em servidores antigos). */
  valendo?: boolean;
  /** Pediram valendo, mas os dois já jogaram o limite de partidas valendo do dia entre si: é amistosa. */
  limiteRating?: boolean;
}
/** Lance compacto (v2): uci + relógios + ply. Só vai a quem conectou com `v=2`; os outros recebem o Estado completo. */
export interface LanceMsg {
  t: 'lance'; uci: string; ply: number; vez: 'b' | 'p'; relogio: { b: number; p: number }; ts: number; prazo?: number;
}
export type MsgServidor =
  | Estado
  | LanceMsg
  | { t: 'pong'; c: number; ts: number }
  | { t: 'erro'; msg: string }
  | { t: 'msg'; de: string; id: string }
  | { t: 'reacao'; de: string; id: string }
  | { t: 'texto'; de: string; texto: string }
  | { t: 'figurinha'; de: string; img: string }
  | { t: 'empate'; de: 'b' | 'p' }
  | { t: 'revanche'; jogoId: string };
