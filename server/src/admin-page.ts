// Painel de administrador web (/admin): HTML + JS simples, sem framework. Login pelo GitHub; o servidor confere tudo.
import { ITENS_ADMIN } from './admin-itens';

const HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Xadrez Tutor · Administrador</title>
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#14161a;color:#e8e8e8}
header{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;background:#1d2026;border-bottom:1px solid #2c3038}
h1{font-size:17px;margin:0}h2{font-size:15px;margin:16px 0 8px}main{max-width:1100px;margin:0 auto;padding:16px;display:grid;gap:16px;grid-template-columns:1fr 1fr}
@media(max-width:800px){main{grid-template-columns:1fr}}
section{background:#1d2026;border:1px solid #2c3038;border-radius:10px;padding:14px}
button,select,input{font:inherit;border-radius:8px;border:1px solid #3a3f49;background:#262a31;color:#e8e8e8;padding:8px 12px;min-height:40px}
button{cursor:pointer;background:#2f6feb;border-color:#2f6feb}button.sec{background:#262a31;border-color:#3a3f49}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #79a6ff;outline-offset:2px}
.linha{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}input{flex:1;min-width:160px}
ul{list-style:none;margin:0;padding:0}li{margin:4px 0}.u{width:100%;text-align:left;background:#262a31;border-color:#3a3f49;display:block}
.u.on{border-color:#2f6feb}.u small{display:block;color:#a9afba}#aviso{min-height:1.4em;color:#ffd479}.centro{max-width:420px;margin:15vh auto;text-align:center}
.lista{max-height:65vh;overflow:auto}pre{white-space:pre-wrap;background:#14161a;padding:8px;border-radius:8px}
</style></head><body>
<div id="entrar" class="centro" hidden><h1>Painel de administrador</h1><p>Só o dono entra.</p>
<p><a href="/online/gh/entrar"><button>Entrar com GitHub</button></a></p><p id="erroLogin" role="alert"></p></div>
<div id="app" hidden>
<header><h1>Administrador · <span id="total">0</span> contas</h1><span><span id="quem"></span> <button class="sec" id="sair">Sair</button></span></header>
<p id="aviso" role="status" style="padding:0 16px"></p>
<main>
<section><div class="linha"><input id="q" placeholder="Buscar usuário" aria-label="Buscar usuário"><button id="buscar">Buscar</button></div>
<ul id="lista" class="lista"></ul></section>
<section><div id="det"><p>Escolha um usuário.</p></div>
<h2>Denúncias</h2><div class="linha"><button class="sec" id="verDen">Abertas</button><button class="sec" id="verTodas">Todas</button></div><ul id="den"></ul></section>
</main></div>
<script src="/admin/app.js"></script></body></html>`;

const JS = `(() => {
const ITENS = ${JSON.stringify(ITENS_ADMIN)};
const nomeItem = (x) => (x.startsWith('t:') ? 'Título: ' : 'Conquista: ') + ((ITENS.find((i) => i.id === x) || {}).nome || x);
const $ = (id) => document.getElementById(id);
const ERROS = { recusado: 'Essa conta do GitHub não tem acesso.', expirou: 'O login expirou. Tente de novo.', github: 'O GitHub não respondeu. Tente de novo.', nao_configurado: 'Login GitHub ainda não configurado no servidor (segredos GH_OAUTH_ID, GH_OAUTH_SECRET e ADMIN_GITHUB).' };
const h = new URLSearchParams(location.hash.slice(1));
if (h.get('sessao')) { sessionStorage.setItem('adm', h.get('sessao')); sessionStorage.setItem('admLogin', h.get('login') || ''); }
if (location.hash) history.replaceState(null, '', location.pathname);
let token = sessionStorage.getItem('adm') || '';
let sel = null, lista = [];
const sair = (msg) => { sessionStorage.removeItem('adm'); token = ''; $('app').hidden = true; $('entrar').hidden = false; $('erroLogin').textContent = msg || ''; };
async function api(metodo, path, body) {
  const r = await fetch(path, { method: metodo, headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404 && (path.endsWith('/usuarios') || path.includes('/usuarios?'))) { sair('Sessão expirada. Entre de novo.'); throw new Error('Sessão expirada.'); }
  if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
  return j;
}
const aviso = (t) => { $('aviso').textContent = t; };
async function acao(f) { aviso(''); try { const m = await f(); if (m) aviso(m); await carregar(); } catch (e) { aviso(e.message); } }
function quando(t) { if (!t) return 'nunca'; const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'online agora' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' d'; }
const el = (tag, props = {}, ...filhos) => { const e = document.createElement(tag); Object.assign(e, props); for (const f of filhos) e.append(f); return e; };
const botao = (txt, f, sec) => el('button', { textContent: txt, className: sec ? 'sec' : '', onclick: f });
async function carregar() {
  const r = await api('GET', '/online/admin/usuarios?q=' + encodeURIComponent($('q').value.trim()));
  lista = r.usuarios; $('total').textContent = r.total;
  sel = sel ? lista.find((u) => u.id === sel.id) || null : null;
  $('lista').replaceChildren(...lista.map((u) => el('li', {}, el('button', { className: 'u' + (sel && sel.id === u.id ? ' on' : ''), onclick: () => { sel = u; desenhar(); } },
    el('b', { textContent: u.apelido + (u.admin ? ' · ADM' : '') + (u.suspensao ? ' · suspenso' : '') }),
    el('small', { textContent: quando(u.visto) + (u.jogoId ? ' · em partida' : '') + (u.atividade ? ' · Escola: ' + u.atividade.licao : '') }),
    el('small', { textContent: 'Rating ' + u.rating + ' · ' + u.partidas + ' partidas · ' + u.denuncias + ' denúncias' + (u.temSenha ? '' : ' · sem senha') })))));
  desenhar();
}
function desenhar() {
  document.querySelectorAll('.u').forEach((b, i) => b.classList.toggle('on', !!sel && lista[i] && lista[i].id === sel.id));
  if (!sel) { $('det').replaceChildren(el('p', { textContent: 'Escolha um usuário.' })); return; }
  const u = sel;
  const item = el('select', { 'ariaLabel': 'Título ou conquista' }, ...ITENS.map((i) => el('option', { value: i.id, textContent: nomeItem(i.id) })));
  const senha = el('input', { type: 'password', placeholder: 'Nova senha (6+)', autocomplete: 'new-password' });
  $('det').replaceChildren(
    el('h2', { textContent: 'Usuário · ' + u.apelido }),
    el('p', { textContent: 'Conta criada em ' + new Date(u.criadoEm).toLocaleDateString('pt-BR') + ' · progresso: ' + (u.progEm ? new Date(u.progEm).toLocaleString('pt-BR') : 'nunca') }),
    el('h2', { textContent: 'Dar título ou conquista' }),
    el('div', { className: 'linha' }, item, botao('Dar', () => acao(async () => { await api('POST', '/online/admin/dar', { apelido: u.apelido, item: item.value, dar: true }); return nomeItem(item.value) + ' dado a ' + u.apelido + '.'; }))),
    el('ul', {}, ...u.dados.map((x) => el('li', { className: 'linha' }, nomeItem(x), botao('Tirar', () => acao(async () => { await api('POST', '/online/admin/dar', { apelido: u.apelido, item: x, dar: false }); return 'Tirado.'; }), true)))),
    el('h2', { textContent: 'Moderar' }),
    el('div', { className: 'linha' }, ...['1d', '7d', 'permanente'].map((d) => botao('Suspender ' + d, () => acao(async () => { if (!confirm('Suspender ' + u.apelido + ' (' + d + ')?')) return ''; await api('POST', '/online/admin/suspender', { apelido: u.apelido, duracao: d }); return u.apelido + ' suspenso (' + d + ').'; }), true)),
      ...(u.suspensao ? [botao('Tirar suspensão', () => acao(async () => { await api('POST', '/online/admin/suspensao/remover', { apelido: u.apelido }); return 'Suspensão removida.'; }), true)] : [])),
    el('div', { className: 'linha' }, botao('Ver e-mail', () => acao(async () => 'E-mail: ' + ((await api('POST', '/online/admin/email', { apelido: u.apelido })).email || 'não informado')), true)),
    el('div', { className: 'linha' }, senha, botao('Redefinir senha', () => acao(async () => { if (senha.value.length < 6) return 'A senha precisa de 6+ caracteres.'; await api('POST', '/online/admin/senha', { apelido: u.apelido, senha: senha.value }); senha.value = ''; return 'Senha redefinida. Passe a nova senha para a pessoa.'; }))),
    el('div', { className: 'linha' }, botao(u.admin === 'extra' ? 'Tirar administrador' : 'Tornar administrador (ADM extra)', () => acao(async () => {
      const tirar = u.admin === 'extra';
      if (!tirar && !confirm('Fazer ' + u.apelido + ' administrador? Só pode haver 1 ADM extra: o anterior perde o acesso.')) return '';
      await api('POST', '/online/admin/promover', { apelido: u.apelido, tirar }); return tirar ? 'ADM retirado.' : u.apelido + ' agora é administrador.';
    }), true)));
}
async function denuncias(todas) {
  aviso('');
  try {
    const r = await api('GET', '/online/admin/denuncias' + (todas ? '?estado=todas' : ''));
    $('den').replaceChildren(...(r.denuncias.length ? r.denuncias.map((d) => el('li', {}, el('div', { className: 'linha' },
      el('span', { textContent: new Date(d.em).toLocaleString('pt-BR') + ' · ' + (d.motivo || '') + ' · ' + d.de + ' → ' + (d.contra || '?') + (d.texto ? ' · “' + d.texto.slice(0, 80) + '”' : '') + ' · ' + d.totalMensagens + ' msgs' + (d.resolvida ? ' · resolvida' : '') }),
      botao('Ver', async () => { try { const x = await api('GET', '/online/admin/denuncias/' + d.id); aviso(''); $('den').prepend(el('li', {}, el('pre', { textContent: JSON.stringify(x, null, 2) }))); } catch (e) { aviso(e.message); } }, true),
      ...(d.resolvida ? [] : [botao('Resolver', async () => { try { await api('POST', '/online/admin/denuncias/' + d.id + '/resolver', {}); await denuncias(todas); aviso('Resolvida.'); } catch (e) { aviso(e.message); } }, true)])))) : [el('li', { textContent: 'Nenhuma denúncia.' })]));
  } catch (e) { aviso(e.message); }
}
$('buscar').onclick = () => acao(async () => '');
$('q').onkeydown = (e) => { if (e.key === 'Enter') acao(async () => ''); };
$('sair').onclick = () => sair('');
$('verDen').onclick = () => denuncias(false);
$('verTodas').onclick = () => denuncias(true);
if (h.get('erro')) $('erroLogin').textContent = ERROS[h.get('erro')] || 'Não deu para entrar.';
if (!token) { $('entrar').hidden = false; return; }
$('app').hidden = false; $('quem').textContent = sessionStorage.getItem('admLogin') || '';
carregar().catch((e) => aviso(e.message));
})();`;

const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
const H = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': CSP, 'x-frame-options': 'DENY' };

/** GET /admin e /admin/app.js. Devolve null se não for daqui. */
export function paginaAdmin(request: Request): Response | null {
  if (request.method !== 'GET') return null;
  const p = new URL(request.url).pathname;
  if (p === '/admin' || p === '/admin/') return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', ...H } });
  if (p === '/admin/app.js') return new Response(JS, { headers: { 'content-type': 'text/javascript; charset=utf-8', ...H } });
  return null;
}
