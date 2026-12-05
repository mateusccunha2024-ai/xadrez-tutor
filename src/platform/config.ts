// Configuração do app que depende do ambiente. Sem segredos aqui.

/** URL do servidor do professor com IA (Cloudflare Worker). Vazia = Premium desativado ("em breve"). */
export const SERVER_URL: string = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_COACH_URL || '').replace(/\/+$/, '');

/** ID da assinatura criada na Play Console (precisa estar em PRODUCT_IDS do servidor). */
export const PREMIUM_PRODUCT_ID = 'premium_mensal';

/** ID do plano base (base plan) dessa assinatura na Play Console. Obrigatório no Android. */
export const PREMIUM_BASE_PLAN_ID = 'mensal';

/** Nome fixo do professor (mascote). */
export const TEACHER_NAME = 'Clever Hans';
/** Servidor do jogo online (publicado pelo CI na Cloudflare). Se vazio, usa o mesmo do professor. */
export const ONLINE_URL: string = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ONLINE_URL || '').replace(/\/+$/, '') || SERVER_URL;
