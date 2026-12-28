// Protocolo SOCIAL (Fase J) — amigos, chat, ligação, moderação. Ver docs/FASE_J.md e docs/ONLINE.md.
// ARQUIVO COMPARTILHADO: server/src/social/protocol.ts e src/social/protocol.ts devem ser IDÊNTICOS. Sem imports.
//
// Autenticação: o mesmo token da conta online (`Authorization: Bearer <token>`, ou `?token=` só nos WebSockets).
// Todas as rotas ficam em /online/social/*. Erros: { erro: texto em PT-BR, codigo }.

// ---------- Constantes ----------
export const MAX_TEXTO = 2000; // caracteres
export const MAX_FIGURINHA_BYTES = 200 * 1024; // figurinha (também animada): 200 KB
export const MAX_MIDIA_BYTES = 1024 * 1024; // imagem ou áudio: 1 MB
export const MAX_AUDIO_S = 60;
export const MAX_IMAGEM_PX = 1280; // o app comprime antes (JPEG ~0.7)
export const MAX_GRUPO = 30; // membros, contando o criador
export const MAX_NOME_GRUPO = 40;
export const MAX_AMIGOS = 100;
export const MAX_PEDIDOS = 50;
export const APAGAR_PARA_TODOS_MS = 3600_000; // 1 h
export const PAGINA_PADRAO = 30;
export const PAGINA_MAX = 100;
export const DIGITANDO_MS = 5000;
/** Teto anti-enxurrada de mensagens de texto por conta, por conversa, em 1 minuto (WebSocket e HTTP). */
export const MSG_POR_MIN = 120;
export const CHAMADA_TOCA_MS = 45_000; // sem resposta = perdida
export const DENUNCIA_COPIA = 30; // últimas mensagens guardadas na denúncia
export const DENUNCIA_DIAS = 30;
export const STUN = 'stun:stun.cloudflare.com:3478';

/** Configuração ICE segura para envio ao cliente; credenciais TURN são temporárias. */
export interface IceServerConfig { urls: string | string[]; username?: string; credential?: string }
export const PRESENCA_MS = 90_000; // visto há menos que isso = online

/** Mensagens temporárias (ms): 0 = desligado. */
export const TEMPORARIAS_MS = { off: 0, '24h': 86_400_000, '7d': 7 * 86_400_000, '90d': 90 * 86_400_000 } as const;
export type Temporarias = keyof typeof TEMPORARIAS_MS;

/** Frases prontas (únicas permitidas a menores de 13 anos). A mensagem leva só o `id`. */
export const SOCIAL_FRASES: { id: string; texto: string }[] = [
  { id: 'oi', texto: 'Oi!' },
  { id: 'tudo-bem', texto: 'Tudo bem?' },
  { id: 'vamos-jogar', texto: 'Vamos jogar?' },
  { id: 'boa-partida', texto: 'Boa partida!' },
  { id: 'boa-sorte', texto: 'Boa sorte!' },
  { id: 'bom-lance', texto: 'Bom lance!' },
  { id: 'obrigado', texto: 'Obrigado!' },
  { id: 'revanche', texto: 'Revanche?' },
  { id: 'gg', texto: 'Bem jogado!' },
  { id: 'ja-volto', texto: 'Já volto.' },
  { id: 'ate-mais', texto: 'Até mais!' },
  { id: 'valeu', texto: 'Valeu!' },
];

// ---------- Códigos de erro (campo `codigo`) ----------
export type CodigoErroSocial =
  | 'nao_autorizado' | 'corpo_invalido' | 'muitas_requisicoes' | 'desafio_espere' | 'em_partida' | 'nao_encontrado' | 'usuario_inexistente'
  | 'social_desativado' // 503: servidor sem o Durable Object de chat
  | 'conta_suspensa' // 403: conta suspensa pela moderação (campo extra `ate`: ms ou null = permanente)
  | 'idade_nao_informada' // 403: responda POST /idade antes
  | 'idade_travada' // 403: de "não" para "sim" só pela administração (a pedido do responsável)
  | 'menor_restrito' // 403: menor de 13 só usa frases prontas/desafio (sem texto, mídia, ligação, grupos)
  | 'so_amigos' | 'ja_amigos' | 'proprio_usuario' | 'bloqueado' | 'limite_amigos' | 'limite_pedidos'
  | 'pedido_inexistente'
  | 'conversa_inexistente' | 'nao_membro' | 'conversa_fechada' | 'texto_invalido' | 'frase_invalida'
  | 'midia_invalida' | 'midia_grande' | 'midia_inexistente' | 'mensagem_inexistente' | 'prazo_apagar'
  | 'grupo_cheio' | 'nome_invalido' | 'so_admin' | 'nao_e_grupo' | 'membro_invalido' | 'menor_em_grupo'
  | 'temporarias_invalido' | 'motivo_invalido' | 'ligacao_invalida' | 'sem_ligacao' | 'ligacao_em_curso';

// ---------- Tipos de dados ----------
export type MotivoDenunciaSocial = 'assedio' | 'ofensivo' | 'conteudo_improprio' | 'spam' | 'menor' | 'outro';
export const MOTIVOS_SOCIAL: MotivoDenunciaSocial[] = ['assedio', 'ofensivo', 'conteudo_improprio', 'spam', 'menor', 'outro'];

export interface AmigoInfo {
  id: string;
  apelido: string;
  online: boolean;
  /** Avatar: 'p:<preset>' ou 'f:<versão>' (foto, todos os jogadores veem). */
  avatar?: string;
  /** em partida agora (jogoId) — para "assistir"/status. */
  jogoId?: string;
  /** Está numa partida ao vivo agora (mesmo com a atividade escondida): não pode ser desafiado. */
  emPartida?: boolean;
  rating: number;
  /** O que o amigo faz agora (opcional/compatível). Ausente = nada a mostrar ou ele desligou a opção. */
  atividade?: AtividadeAmigo;
}
export type AtividadeAmigo =
  | { tipo: 'jogando'; contra: string; ritmo: string; ao_vivo: boolean; jogoId?: string }
  | { tipo: 'escola'; nivel: number; licao: string };
/** POST /atividade {nivel, licao}: sinal leve da Escola (a cada ~60 s; vale 2 min). Com a opção desligada o servidor ignora. */
export interface AtividadeReq { nivel: number; licao: string }
/** POST /atividade/opcao {mostrar} */
export interface AtividadeOpcaoReq { mostrar: boolean }
/** GET /assistir/<jogoId>: estado ao vivo da partida de um amigo. */
export interface EstadoAssistir {
  jogoId: string; ritmo: string; brancas: string; pretas: string; fen: string; pgn: string; ply: number;
  vez: 'b' | 'p'; ultimo?: string; relogio: { b: number; p: number }; atrasado: boolean;
  fim?: { resultado: string; motivo: string };
}
export interface PedidoInfo { id: string; apelido: string; em: number }

/** GET /online/social/estado */
export interface EstadoSocial {
  /** null = ainda não respondeu (o app mostra "Você tem 13 anos ou mais?"). */
  maior13: boolean | null;
  amigos: AmigoInfo[];
  recebidos: PedidoInfo[];
  enviados: PedidoInfo[];
  /** código curto ativo (se já gerou) */
  codigo?: string;
  /** "Mostrar para amigos o que estou fazendo" (padrão true). */
  mostrarAtividade?: boolean;
}
/** POST /idade {maior13}: "sim" nunca volta a "não"; de "não" para "sim" só pelo ADM (403 idade_travada). `confirmar` é ignorado. */
export interface IdadeReq { maior13: boolean; confirmar?: boolean }
export interface IdadeResp { maior13: boolean }
/** POST /codigo → código curto "#ABC234" (vale 7 dias) para o link de convite: <app>?amigo=<codigo ou apelido>. */
export interface CodigoResp { codigo: string; apelido: string; expiraEm: number }
/** POST /amigos/pedir {codigo: apelido ou "#ABC234"} → 'enviado' (pendente) | 'amigos' (o outro já tinha pedido). Bloqueado: responde 'enviado' sem entregar. */
export interface PedirReq { codigo: string }
export interface PedirResp { estado: 'enviado' | 'amigos' }
/** POST /amigos/aceitar|recusar|remover {id} */
export interface AmigoIdReq { id: string }
/** POST /amigos/desafiar {id, ritmo, valendo?}: manda um convite de partida na conversa 1:1 (mensagem tipo 'desafio'). */
export interface DesafiarReq { id: string; ritmo: string; valendo?: boolean }
/** POST /bloquear|desbloquear {id} (também desfaz amizade e fecha a conversa 1:1). */
export interface BloquearSocialReq { id: string }

export type TipoMensagem = 'texto' | 'frase' | 'imagem' | 'audio' | 'figurinha' | 'desafio' | 'ligacao' | 'sistema';
export interface MidiaInfo { id: string; mime: string; bytes: number; dur?: number }
export interface Mensagem {
  /** número crescente por conversa (paginação e "lido") */
  id: number;
  de: string; // id da conta ('' em mensagem do sistema)
  apelido: string;
  tipo: TipoMensagem;
  texto?: string; // texto / texto da frase / descrição do sistema
  frase?: string; // id em SOCIAL_FRASES
  midia?: MidiaInfo;
  /** desafio: código do desafio (aceitar com POST /online/desafio/:codigo) + ritmo/valendo */
  desafio?: { codigo: string; ritmo: string; valendo: boolean };
  /** ligacao: resumo ("voz"/"video", duração em s, perdida?) */
  ligacao?: { video: boolean; dur: number; perdida: boolean };
  em: number;
  /** quando some (mensagens temporárias) */
  exp?: number;
  /** apagada para todos: some texto/mídia, fica o aviso */
  apagada?: boolean;
}
export interface MembroInfo { id: string; apelido: string; admin: boolean }
export interface ResumoConversa {
  id: string;
  tipo: 'dm' | 'grupo';
  nome?: string; // grupo
  membros: MembroInfo[];
  criador: string; // id
  temporarias: Temporarias;
  /** só frases/desafio (algum membro tem menos de 13 anos) */
  restrita: boolean;
  fechada: boolean; // amizade desfeita/bloqueio
  naoLidas: number;
  ultima?: Mensagem;
  /** última mensagem lida por cada outro membro (para "visto") */
  lidos: Record<string, number>;
}
/** GET /online/social/conversas */
export interface ConversasResp { conversas: ResumoConversa[] }
/** POST /conversas/dm {id} → abre (ou cria) a conversa 1:1 com um amigo. */
export interface DmReq { id: string }
export interface DmResp { conversa: ResumoConversa }
/** POST /grupos {nome, membros: [id de amigos]} */
export interface GrupoReq { nome: string; membros: string[] }
/** GET /conversa/:id/mensagens?antes=<id>&limite=30 → mais novas por último. `fim` = não há mais antigas. */
export interface MensagensResp { mensagens: Mensagem[]; fim: boolean }
/** POST /conversa/:id/mensagem {texto} | {frase} */
export type EnviarReq = { texto: string } | { frase: string };
/** POST /conversa/:id/midia?tipo=imagem|audio[&dur=segundos] com o arquivo como corpo (Content-Type da mídia). → Mensagem */
/** GET /conversa/:id/midia/:midiaId (Authorization ou ?token=) → bytes com o Content-Type original. */
export interface LidoReq { ate: number }
export interface ApagarReq { id: number }
export interface TemporariasReq { opcao: Temporarias }
export interface MembroReq { id: string }
export interface NomeReq { nome: string }
/** POST /denunciar {conversa, motivo, msgId?} (copia as últimas 30 mensagens + mídias por 30 dias) */
export interface DenunciaSocialReq { conversa: string; motivo: MotivoDenunciaSocial; msgId?: number; texto?: string }
export interface DenunciaSocialResp { ok: true; id: string }

// ---------- WebSocket: GET /online/social/conversa/:id/ws?token=... ----------
export type MsgSocialCliente =
  | { t: 'msg'; texto: string }
  | { t: 'frase'; frase: string }
  | { t: 'digitando' }
  | { t: 'lido'; ate: number }
  | { t: 'apagar'; id: number }
  // ligação (só conversa 1:1 entre amigos adultos); sinalização WebRTC repassada ao outro lado
  | { t: 'chamar'; video: boolean }
  | { t: 'aceitar' }
  | { t: 'recusar' }
  | { t: 'desligar' }
  | { t: 'oferta'; sdp: string }
  | { t: 'resposta'; sdp: string }
  | { t: 'ice'; candidato: unknown };

export type MsgSocialServidor =
  | { t: 'oi'; resumo: ResumoConversa; ligacao?: { video: boolean; de: string; estado: 'tocando' | 'ativa' }; stun: string; iceServers?: IceServerConfig[] }
  | { t: 'msg'; m: Mensagem }
  | { t: 'apagada'; id: number }
  | { t: 'expirou'; ids: number[] }
  | { t: 'digitando'; de: string }
  | { t: 'lido'; de: string; ate: number }
  | { t: 'resumo'; resumo: ResumoConversa } // membros/nome/temporarias/fechada mudaram
  | { t: 'chamada'; de: string; video: boolean } // tocando
  | { t: 'ice-config'; iceServers: IceServerConfig[] } // TURN temporário, emitido só quando uma chamada começa
  | { t: 'aceitou'; de: string }
  | { t: 'recusou'; de: string }
  | { t: 'desligou'; de: string; motivo: 'desligou' | 'perdida' | 'recusada' | 'saiu' }
  | { t: 'oferta'; sdp: string }
  | { t: 'resposta'; sdp: string }
  | { t: 'ice'; candidato: unknown }
  | { t: 'erro'; codigo: CodigoErroSocial; msg: string }
  | { t: 'expulso'; motivo: 'suspensa' | 'removido' | 'fechada' };

/** Fluxo da ligação: A 'chamar' → B recebe 'chamada' → B 'aceitar' → A recebe 'aceitou' e envia 'oferta' → B 'resposta' → ambos trocam 'ice'.
 *  Qualquer um 'desligar'. Sem resposta em 45 s: 'desligou' motivo 'perdida'. TURN é obtido pelo servidor com credenciais temporárias; sem configuração, usa STUN como fallback. */

// ---------- Moderação (ADMIN_SECRET: Authorization: Bearer <segredo>) ----------
export type DuracaoSuspensao = '1d' | '7d' | '30d' | 'permanente';
export interface DenunciaSocialRec {
  id: string;
  em: number;
  de: string; // apelido de quem denunciou
  contra?: string; // apelido do denunciado (autor da mensagem ou o outro do 1:1)
  conversa: string;
  conversaTipo: 'dm' | 'grupo';
  motivo: MotivoDenunciaSocial;
  msgId?: number;
  texto?: string;
  resolvida: boolean;
  resolvidaEm?: number;
  nota?: string;
  /** últimas 30 mensagens (com texto e ids de mídia), mesmo as temporárias */
  mensagens: Mensagem[];
}
/** GET /online/admin/denuncias?estado=abertas|todas → { denuncias: DenunciaSocialRec[] (sem `mensagens` na lista) }
 *  GET /online/admin/denuncias/:id → DenunciaSocialRec completa
 *  GET /online/admin/denuncias/:id/midia/:midiaId → bytes
 *  POST /online/admin/denuncias/:id/resolver {nota?}
 *  POST /online/admin/suspender {apelido, duracao}
 *  POST /online/admin/suspensao/remover {apelido}
 *  GET /online/admin/conta?apelido= → { apelido, suspensao: null | { ate: number | null, em: number }, maior13: boolean | null } */
export interface SuspenderReq { apelido: string; duracao: DuracaoSuspensao; motivo?: string }
