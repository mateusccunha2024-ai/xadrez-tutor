import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lanceDoBot, perfilDoNivel } from '../../bots/forca';
import { STOCKFISH_RATING } from '../play/state';
import { Chess } from 'chess.js';
import { Button, Card, CoachBubble, ConquistaToast, Icone } from '../../ui';
import { registrarAcao, registrarPerfeita } from '../../progress/jornadaServico';
import { SELO_NOME, seloGanho, textoMarco, textoMeta } from '../../progress/maestria';
import { shareText } from '../../platform/share';
import { contarEvento } from '../../platform/metricas';
import { proximaSequencia, registrarData, somarEstrelasSemana } from '../../progress/ciclos';

/** Ciclo 11b: linhas perfeitas seguidas nesta sessão do app. */
let seqPerfeitas = 0;
import { BotaoFavorita, LevarIdeia } from './EscolaExtras';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { BotaoFoco, Confete, PassosLicao } from './EscolaPassos';
import { tocarSom } from './escolaFx';
import { ideiasDaAbertura } from '../../content/escola';
import { estadoDaLinha, lanceDoLivroLinha, temIdeias } from './escolaLinha';
import { SpeakButton } from '../../platform/SpeakButton';
import { getEngine } from '../../services';
import { LEVELS } from '../../chess/levels';
import { NIVEL_NOME, TRILHAS, type Licao } from '../../content/escola';
import { ehLanceDoAluno, lanceCerto, proximaDaTrilha, loadDesafios, loadEscola, maestriaTrilha, saveDesafio, numeroLance, passosDaLinha, saveEscolaStars, starsForErrors } from './escola';
import { kv, legalDests, UCI_RE } from './logic';

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${n} de 3 estrelas`}>{[1, 2, 3].map((i) => <span key={i} class={i <= n ? 'stars__on' : 'stars__off'} aria-hidden="true"><Icone de="star-fill" size={18} /></span>)}</span>
);

type Step = 'aprender' | 'praticar' | 'jogar';
const STEPS: { id: Step; nome: string }[] = [{ id: 'aprender', nome: '1 · Aprender' }, { id: 'praticar', nome: '2 · Praticar' }, { id: 'jogar', nome: '3 · Jogar' }];
const START = new Chess().fen();

export default function EscolaLesson({ licao, onExit, onAbrir }: { licao: Licao; onExit: () => void; onAbrir?: (l: Licao) => void }) {
  const passos = useMemo(() => passosDaLinha(licao), [licao]);
  const [step, setStep] = useState<Step>('aprender');
  const me = licao.lado === 'w' ? 'white' : 'black';
  const finalFen = passos[passos.length - 1].fen;
  return (
    <div class="escola-lesson">
      <div class="escola-lesson__head">
        <button type="button" class="escola__back" onClick={onExit}>← Lições</button>
        <BotaoFavorita id={licao.id} />
        <div>
          <h2 class="escola-lesson__title">{licao.titulo}</h2>
          <div class="module__sub">{NIVEL_NOME[licao.nivel]} · você joga de {licao.lado === 'w' ? 'brancas' : 'pretas'}</div>
        </div>
        <BotaoFoco />
      </div>
      <PassosLicao passos={STEPS} atual={step} onPick={(id) => setStep(id as Step)} />
      {/* troca de etapa: cortina de luz (cinema.css) */}
      <div key={step} class="cine-etapa">
        {step === 'aprender' && <Aprender licao={licao} passos={passos} me={me} onNext={() => setStep('praticar')} />}
        {step === 'praticar' && <Praticar key="p" licao={licao} me={me} onNext={() => setStep('jogar')} onExit={onExit} onAbrir={onAbrir} />}
        {step === 'jogar' && <Jogar key="j" licao={licao} me={me} startFen={finalFen} onExit={onExit} />}
      </div>
    </div>
  );
}

function Aprender({ licao, passos, me, onNext }: { licao: Licao; passos: ReturnType<typeof passosDaLinha>; me: 'white' | 'black'; onNext: () => void }) {
  const [i, setI] = useState(0);
  const p = i > 0 ? passos[i - 1] : null;
  const nota = i > 0 ? licao.notas[i - 1] : undefined;
  const nome = i > 0 ? `${numeroLance(i - 1)} ${p!.san}` : '';
  const texto = i === 0 ? `${licao.resumo} Use as setas para ver a linha lance a lance.` : nota ? `${nome}: ${nota}` : `${nome}. ${ehLanceDoAluno(licao.lado, i - 1) ? 'Seu lado.' : 'Resposta do adversário.'}`;
  const fim = i === passos.length;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <TabuleiroEscola fen={p ? p.fen : START} orientation={me} lastMove={p ? [p.from, p.to] : undefined} arrows={p ? [{ from: p.from, to: p.to, tone: 'blue' }] : undefined} check={p?.san.includes('+') || p?.san.includes('#')} label={`Tabuleiro: ${licao.titulo}`} />
        <div class="actions">
          <Button variant="ghost" onClick={() => setI(0)} disabled={i === 0} aria-label="Voltar ao início">⏮</Button>
          <Button variant="secondary" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>‹ Voltar</Button>
          <Button onClick={() => setI((n) => Math.min(passos.length, n + 1))} disabled={fim}>Avançar ›</Button>
        </div>
        <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={passos.length} aria-valuenow={i}><i style={{ width: `${(i / passos.length) * 100}%` }} /></div>
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach">
          <CoachBubble text={texto} mood={fim ? 'feliz' : 'neutro'} />
          <SpeakButton text={texto} />
        </div>
        {i === 0 && (
          <Card title="Ideias-chave">
            <ul class="escola__ideias">{licao.ideias.map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
        )}
        {i === 0 && temIdeias(licao) && <Planos id={licao.id} />}
        {fim && <Button onClick={onNext}>Praticar esta linha</Button>}
      </div>
    </div>
  );
}

function Praticar({ licao, me, onNext, onExit, onAbrir }: { licao: Licao; me: 'white' | 'black'; onNext: () => void; onExit: () => void; onAbrir?: (l: Licao) => void }) {
  const passos = useMemo(() => passosDaLinha(licao), [licao]);
  const game = useRef(new Chess());
  const st = useRef({ i: 0, erros: 0, over: false });
  const timers = useRef<number[]>([]);
  const [fen, setFen] = useState(START);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [seta, setSeta] = useState<{ from: string; to: string }[] | undefined>();
  const [nota, setNota] = useState('');
  const [erros, setErros] = useState(0);
  const [fim, setFim] = useState<number | null>(null);
  const [meta, setMeta] = useState('');
  const [selo, setSelo] = useState('');
  const [marco, setMarco] = useState('');
  const [seq, setSeq] = useState(0);
  const [desafio, setDesafio] = useState(false);
  const modo = useRef(false);
  const loadDesafiosAntes = useRef<string[]>(loadDesafios(kv()));
  modo.current = desafio;
  const [rodada, setRodada] = useState(0);
  const [humor, setHumor] = useState<'neutro' | 'feliz' | 'alerta'>('neutro');
  const [reacao, setReacao] = useState<'' | 'ok' | 'erro'>('');
  const reagir = (t: 'ok' | 'erro') => { setReacao(t); setHumor(t === 'ok' ? 'feliz' : 'alerta'); tocarSom(t === 'ok' ? 'acerto' : 'erro'); window.setTimeout(() => { setReacao(''); setHumor('neutro'); }, 900); };

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const apply = (idx: number) => {
    const p = passos[idx];
    game.current.move(p.san);
    st.current.i = idx + 1;
    setFen(game.current.fen()); setLast([p.from, p.to]);
  };
  function avancar() {
    const s = st.current;
    if (s.i >= passos.length) {
      s.over = true;
      const n = starsForErrors(s.erros);
      const antes = loadEscola(kv());
      const tinha = antes[licao.id] ?? 0;
      const depoisDesafio = modo.current && s.erros === 0 ? saveDesafio(kv(), licao.id) : loadDesafios(kv());
      const antesDesafio = loadDesafiosAntes.current;
      const depois = saveEscolaStars(kv(), licao.id, n);
      somarEstrelasSemana(kv(), new Date(), (depois[licao.id] ?? 0) - tinha);
      registrarData(kv(), licao.id, Date.now());
      // Feedback imediato: XP (lição nova vale mais que repetição), +5 na 1ª vez com 3 estrelas e a próxima meta da trilha.
      registrarAcao(tinha === 0 ? 'licao' : 'revisao', true);
      if (n === 3 && tinha < 3) registrarPerfeita();
      const mAntes = maestriaTrilha(antes, licao.trilha, undefined, antesDesafio);
      const mDepois = maestriaTrilha(depois, licao.trilha, undefined, depoisDesafio);
      const ganho = seloGanho(mAntes, mDepois);
      setSelo(ganho ? SELO_NOME[ganho] : '');
      if (ganho) contarEvento('selo');
      if (modo.current && s.erros === 0 && !antesDesafio.includes(licao.id)) contarEvento('desafio');
      setMarco(ganho ? textoMarco(SELO_NOME[ganho], TRILHAS.find((t) => t.id === licao.trilha)?.nome ?? '') : '');
      setMeta(textoMeta(mDepois));
      seqPerfeitas = proximaSequencia(seqPerfeitas, s.erros === 0);
      setSeq(seqPerfeitas);
      setFim(n);
      return;
    }
    if (!ehLanceDoAluno(licao.lado, s.i)) later(() => { apply(s.i); avancar(); }, 550);
  }
  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    game.current = new Chess(); st.current = { i: 0, erros: 0, over: false };
    loadDesafiosAntes.current = loadDesafios(kv());
    setFen(START); setLast(undefined); setSeta(undefined); setNota(''); setErros(0); setFim(null); setMeta(''); setSelo(''); setMarco('');
    avancar();
    return () => { timers.current.forEach(clearTimeout); };
  }, [rodada]);

  function onMove(from: string, to: string, promo?: string) {
    const s = st.current;
    if (s.over || !ehLanceDoAluno(licao.lado, s.i)) return;
    const esperado = passos[s.i];
    if (lanceCerto(game.current.fen(), esperado.san, from, to, promo)) {
      setSeta(undefined);
      const n = licao.notas[s.i];
      setNota(n ? `Isso! ${n}` : 'Isso mesmo!');
      reagir('ok');
      apply(s.i); avancar();
      return;
    }
    s.erros += 1; setErros(s.erros); reagir('erro');
    if (modo.current) {
      // Modo desafio: sem seta. Um erro recomeça a linha (sem perder nada do que já foi conquistado).
      s.over = true;
      setNota('No desafio não tem seta. A linha vai recomeçar: lembre do lance certo.');
      later(() => setRodada((r) => r + 1), 1400);
      return;
    }
    setSeta([{ from: esperado.from, to: esperado.to }]);
    setNota('Não foi esse. A seta mostra o lance certo: jogue-o para continuar.');
  }

  const proxima = fim !== null ? proximaDaTrilha(licao, loadEscola(kv())) : null;
  const minhaVez = fim === null && ehLanceDoAluno(licao.lado, st.current.i);
  const dests = useMemo(() => (minhaVez ? legalDests(game.current.fen()) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = fim !== null
    ? fim === 3 ? 'Linha perfeita, sem erros! Três estrelas.' : fim === 2 ? 'Muito bem! Com poucos erros. Tente de novo para três estrelas.' : 'Você completou a linha. Repita para fixar e ganhar mais estrelas.'
    : nota || (minhaVez ? 'Sua vez: qual é o próximo lance da linha?' : 'Adversário jogando…');
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>Erros: <strong>{erros}</strong></span>{fim !== null && <Stars n={fim} />}</div>
        <TabuleiroEscola fen={fen} orientation={me} lastMove={last} arrows={seta} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={onMove} />
      </div>
      <div class="escola-lesson__side">
        <div class={`escola__coach${reacao ? ` escola__coach--${reacao}` : ''}`}><CoachBubble text={texto} mood={fim !== null ? 'feliz' : humor !== 'neutro' ? humor : seta ? 'alerta' : 'neutro'} /><SpeakButton text={texto} /></div>
        <Confete ativo={fim !== null} />
        {fim !== null && meta && <p class="escola__meta" role="status"><Icone de="medal" size={16} class="ico-inline" /> {meta}</p>}
        {fim !== null && seq >= 2 && <p class="escola__meta" role="status">{seq} linhas perfeitas seguidas! Você está no ritmo.</p>}
        {fim !== null && <LevarIdeia licao={licao} />}
        {selo && <ConquistaToast rotulo="Selo de trilha conquistado" nome={`${selo} · ${TRILHAS.find((t) => t.id === licao.trilha)?.nome ?? ''}`} icone="medal" onFechar={() => setSelo('')} />}
        <div class="actions">
          {fim !== null && <Button onClick={onNext}>Jogar a partir daqui</Button>}
          {fim !== null && onAbrir && proxima && <Button variant="secondary" onClick={() => onAbrir(proxima)}>Próxima: {proxima.titulo}</Button>}
          {fim !== null && marco && <Button variant="secondary" onClick={() => void shareText(marco)}>Contar aos amigos</Button>}
          <Button variant="secondary" onClick={() => setRodada((n) => n + 1)}>{fim !== null ? 'Praticar de novo' : 'Recomeçar'}</Button>
          <Button variant="ghost" onClick={onExit}>Voltar à lista</Button>
        </div>
        <label class="escola__desafio"><input type="checkbox" checked={desafio} onChange={(e) => { setDesafio((e.target as HTMLInputElement).checked); setRodada((r) => r + 1); }} /> Modo desafio: sem seta de ajuda (vale para o selo Diamante){loadDesafios(kv()).includes(licao.id) ? ' · já vencido' : ''}</label>
        <p class="muted">Estrelas: 3 sem erro, 2 com até 2 erros, 1 com mais. Melhor resultado: <Stars n={loadEscola(kv())[licao.id] ?? 0} /></p>
      </div>
    </div>
  );
}

const NIVEIS_BOT = LEVELS.filter((l) => l.id <= 3);

function Jogar({ licao, me, startFen: fenFinal, onExit }: { licao: Licao; me: 'white' | 'black'; startFen: string; onExit: () => void }) {
  const lado = licao.lado;
  // Aberturas: partida desde o começo, com o bot seguindo a linha da lição enquanto o aluno também seguir.
  const [modoLinha, setModoLinha] = useState(temIdeias(licao));
  const startFen = modoLinha ? START : fenFinal;
  const game = useRef(new Chess(startFen));
  const run = useRef({ gen: 0, over: false, linha: temIdeias(licao) });
  const alive = useRef(true);
  const [nivel, setNivel] = useState(2);
  const [fen, setFen] = useState(startFen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [pensando, setPensando] = useState(false);
  const [msg, setMsg] = useState('');
  const [fim, setFim] = useState('');
  const [err, setErr] = useState('');
  const [sans, setSans] = useState<string[]>([]);
  const sansRef = useRef<string[]>([]);
  sansRef.current = sans;
  const lv = LEVELS.find((l) => l.id === nivel) ?? LEVELS[1];

  useEffect(() => () => { alive.current = false; }, []);

  function verificar(): boolean {
    const g = game.current;
    if (!g.isGameOver()) return false;
    run.current.over = true;
    const vencedorEhAluno = g.isCheckmate() && g.turn() !== lado;
    setFim(g.isCheckmate() ? (vencedorEhAluno ? 'Xeque-mate! Você venceu.' : 'Xeque-mate. O treinador venceu desta vez.') : g.isStalemate() ? 'Empate por afogamento.' : 'Empate.');
    return true;
  }

  async function vezDoBot(gen: number) {
    const g = game.current;
    if (run.current.over || g.turn() === lado || verificar()) return;
    setPensando(true); setErr('');
    try {
      const livro = run.current.linha ? lanceDoLivroLinha(licao.lance, g.history()) : null;
      let m;
      if (livro) {
        await new Promise((res) => window.setTimeout(res, 450));
        if (!alive.current || gen !== run.current.gen) return;
        m = g.move(livro);
      } else {
        const eng = await getEngine();
        const uci = await lanceDoBot(eng, g.fen(), perfilDoNivel(lv.id, STOCKFISH_RATING[lv.id] ?? 900));
        if (!alive.current || gen !== run.current.gen) return;
        if (!uci || !UCI_RE.test(uci)) { setErr('O motor não achou um lance. Reinicie.'); return; }
        m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      }
      setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]); setMsg('');
      verificar();
    } catch {
      if (alive.current && gen === run.current.gen) setErr('O motor não respondeu. Toque em Reiniciar.');
    } finally {
      if (alive.current && gen === run.current.gen) setPensando(false);
    }
  }
  useEffect(() => { void vezDoBot(run.current.gen); }, []);

  function onMove(from: string, to: string, promo?: string) {
    const g = game.current;
    if (run.current.over || pensando || g.turn() !== lado) return;
    let m;
    try { m = g.move({ from, to, promotion: promo }); } catch { setFen(g.fen()); return; }
    setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]);
    if (!verificar()) void vezDoBot(run.current.gen);
  }
  function trocarModo() { const novo = !modoLinha; setModoLinha(novo); reiniciar(novo ? START : fenFinal, novo); }
  function reiniciar(ini: string = startFen, linha: boolean = modoLinha) {
    run.current = { gen: run.current.gen + 1, over: false, linha };
    game.current = new Chess(ini);
    setFen(ini); setLast(undefined); setSans([]); setFim(''); setErr(''); setPensando(false); setMsg('');
    void vezDoBot(run.current.gen);
  }
  function desistir() {
    run.current.over = true; run.current.gen += 1; setPensando(false);
    setFim('Você desistiu. Tudo bem: reinicie e tente aplicar as ideias da linha.');
  }

  const minhaVez = !fim && !pensando && game.current.turn() === lado;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const est = modoLinha ? estadoDaLinha(licao.lance, sans) : null;
  const dicaLinha = est === 'livro' ? 'O bot segue a linha da lição: jogue os lances que aprendeu.' : est === 'fora' ? 'Saiu da linha da lição: agora o bot joga com o motor.' : est === 'fim-da-linha' ? 'Linha completa! Daqui para frente é jogo livre.' : '';
  const texto = fim || msg || (pensando ? '' : modoLinha ? dicaLinha : `Partida livre a partir da linha. Aplique as ideias: ${licao.ideias[0]}`);
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        {temIdeias(licao) && (
          <div class="chips" role="group" aria-label="Como começar a partida">
            <button type="button" class="chip" aria-pressed={modoLinha} onClick={() => !modoLinha && trocarModo()}>Desde o início (bot segue a linha)</button>
            <button type="button" class="chip" aria-pressed={!modoLinha} onClick={() => modoLinha && trocarModo()}>Depois da linha</button>
          </div>
        )}
        <div class="chips" role="group" aria-label="Nível do treinador">
          {NIVEIS_BOT.map((l) => (
            <button key={l.id} type="button" class="chip" aria-pressed={nivel === l.id} onClick={() => setNivel(l.id)}>{l.nome}</button>
          ))}
        </div>
        <TabuleiroEscola dicas={false} fen={fen} orientation={me} lastMove={last} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={onMove} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} thinking={pensando} mood={fim.startsWith('Xeque-mate! Você') ? 'feliz' : 'neutro'} />{texto && <SpeakButton text={texto} />}</div>
        {err && <p class="muted" role="alert">{err}</p>}
        {sans.length > 0 && <p class="muted escola__sans">Lances: {sans.join(' ')}</p>}
        <div class="actions">
          <Button variant="secondary" onClick={() => reiniciar()}>Reiniciar</Button>
          <Button variant="ghost" onClick={desistir} disabled={!!fim}>Desistir</Button>
          <Button variant="ghost" onClick={onExit}>Voltar à lista</Button>
        </div>
      </div>
    </div>
  );
}

function Planos({ id }: { id: string }) {
  const d = ideiasDaAbertura(id);
  if (!d) return null;
  return (
    <>
      <Card title="3 planos típicos"><ol class="escola__ideias">{d.planos.map((t) => <li key={t}>{t}</li>)}</ol></Card>
      <Card title="2 armadilhas comuns"><ul class="escola__ideias">{d.armadilhas.map((t) => <li key={t}>{t}</li>)}</ul></Card>
    </>
  );
}
