export interface KV {
  get(key: string): Promise<string | null>;
  list?(opts?: { prefix?: string; limit?: number; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete?: boolean; cursor?: string }>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CounterStub {
  fetch(url: string, init?: RequestInit): Promise<Response>;
}
export interface CounterNamespace {
  idFromName(name: string): unknown;
  get(id: any): CounterStub;
}
/** Binding opcional do Rate Limiting nativo da Cloudflare (ver README). */
export interface NativeLimiter {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}

/** Namespace de Durable Objects genérico (Conta, Game, Fila do jogo online). */
export interface DOStub {
  fetch(input: string | Request, init?: RequestInit): Promise<Response>;
}
export interface DONamespace {
  idFromName(name: string): unknown;
  idFromString?(hex: string): unknown;
  get(id: any): DOStub;
}

/** Subconjunto do D1 usado pelas métricas. */
export interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  all<T = unknown>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
}
export interface D1Db {
  prepare(sql: string): D1Stmt;
  batch(stmts: D1Stmt[]): Promise<unknown[]>;
  exec(sql: string): Promise<unknown>;
}

export interface Env {
  KV: KV;
  DB?: D1Db; // D1 `xadrez-tutor-metricas`: métricas anônimas de retenção (opcional)
  // Jogo online (Fase I): opcionais para o professor continuar funcionando sem eles.
  CONTAS?: DONamespace; // Durable Object `Conta` (1 por apelido)
  GAMES?: DONamespace; // Durable Object `Game` (1 por partida)
  FILA?: DONamespace; // Durable Object `Fila` (1 só)
  CHATS?: DONamespace; // Durable Object `Chat` (1 por conversa; Fase J)
  RANKING?: DONamespace; // Durable Object `Ranking` (1 só, "global"): aba Rankings
  MERCADO?: DONamespace; // Durable Object `Mercado` (1 só, "global"): anúncios entre jogadores
  TROCAS?: DONamespace; // Durable Object `Trocas` (1 só, "global"): trocas entre amigos e envios de moedas
  TURN_KEY_ID?: string; // Cloudflare Realtime TURN: identificador da chave (não é segredo)
  TURN_KEY_API_TOKEN?: string; // Cloudflare Realtime TURN: segredo da chave, configurar via wrangler secret
  FCM_SERVICE_ACCOUNT?: string; // JSON da conta de serviço do Firebase (notificações push); vazio = sem push
  BREVO_API_KEY?: string; // envio do código de verificação de e-mail (Brevo)
  EMAIL_REMETENTE?: string; // remetente confirmado no Brevo (ex.: seu Gmail)
  ADMIN_SECRET?: string; // backup (só leitura) e chave da criptografia do arquivo de backup no CI
  RESTORE_SECRET?: string; // restauração (sobrescreve tudo): só durante uma migração; 32+ caracteres, diferente do ADMIN_SECRET
  ONLINE_IP_PER_MINUTE?: string; // requisições online por IP/min (padrão 120)
  ONLINE_CONTAS_POR_HORA?: string; // contas novas por IP/hora (padrão 5)
  clock?: () => number; // SÓ TESTES: relógio falso para os Durable Objects
  COUNTERS: CounterNamespace; // Durable Object `Counter`: contadores atômicos
  RATE_LIMITER?: NativeLimiter;
  // Segredos (wrangler secret put)
  ANTHROPIC_API_KEY: string;
  JWT_SECRET: string;
  GOOGLE_SERVICE_ACCOUNT_JSON?: string;
  RTDN_SECRET?: string;
  GITHUB_OAUTH_CLIENT_ID?: string; // ADM v2: OAuth App do GitHub
  GITHUB_OAUTH_CLIENT_SECRET?: string;
  // Variáveis (wrangler.toml)
  ALLOWED_ORIGINS?: string;
  COACH_MODEL?: string;
  COACH_MODEL_FREE?: string;
  COACH_MAX_TOKENS?: string;
  FREE_DAILY?: string;
  PREMIUM_DAILY?: string;
  IP_PER_MINUTE?: string;
  ANDROID_PACKAGE?: string;
  PRODUCT_IDS?: string;
  IP_FREE_DAILY?: string; // perguntas grátis por IP/dia (padrão 15)
  DAILY_BUDGET_CALLS?: string; // teto global/dia de chamadas à IA: desliga o plano grátis (padrão 500)
  DAILY_BUDGET_CALLS_PREMIUM?: string; // teto global/dia para o premium (padrão 5x o grátis)
  DAILY_BUDGET_TOKENS?: string; // idem, em tokens estimados (padrão 1.000.000)
  DAILY_BUDGET_TOKENS_PREMIUM?: string;
  PLAY_ACEITA_TESTE?: string; // "1" = aceita compras de teste (purchaseType 0) nas moedas; padrão: recusa
  ADMIN_GITHUB_IDS?: string; // ids numéricos do GitHub permitidos no ADM (veja README)
  ADMIN_GITHUB_LOGINS?: string; // logins do GitHub que podem entrar no ADM (separados por vírgula, sem diferenciar maiúsculas)
  ADMIN_SITE_URL?: string; // URL do site de ADM: destino do login (#token=) e única origem aceita no CORS de /admin/*
  REQUIRE_INTEGRITY?: string; // "true" => sessão grátis exige Play Integrity
}

export interface Deps {
  fetch: typeof fetch;
  now: () => number;
  /** Aleatório em [0,1) (injetável nos testes); padrão: crypto. */
  random?: () => number;
}

export type Plan = 'free' | 'premium';

export const CONTEXTOS = ['partida-terminada', 'treino', 'licao', 'jogo-contra-bot'] as const;
export type Contexto = (typeof CONTEXTOS)[number];

export interface Fato {
  tipo: string;
  texto: string;
  lance?: string; // UCI
  pv?: string[]; // UCI
}

export const INTENCOES = ['porque_erro', 'qual_ameaca', 'plano', 'explique_lance', 'dica'] as const;
export type Intencao = (typeof INTENCOES)[number];

export type GameRef =
  | { fonte: 'chesscom'; id: string; usuario: string; mes: string } // mes = "YYYY-MM"
  | { fonte: 'lichess' | 'local'; id: string };

export interface CoachRequest {
  contexto: Contexto;
  fen: string;
  lancesRecentes: string[];
  /** partida-terminada: vindos do app (após verificar gameRef). Demais contextos: calculados pelo servidor. */
  fatos: Fato[];
  gameRef?: GameRef;
  itemId?: string;
  lanceAluno?: string; // UCI, legal na fen
  pergunta?: { intencao: Intencao; texto?: string };
  perfil?: { nivel?: string; temasFracos?: string[] };
  historicoIds?: string[]; // ids assinados devolvidos antes pelo servidor
  historicoConversa?: { papel: 'professor'; texto: string }[]; // preenchido pelo servidor após verificar as ids
}

export interface CoachResponse {
  fala: string;
  pergunta?: string;
  setas: { de: string; para: string }[];
  lancesCitados: string[];
  fallback?: boolean;
  falaId?: string; // id assinado desta fala (usar em historicoConversa)
}
