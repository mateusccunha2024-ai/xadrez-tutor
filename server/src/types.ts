export interface KV {
  get(key: string): Promise<string | null>;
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

export interface Env {
  KV: KV;
  COUNTERS: CounterNamespace; // Durable Object `Counter`: contadores atômicos
  RATE_LIMITER?: NativeLimiter;
  // Segredos (wrangler secret put)
  ANTHROPIC_API_KEY: string;
  JWT_SECRET: string;
  GOOGLE_SERVICE_ACCOUNT_JSON?: string;
  RTDN_SECRET?: string;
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
  REQUIRE_INTEGRITY?: string; // "true" => sessão grátis exige Play Integrity
}

export interface Deps {
  fetch: typeof fetch;
  now: () => number;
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
