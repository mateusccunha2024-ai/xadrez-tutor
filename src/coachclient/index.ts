// Cliente fino do professor com IA (servidor em /server). Qualquer falha devolve null:
// o app então usa o professor offline. Nunca lança exceção. Nunca guarda segredos.

export type CoachContexto = 'partida-terminada' | 'treino' | 'licao' | 'jogo-contra-bot';

export interface CoachFato {
  tipo: string;
  texto: string;
  lance?: string; // UCI
  pv?: string[]; // UCI
}

export type CoachIntencao = 'porque_erro' | 'qual_ameaca' | 'plano' | 'explique_lance' | 'dica';

/** Referência da partida analisada (obrigatória em `partida-terminada`). chesscom: também usuario e mes ("AAAA-MM"). */
export type GameRef =
  | { fonte: 'chesscom'; id: string; usuario: string; mes: string }
  | { fonte: 'lichess' | 'local'; id: string };

export interface CoachPedido {
  contexto: CoachContexto;
  fen: string;
  /** Só partida-terminada: nos demais contextos o servidor ignora e recalcula. */
  lancesRecentes?: string[];
  /** Só partida-terminada (com gameRef). Em treino/lição/bot não são enviados: o servidor calcula os fatos. */
  fatos?: CoachFato[];
  gameRef?: GameRef;
  /** treino/licao: id do puzzle/lição (obrigatório). */
  itemId?: string;
  /** Lance do aluno em UCI (legal na fen). */
  lanceAluno?: string;
  /** Pergunta = intenção fechada + texto curto opcional (até 120 caracteres). */
  pergunta?: { intencao: CoachIntencao; texto?: string };
  perfil?: { nivel?: string; temasFracos?: string[] };
  /** `falaId`s devolvidos antes pelo servidor (nunca texto livre). Veja `client.historico()`. */
  historicoConversa?: string[];
}

export interface CoachResposta {
  fala: string;
  pergunta?: string;
  setas: { de: string; para: string }[];
  lancesCitados: string[];
  fallback?: boolean;
  falaId?: string;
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
  /** Play Integrity: pede o token ao Google usando este nonce (= base64url(SHA-256(installId))). null = sem atestado. */
  getIntegrityToken?: (nonce: string) => Promise<string | null>;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  now?: () => number;
}

const CONTEXTOS_OK: readonly string[] = ['partida-terminada', 'treino', 'licao', 'jogo-contra-bot'];

/** Só partida-terminada leva fatos/lances do app. Treino, lição e bot: o servidor recalcula (id do item + lance do aluno). */
function montarCorpo(p: CoachPedido): Record<string, unknown> {
  const base: Record<string, unknown> = { contexto: p.contexto, fen: p.fen };
  if (p.pergunta) base.pergunta = p.pergunta;
  if (p.perfil) base.perfil = p.perfil;
  if (p.historicoConversa?.length) base.historicoConversa = p.historicoConversa;
  if (p.contexto === 'partida-terminada') {
    base.gameRef = p.gameRef;
    base.lancesRecentes = p.lancesRecentes ?? [];
    base.fatos = p.fatos ?? [];
  } else {
    if (p.itemId) base.itemId = p.itemId;
    if (p.lanceAluno) base.lanceAluno = p.lanceAluno;
  }
  return base;
}

export function criarCoachClient(opts: CoachClientOptions) {
  const doFetch = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = opts.now ?? (() => Date.now());
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const base = opts.baseUrl.replace(/\/+$/, '');
  let token: { valor: string; expiraEm: number } | null = null;
  let falaIds: string[] = [];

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
    let integrityToken: string | undefined;
    if (opts.getIntegrityToken) {
      try {
        const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(opts.installId));
        const nonce = btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        integrityToken = (await opts.getIntegrityToken(nonce)) ?? undefined;
      } catch {
        integrityToken = undefined;
      }
    }
    const r = await post('/v1/session', { installId: opts.installId, ...(compra ?? {}), ...(integrityToken ? { integrityToken } : {}) });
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
    // Partida terminada exige gameRef (o servidor confere); sem ele nem enviamos.
    if (pedido.contexto === 'partida-terminada' && !pedido.gameRef) return null;
    const corpo = montarCorpo(pedido);
    let bearer = await garantirToken();
    if (!bearer) return null;
    let r = await post('/v1/coach', corpo, bearer);
    if (r?.status === 401) {
      token = null;
      bearer = await garantirToken();
      if (!bearer) return null;
      r = await post('/v1/coach', corpo, bearer);
    }
    if (!r || r.status !== 200) return null;
    const j = r.json;
    if (!j || typeof j.fala !== 'string' || !Array.isArray(j.setas) || !Array.isArray(j.lancesCitados) || j.fallback === true) return null;
    if (typeof j.falaId === 'string') falaIds = [...falaIds, j.falaId].slice(-4);
    return j as CoachResposta;
  }

  /** Ids das últimas falas do professor, para `historicoConversa` na próxima pergunta. */
  const historico = () => [...falaIds];
  const limparHistorico = () => {
    falaIds = [];
  };

  return { sessao, coach, historico, limparHistorico };
}

export type CoachClient = ReturnType<typeof criarCoachClient>;
