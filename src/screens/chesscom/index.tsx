import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, EmptyState, Skeleton, TopBar } from '../../ui';
import { GUIDES, getRecentFinishedGames, isValidUsername, type FinishedGame } from '../../chesscom';
import { hasInAppBrowser, openBrowser, type BrowserHandle } from '../../platform/inappbrowser';
import {
  PANEL_CSS, buildPanelScript, currentStep, decideInject, exitGuide, hashAction, nextStep, parsePanelAction,
  prevStep, startGuide, statusText, type GuideState,
} from './guide';
import { OUTCOME_LABEL, dateLabel, gameId, outcomeFor, rhythmLabel, sendToReview } from './review-handoff';
import './chesscom.css';

const USER_KEY = 'xt.chesscom.user';
const HOME_URL = 'https://www.chess.com/home';

function readUser(): string {
  try { return localStorage.getItem(USER_KEY) ?? ''; } catch { return ''; }
}

export default function Screen() {
  const [user, setUser] = useState(readUser);
  const [games, setGames] = useState<FinishedGame[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [guide, setGuide] = useState<GuideState | null>(null);
  const [pageStatus, setPageStatus] = useState<string | null>(null);
  const [webNote, setWebNote] = useState(false);
  const guideRef = useRef<GuideState | null>(null);
  const browser = useRef<BrowserHandle | null>(null);
  const lastUrl = useRef('');
  const finished = useRef<Set<string>>(new Set());
  const lastUser = useRef('');

  const setGuideState = (g: GuideState | null) => { guideRef.current = g; setGuide(g); };

  useEffect(() => () => { browser.current?.close(); }, []);

  async function load(e?: Event) {
    e?.preventDefault();
    const u = user.trim();
    if (!isValidUsername(u)) { setError('Usuário inválido. Use de 3 a 25 letras, números, _ ou -.'); return; }
    try { localStorage.setItem(USER_KEY, u); } catch { /* sem armazenamento */ }
    setError(''); setLoading(true); setGames(null);
    try {
      const list = await getRecentFinishedGames(u, 10);
      finished.current = new Set(list.map(gameId));
      lastUser.current = u;
      setGames(list);
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(code === 'not_found' ? 'Usuário não encontrado no chess.com.'
        : code === 'rate_limited' ? 'Muitas consultas. Tente de novo em instantes.'
        : 'Não foi possível buscar as partidas. Verifique a conexão.');
    } finally {
      setLoading(false);
    }
  }

  function analyze(g: FinishedGame) {
    sendToReview(g, lastUser.current || user.trim());
    location.hash = '#/review';
  }

  // ---- navegador interno e guia ----

  function inject(url: string) {
    const d = decideInject(url, finished.current);
    setPageStatus(statusText(d));
    const cur = currentStep(guideRef.current);
    if (!d.inject || !cur || !browser.current) return; // página não permitida: nada é injetado
    const last = cur.n >= cur.total;
    const b = browser.current;
    void b.insertCSS(PANEL_CSS).then(() => b.executeScript(buildPanelScript(cur.step, cur.n, cur.total, last)));
  }

  function open(url: string) {
    browser.current?.close();
    browser.current = openBrowser(url, {
      onLoadStop: (u) => {
        const a = hashAction(u);
        if (a) { act(a); return; }
        lastUrl.current = u;
        inject(u);
      },
      onLoadStart: (u) => { const a = hashAction(u); if (a) act(a); },
      onMessage: (m) => { const a = parsePanelAction(m); if (a) act(a); },
      onExit: () => { browser.current = null; setPageStatus(null); },
    });
    if (!browser.current) setWebNote(true);
  }

  function goStep(g: GuideState | null) {
    setGuideState(g);
    const cur = currentStep(g);
    if (!cur) { browser.current?.close(); browser.current = null; setPageStatus(null); return; }
    if (cur.step.url && cur.step.url !== lastUrl.current) open(cur.step.url);
    else if (lastUrl.current) inject(lastUrl.current);
  }

  function act(a: 'next' | 'exit') {
    if (a === 'exit') goStep(exitGuide());
    else goStep(nextStep(guideRef.current));
  }

  function start(id: string) {
    const g = startGuide(id);
    if (!g) return;
    lastUrl.current = '';
    setGuideState(g);
    open(currentStep(g)?.step.url ?? HOME_URL);
  }

  const cur = currentStep(guide);
  const native = hasInAppBrowser();

  return (
    <>
      <TopBar title="Chess.com" />
      <div class="cc">
        <Card tone="accent" title="Fair Play e privacidade">
          <p class="cc__p">O professor só ajuda em partidas <b>já terminadas</b>. Durante uma partida em andamento ele fica desligado.</p>
          <p class="cc__p">O login é feito no site do chess.com. O app nunca lê, guarda nem injeta nada em páginas de login ou conta, e nunca vê sua senha ou cookies.</p>
        </Card>

        <Card title="Suas partidas">
          <form class="cc__form" onSubmit={load}>
            <label for="cc-user" class="cc__label">Seu usuário do chess.com</label>
            <input id="cc-user" class="cc__input" type="text" autoCapitalize="off" autoComplete="off" autoCorrect="off" spellcheck={false}
              value={user} onInput={(e) => setUser((e.currentTarget as HTMLInputElement).value)} placeholder="ex.: hikaru" />
            <Button type="submit" disabled={loading}>{loading ? 'Buscando…' : 'Buscar partidas terminadas'}</Button>
          </form>
          {error && <p class="cc__error" role="alert">{error}</p>}
          {loading && <div class="cc__skel"><Skeleton height="56px" label="Carregando partidas" /><Skeleton height="56px" /><Skeleton height="56px" /></div>}
          {games && games.length === 0 && <EmptyState title="Nenhuma partida terminada" text="Não encontramos partidas recentes para este usuário." />}
          {games && games.length > 0 && (
            <ul class="cc__list" aria-label="Partidas recentes">
              {games.map((g) => {
                const o = outcomeFor(g);
                const opp = g.userColor === 'white' ? g.black : g.userColor === 'black' ? g.white : g.black;
                return (
                  <li key={gameId(g)} class={`cc__game cc__game--${o}`}>
                    <div class="cc__info">
                      <strong>{OUTCOME_LABEL[o]}</strong> · {rhythmLabel(g.timeClass)}
                      <div class="cc__meta">vs {opp.username} ({opp.rating}) · {dateLabel(g.endTime)}</div>
                    </div>
                    <Button size="sm" onClick={() => analyze(g)}>Analisar com o professor</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Abrir chess.com no app">
          <p class="cc__p">Navegue no site com o professor mostrando o caminho, passo a passo.</p>
          <Button variant="secondary" full onClick={() => { setGuideState(null); lastUrl.current = ''; open(HOME_URL); }}>Abrir chess.com no app</Button>
          {(webNote || !native) && <p class="cc__note" role="note">No navegador comum o site abre em outra aba. O guia passo a passo só funciona no app Android.</p>}
          {pageStatus && <p class="cc__paused" role="status">{pageStatus}</p>}
          {cur && (
            <div class="cc__step" role="status">
              <div class="cc__stepn">Passo {cur.n} de {cur.total} · {cur.guide.title}</div>
              <p class="cc__p">{cur.step.text}</p>
              {cur.step.selectorMayChange && <p class="cc__note">O destaque pode falhar se o site mudar.</p>}
              <div class="cc__row">
                <Button size="sm" variant="ghost" onClick={() => goStep(prevStep(guideRef.current))} disabled={cur.n === 1}>Voltar</Button>
                <Button size="sm" variant="secondary" onClick={() => act('exit')}>Sair do guia</Button>
                <Button size="sm" onClick={() => act('next')}>{cur.n === cur.total ? 'Concluir' : 'Próximo'}</Button>
              </div>
            </div>
          )}
          {guide?.status === 'done' && <p class="cc__ok" role="status">Guia concluído.</p>}
          <h2 class="cc__h">Guias</h2>
          <ul class="cc__guides">
            {GUIDES.map((g) => (
              <li key={g.id}><Button variant="ghost" full onClick={() => start(g.id)}>{g.title}</Button></li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
