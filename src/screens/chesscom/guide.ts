/** Lógica pura do guia no navegador interno (testável sem DOM). */
import { getGuide, isAssistanceAllowed, type Guide, type GuideStep, type PageSignals } from '../../chesscom';

export type InjectDecision =
  | { inject: true }
  | { inject: false; reason: 'sensitive' | 'blocked' };

/** Trechos de caminho de login/conta: nunca injeta, mesmo que o livegate deixasse. */
const SENSITIVE = new Set([
  'login', 'register', 'signup', 'sign-up', 'password', 'forgot', 'reset', 'reset-password', 'email', 'security',
  'account', 'payment', 'payments', 'billing', 'membership', 'upgrade', 'oauth', 'auth', 'logout', 'delete',
  'verify', 'confirm', 'two-factor', '2fa', 'privacy', 'notifications', 'profile',
]);

export function isSensitiveUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const segs = decodeURIComponent(u.pathname).toLowerCase().split('/').filter(Boolean);
    if (segs.some((s) => SENSITIVE.has(s))) return true;
    return /[?&](token|password|email|code)=/i.test(u.search);
  } catch {
    return true;
  }
}

/**
 * Decide se o painel pode ser injetado nesta URL. O app não lê a página, então nunca
 * confirma "partida terminada": páginas de partida/análise ficam sem injeção.
 */
const GAME_PATH = /^\/(?:analysis\/)?game\/(?:live|daily)\/(\d+)\/?$/i;

/** Id da partida numa URL de partida/análise (ou null). */
export function gameIdFromUrl(url: string): string | null {
  try { return GAME_PATH.exec(new URL(url).pathname)?.[1] ?? null; } catch { return null; }
}

/**
 * Decide se o painel pode ser injetado nesta URL. O app não lê a página: páginas de
 * partida/análise só liberam se o id estiver entre as partidas TERMINADAS da API pública
 * (verifiedFinished); sem isso, ficam bloqueadas.
 */
export function decideInject(url: string, finishedIds: ReadonlySet<string> = new Set()): InjectDecision {
  if (isSensitiveUrl(url)) return { inject: false, reason: 'sensitive' };
  const id = gameIdFromUrl(url);
  const signals: PageSignals = id !== null && finishedIds.has(id) ? { verifiedFinished: true, inProgress: false } : {};
  if (!isAssistanceAllowed(url, signals)) return { inject: false, reason: 'blocked' };
  return { inject: true };
}

export const PAUSED_TEXT = 'Professor pausado — partida em andamento (regra de Fair Play)';
export const SENSITIVE_TEXT = 'Página de login/conta: o app não lê nem injeta nada aqui.';

export function statusText(d: InjectDecision): string | null {
  if (d.inject) return null;
  return d.reason === 'sensitive' ? SENSITIVE_TEXT : PAUSED_TEXT;
}

// ---- máquina de estados do guia ----

export interface GuideState {
  guideId: string;
  index: number;
  status: 'running' | 'done';
}

export function startGuide(id: string): GuideState | null {
  const g = getGuide(id);
  return g && g.steps.length > 0 ? { guideId: id, index: 0, status: 'running' } : null;
}

export function currentStep(s: GuideState | null): { guide: Guide; step: GuideStep; n: number; total: number } | null {
  if (!s || s.status !== 'running') return null;
  const guide = getGuide(s.guideId);
  const step = guide?.steps[s.index];
  if (!guide || !step) return null;
  return { guide, step, n: s.index + 1, total: guide.steps.length };
}

export function nextStep(s: GuideState | null): GuideState | null {
  if (!s || s.status !== 'running') return s;
  const g = getGuide(s.guideId);
  if (!g) return null;
  return s.index + 1 >= g.steps.length ? { ...s, status: 'done' } : { ...s, index: s.index + 1 };
}

export function prevStep(s: GuideState | null): GuideState | null {
  if (!s || s.status !== 'running') return s;
  return { ...s, index: Math.max(0, s.index - 1) };
}

export function exitGuide(): null {
  return null;
}

/** Mensagem vinda do painel injetado (JSON do plugin ou hash na URL). */
export function parsePanelAction(data: unknown): 'next' | 'exit' | null {
  if (data && typeof data === 'object') {
    const o = data as { xt?: unknown; action?: unknown };
    if (o.xt === 1 && (o.action === 'next' || o.action === 'exit')) return o.action;
  }
  return null;
}

export function hashAction(url: string): 'next' | 'exit' | null {
  const m = /#xt-(next|exit)$/.exec(url);
  return m ? (m[1] as 'next' | 'exit') : null;
}

// ---- script e CSS do painel ----

const SAFE_SELECTOR = /^[\w\s.#\[\]="'*^$~|:>,+()-]{1,200}$/;

export function isSafeSelector(sel: string | undefined): sel is string {
  return typeof sel === 'string' && SAFE_SELECTOR.test(sel) && !/[<>]\s*\/|;|\\/.test(sel);
}

export const PANEL_CSS = `
#xt-guide-panel{position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;background:#1e2128;color:#eceef2;border:2px solid #5fcf73;border-radius:12px;padding:10px 12px;font:14px/1.35 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.5)}
#xt-guide-panel .xt-n{font-weight:700;color:#5fcf73;margin-bottom:4px}
#xt-guide-panel .xt-b{display:flex;gap:8px;margin-top:8px}
#xt-guide-panel button{flex:1;min-height:44px;border-radius:8px;border:0;font:700 14px system-ui,sans-serif;background:#5fcf73;color:#0b1a0e}
#xt-guide-panel button.xt-x{background:#323744;color:#eceef2}
.xt-hl{outline:3px solid #5fcf73!important;outline-offset:2px!important;box-shadow:0 0 0 6px rgba(95,207,115,.35)!important}
`;

/** Script autocontido: monta o painel e o destaque. Não lê conteúdo da página e não envia nada para fora. */
export function buildPanelScript(step: GuideStep, n: number, total: number, isLast: boolean): string {
  const data = {
    text: step.text,
    n,
    total,
    sel: isSafeSelector(step.highlightSelector) ? step.highlightSelector : null,
    next: isLast ? 'Concluir' : 'Próximo',
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `(function(){try{var d=${json};
var old=document.getElementById('xt-guide-panel');if(old)old.remove();
Array.prototype.forEach.call(document.querySelectorAll('.xt-hl'),function(e){e.classList.remove('xt-hl')});
if(d.sel){try{var t=document.querySelector(d.sel);if(t){t.classList.add('xt-hl');t.scrollIntoView({block:'center'})}}catch(e){}}
var p=document.createElement('div');p.id='xt-guide-panel';p.setAttribute('role','dialog');
var a=document.createElement('div');a.className='xt-n';a.textContent='Passo '+d.n+' de '+d.total;
var b=document.createElement('div');b.textContent=d.text;
var r=document.createElement('div');r.className='xt-b';
function send(act){var m=JSON.stringify({xt:1,action:act});
if(window.cordova_iab&&window.cordova_iab.postMessage){window.cordova_iab.postMessage(m)}else{location.hash='#xt-'+act}}
var x=document.createElement('button');x.className='xt-x';x.textContent='Sair';x.onclick=function(){send('exit')};
var nx=document.createElement('button');nx.textContent=d.next;nx.onclick=function(){send('next')};
r.appendChild(x);r.appendChild(nx);p.appendChild(a);p.appendChild(b);p.appendChild(r);document.body.appendChild(p);
}catch(e){}})();`;
}
