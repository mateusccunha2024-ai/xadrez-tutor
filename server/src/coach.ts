import type { CoachRequest, CoachResponse, Deps, Env } from './types';
import { SYSTEM_PROMPT } from './prompt';
import { FALLBACK, sanitizeModelOutput } from './validate';
import { intVar } from './util';

export { SYSTEM_PROMPT };

function buildDados(req: CoachRequest) {
  return {
    fen: req.fen,
    lancesRecentes: req.lancesRecentes,
    fatos: req.fatos,
    itemId: req.itemId ?? null,
    perfil: req.perfil ?? null,
    historico: (req.historicoConversa ?? []).map((h) => h.texto),
    intencao: req.pergunta?.intencao ?? null,
    textoDoAluno: req.pergunta?.texto ?? null,
  };
}

/** Estimativa grosseira de tokens da chamada (entrada + saída máxima) para o teto global de gasto. */
export function estimateTokens(req: CoachRequest, env: Env): number {
  const input = (SYSTEM_PROMPT.length + JSON.stringify(buildDados(req)).length) / 3;
  return Math.ceil(input) + intVar(env.COACH_MAX_TOKENS, 600, 100, 1000);
}

export async function askCoach(req: CoachRequest, model: string, env: Env, deps: Deps): Promise<CoachResponse | 'upstream_error'> {
  const dados = buildDados(req);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25_000);
  try {
    const res = await deps.fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: intVar(env.COACH_MAX_TOKENS, 600, 100, 1000),
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: `<dados>${JSON.stringify(dados).replace(/</g, '\\u003c')}</dados>` }],
      }),
      signal: ctl.signal,
    });
    if (!res.ok) return 'upstream_error';
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (data.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
    return sanitizeModelOutput(text, req) ?? { ...FALLBACK };
  } catch {
    return 'upstream_error';
  } finally {
    clearTimeout(timer);
  }
}
