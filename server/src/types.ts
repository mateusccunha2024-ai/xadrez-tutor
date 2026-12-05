export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  KV: KV;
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

export interface CoachRequest {
  contexto: Contexto;
  fen: string;
  lancesRecentes: string[];
  fatos: Fato[];
  pergunta?: string;
  perfil?: { nivel?: string; temasFracos?: string[] };
  historicoConversa?: { papel: 'aluno' | 'professor'; texto: string }[];
}

export interface CoachResponse {
  fala: string;
  pergunta?: string;
  setas: { de: string; para: string }[];
  lancesCitados: string[];
  fallback?: boolean;
}
