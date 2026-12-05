// Cliente fino do professor com IA (servidor em /server). Qualquer falha devolve null:
// o app então usa o professor offline. Nunca lança exceção. Nunca guarda segredos.

export type CoachContexto = 'partida-terminada' | 'treino' | 'licao' | 'jogo-contra-bot';

export interface CoachFato {
  tipo: string;
  texto: string;
  lance?: string; // UCI
  pv?: string[]; // UCI
}

export interface CoachPedido {
  contexto: CoachContexto;
  fen: string;
  lancesRecentes: string[];
  fatos: CoachFato[];
  pergunta?: string;
  perfil?: { nivel?: string; temasFracos?: string[] };
  historicoConversa?: { papel: 'aluno' | 'professor'; texto: string }[];
}

export interface CoachResposta {
  fala: string;
  pergunta?: string;
  setas: { de: string; para: string }[];
  lancesCitados: string[];
  fallback?: boolean;
  plan?: 'free' | 'premium';
  restantesHoje?: number;
}

export interface CompraPlay {
  purchaseToken: string;
  productId: string;
}

export interface CoachClientOptions {
  baseUrl: string; // ex.: https://xadrez-tutor-server.SEU.workers.dev
  installId: string; // identificador anônimo e estável do aparelho (16-64 chars [A-Za-z0-9_-])
  getCompra?: () => CompraPlay | null; // assinatura atual da Play Billing, se houver
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  now?: () => number;
}

const CONTEXTOS_OK: readonly string[] = ['partida-terminada', 'treino', 'licao', 'jogo-contra-bot'];

export function criarCoachClient(opts: CoachClientOptions) {
  const doFetch = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = opts.now ?? (() => Date.now());
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const base = opts.baseUrl.replace(/\/+$/, '');
  let token: { valor: string; expiraEm: number } | null = null;

  async function post(path: string, body: unknown, bearer?: string): Promise<{ status: number; json: any } | null> {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await doFetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, json };
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  }

  /** Obtém (ou renova) o token de sessão. null = sem servidor/sem rede. */
  async function sessao(): Promise<{ token: string; plan: 'free' | 'premium'; limiteDia: number; usadoHoje: number } | null> {
    const compra = opts.getCompra?.() ?? null;
    const r = await post('/v1/session', { installId: opts.installId, ...(compra ?? {}) });
    if (!r || r.status !== 200 || typeof r.json?.token !== 'string') return null;
    token = { valor: r.json.token, expiraEm: Number(r.json.expiraEm) || now() + 3600_000 };
    return { token: r.json.token, plan: r.json.plan, limiteDia: r.json.limiteDia, usadoHoje: r.json.usadoHoje };
  }

  async function garantirToken(): Promise<string | null> {
    if (token && token.expiraEm - now() > 60_000) return token.valor;
    return (await sessao())?.token ?? null;
  }

  /** Pergunta ao professor. null => usar o professor offline (erro, limite diário, sem rede, contexto proibido). */
  async function coach(pedido: CoachPedido): Promise<CoachResposta | null> {
    // Fair Play também no cliente: o servidor recusa de novo, mas nem enviamos.
    if (!CONTEXTOS_OK.includes(pedido.contexto as string)) return null;
    let bearer = await garantirToken();
    if (!bearer) return null;
    let r = await post('/v1/coach', pedido, bearer);
    if (r?.status === 401) {
      token = null;
      bearer = await garantirToken();
      if (!bearer) return null;
      r = await post('/v1/coach', pedido, bearer);
    }
    if (!r || r.status !== 200) return null;
    const j = r.json;
    if (!j || typeof j.fala !== 'string' || !Array.isArray(j.setas) || !Array.isArray(j.lancesCitados) || j.fallback === true) return null;
    return j as CoachResposta;
  }

  return { sessao, coach };
}

export type CoachClient = ReturnType<typeof criarCoachClient>;
