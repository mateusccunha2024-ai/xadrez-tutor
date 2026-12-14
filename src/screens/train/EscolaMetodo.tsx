import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, Card, CoachBubble, Icone } from '../../ui';
import { SpeakButton } from '../../platform/SpeakButton';
import { CALCULO, PARTIDAS_MESTRE, type Exercicio, type LicaoCalculo, type PartidaMestre } from '../../content/escola';
import Calculo from './EscolaCalculo';
import { calculoComoExercicio } from './escolaVisual';
import { kv, legalDests } from './logic';
import { registrarAcao } from '../../progress/jornadaServico';
import {
  calculosVencidos,
  conferirLanceTexto, contarDominadas, dayIndex, dominada, revisoesDeHoje, escolherVisualizacao, exerciciosDoTema, loadMetodo, mediaPontos, nivelAtual, notaMestre, nomeTema, passosDeLances,
  planoDiario, pontosProximidade, radarAreas, radarPoligono, registrarResultado, revisoesVencidas, saveMetodo, VIS_SEGUNDOS, type MetodoEstado, type PlanoItem,
} from './escolaMetodoDados';
import Exercicios from './EscolaExercicios';
import { PRIO, useVoltar } from '../../platform/voltar';

type Sub = 'plano' | 'revisao' | 'visao' | 'mestre' | 'radar';
const SUBS: { id: Sub; nome: string }[] = [{ id: 'plano', nome: 'Plano do dia' }, { id: 'revisao', nome: 'Revisão' }, { id: 'visao', nome: 'Visualização' }, { id: 'mestre', nome: 'Jogue como o mestre' }, { id: 'radar', nome: 'Radar' }];

export default function Metodo({ inicial }: { inicial?: string }) {
  const [estado, setEstado] = useState<MetodoEstado>(() => loadMetodo(kv()));
  const [sub, setSub] = useState<Sub>(() => (SUBS.find((s) => s.id === inicial)?.id ?? 'plano') as Sub);
  const [mestreId, setMestreId] = useState<string | undefined>();
  const atualiza = (fn: (e: MetodoEstado) => MetodoEstado) => setEstado((e) => { const n = fn(e); saveMetodo(kv(), n); return n; });
  const registrar = (ex: Exercicio, ok: boolean) => { registrarAcao('exercicio', ok); atualiza((e) => registrarResultado(e, ex, ok, Date.now())); };
  const registrarRev = (ex: Exercicio, ok: boolean) => { registrarAcao('revisao', ok); atualiza((e) => registrarResultado(e, ex, ok, Date.now())); };
  const ir = (s: Sub, m?: string) => { setSub(s); if (m) setMestreId(m); };
  return (
    <div class="curr">
      <div class="chips" role="group" aria-label="Seções do método">
        {SUBS.map((s) => <button key={s.id} type="button" class="chip" aria-pressed={sub === s.id} onClick={() => setSub(s.id)}>{s.nome}</button>)}
      </div>
      {sub === 'plano' && <Plano estado={estado} registrar={registrar} ir={ir} />}
      {sub === 'revisao' && <Revisao estado={estado} registrar={registrarRev} />}
      {sub === 'visao' && <Visualizacao registrar={registrar} nivel={nivelAtual(estado)} />}
      {sub === 'mestre' && <Mestre estado={estado} inicial={mestreId} salvar={(id, pct) => atualiza((e) => ({ ...e, mestre: { ...e.mestre, [id]: Math.max(e.mestre[id] ?? 0, pct) } }))} />}
      {sub === 'radar' && <Radar estado={estado} />}
    </div>
  );
}

/* ---------- plano do dia ---------- */
function Plano({ estado, registrar, ir }: { estado: MetodoEstado; registrar: (ex: Exercicio, ok: boolean) => void; ir: (s: Sub, m?: string) => void }) {
  const [min, setMin] = useState<15 | 30 | 60>(15);
  const [feitos, setFeitos] = useState<Record<number, boolean>>({});
  const [treino, setTreino] = useState<PlanoItem | null>(null);
  const agora = useMemo(() => Date.now(), []);
  const plano = useMemo(() => planoDiario(min, estado, agora), [min, estado, agora]);
  useVoltar(treino && (() => setTreino(null)), PRIO.tela);
  if (treino?.tema) {
    const lista = exerciciosDoTema(treino.tema, nivelAtual(estado), 5, dayIndex(agora));
    return (
      <div class="curr">
        <h3 class="curr__h">{treino.titulo}</h3>
        <Exercicios lista={lista} onResultado={registrar} onFim={() => setTreino(null)} onSair={() => setTreino(null)} rotuloFim="Concluir treino" />
      </div>
    );
  }
  return (
    <div class="curr">
      <p class="muted">O plano usa os temas em que você mais erra, as posições da revisão e a próxima lição. É o mesmo plano durante o dia.</p>
      <div class="chips" role="group" aria-label="Tempo disponível">
        {([15, 30, 60] as const).map((m) => <button key={m} type="button" class="chip" aria-pressed={min === m} onClick={() => { setMin(m); setFeitos({}); }}>{m} min</button>)}
      </div>
      <ol class="curr__plano">
        {plano.map((p, k) => (
          <li key={k} class={feitos[k] ? 'curr__feito' : ''}>
            <div><strong>{p.minutos} min</strong> · {p.titulo}</div>
            <div class="actions">
              <Button size="sm" onClick={() => {
                setFeitos((f) => ({ ...f, [k]: true }));
                if (p.tipo === 'treino') setTreino(p);
                else if (p.tipo === 'revisao') ir('revisao');
                else if (p.tipo === 'visualizacao') ir('visao');
                else if (p.tipo === 'mestre') ir('mestre', p.ref);
                else if (p.tipo === 'licao') window.location.hash = `#/train?aba=escola&sub=curriculo&licao=${p.ref}`;
                else window.location.hash = `#/train?aba=escola&sub=curriculo&nivel=${p.ref}`;
              }}>{feitos[k] ? 'Repetir' : 'Começar'}</Button>
            </div>
          </li>
        ))}
      </ol>
      <p class="muted">Total: {plano.reduce((a, b) => a + b.minutos, 0)} minutos.</p>
    </div>
  );
}

/* ---------- revisão espaçada ---------- */
function Revisao({ estado, registrar }: { estado: MetodoEstado; registrar: (ex: Exercicio, ok: boolean) => void }) {
  const [rodando, setRodando] = useState(false);
  const lista = useMemo(() => revisoesVencidas(estado, Date.now(), 10), [rodando]);
  const total = estado.srs.length;
  const hoje = revisoesDeHoje(estado, Date.now());
  const dom = contarDominadas(estado);
  const calcs = useMemo(() => calculosVencidos(estado, Date.now()).map((id) => CALCULO.find((c) => c.id === id)).filter((c): c is LicaoCalculo => !!c), []);
  useVoltar(rodando && (() => setRodando(false)), PRIO.tela);
  if (rodando) return <Exercicios lista={lista} onResultado={registrar} onFim={() => setRodando(false)} onSair={() => setRodando(false)} rotuloFim="Concluir revisão" />;
  return (
    <Card title="Repetição espaçada">
      <p><strong>Revisão de hoje: {hoje} {hoje === 1 ? 'posição' : 'posições'}</strong></p>
      <p>{lista.length > 0 ? `${lista.length} posição(ões) para revisar agora.` : 'Nada para revisar agora. Volte amanhã ou jogue lições para acumular posições.'}</p>
      <p class="muted">Posições que você erra voltam em 1, 3, 7 e 21 dias. Acertou: o intervalo cresce. Errou: recomeça. Acertou 3 vezes seguidas: posição dominada. Na fila: {total} · dominadas: {dom}.</p>
      {total > 0 && (
        <ul class="revisao__lista">
          {estado.srs.slice(0, 12).map((i) => <li key={i.id}><span>{nomeTema(i.theme)}</span><span class={dominada(estado, i.id) ? 'revisao__selo' : 'muted'}>{dominada(estado, i.id) ? 'dominado' : `${Math.min(estado.seq[i.id] ?? 0, 3)}/3 acertos`}</span></li>)}
        </ul>
      )}
      <Button onClick={() => setRodando(true)} disabled={lista.length === 0}>Revisar agora</Button>
      {calcs.length > 0 && (
        <div class="stack" style={{ gap: 'var(--s-3)', marginTop: 'var(--s-4)' }}>
          <h3 class="curr__h">Cálculo para revisar</h3>
          {calcs.map((c) => <Calculo key={c.id} licao={c} onFeito={(ok) => registrar(calculoComoExercicio(c), ok)} />)}
        </div>
      )}
    </Card>
  );
}

/* ---------- visualização ---------- */
function Visualizacao({ registrar, nivel }: { registrar: (ex: Exercicio, ok: boolean) => void; nivel: number }) {
  const [seg, setSeg] = useState<number>(VIS_SEGUNDOS[0]);
  const [rodada, setRodada] = useState(0);
  const [fase, setFase] = useState<'ver' | 'responder' | 'fim'>('ver');
  const [resta, setResta] = useState<number>(seg);
  const [texto, setTexto] = useState('');
  const [ok, setOk] = useState<boolean | null>(null);
  const [iniciou, setIniciou] = useState(false);
  const ex = useMemo(() => escolherVisualizacao(nivel, rodada * 7919 + dayIndex(Date.now())), [rodada, nivel]);
  const cor = new Chess(ex.fen).turn() === 'w' ? 'white' : 'black';

  useEffect(() => {
    if (!iniciou || fase !== 'ver') return;
    setResta(seg);
    const id = window.setInterval(() => setResta((r) => { if (r <= 1) { window.clearInterval(id); setFase('responder'); return 0; } return r - 1; }), 1000);
    return () => window.clearInterval(id);
  }, [iniciou, fase, rodada, seg]);

  function enviar(e: Event) {
    e.preventDefault();
    const certo = conferirLanceTexto(ex.fen, texto, ex.solucao[0]);
    setOk(certo); setFase('fim'); registrar({ ...ex, id: `vis-${ex.id}`, tema: 'visualizacao', area: 'calculo' }, certo);
  }
  function proxima() { setRodada((r) => r + 1); setFase('ver'); setTexto(''); setOk(null); setIniciou(true); }

  if (!iniciou) {
    return (
      <Card title="Treino de visualização">
        <p>Você vê a posição por alguns segundos. Depois as peças somem e você diz o melhor lance de cabeça. Isso treina o cálculo sem mexer as peças.</p>
        <div class="chips" role="group" aria-label="Segundos para memorizar">
          {VIS_SEGUNDOS.map((s) => <button key={s} type="button" class="chip" aria-pressed={seg === s} onClick={() => setSeg(s)}>{s} s</button>)}
        </div>
        <Button onClick={() => setIniciou(true)}>Começar</Button>
      </Card>
    );
  }
  const vazio = '8/8/8/8/8/8/8/8 w - - 0 1';
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>{fase === 'ver' ? <>Memorize: <strong>{resta} s</strong></> : 'Peças escondidas'}</span></div>
        <Board fen={fase === 'responder' ? vazio : ex.fen} orientation={cor} label={fase === 'responder' ? 'Tabuleiro vazio: as peças foram escondidas' : 'Posição para memorizar'} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach">
          <CoachBubble text={fase === 'ver' ? `Quem joga: ${cor === 'white' ? 'brancas' : 'pretas'}. Grave onde estão as peças e procure o melhor lance.` : fase === 'responder' ? 'Agora, de cabeça: qual é o melhor lance?' : ok ? 'Isso! Você enxergou a posição.' : `Não foi dessa vez. O lance era ${ex.solucao[0]}.`} mood={ok ? 'feliz' : 'neutro'} />
        </div>
        {fase === 'responder' && (
          <form class="curr__form" onSubmit={enviar}>
            <label for="vis-lance">Seu lance (ex.: Cf3, Nf3 ou e2e4)</label>
            <input id="vis-lance" class="escola__search" type="text" autocomplete="off" autocapitalize="off" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} />
            <Button type="submit">Responder</Button>
          </form>
        )}
        {fase === 'ver' && <Button variant="secondary" onClick={() => setFase('responder')}>Já memorizei</Button>}
        {fase === 'fim' && <div class="actions"><Button onClick={proxima}>Próxima posição</Button></div>}
        <p class="muted">Tema: {nomeTema(ex.tema)}.</p>
      </div>
    </div>
  );
}

/* ---------- jogue como o mestre ---------- */
function Mestre({ estado, inicial, salvar }: { estado: MetodoEstado; inicial?: string; salvar: (id: string, pct: number) => void }) {
  const [sel, setSel] = useState<PartidaMestre | null>(() => PARTIDAS_MESTRE.find((p) => p.id === inicial) ?? null);
  if (!sel) {
    return (
      <div class="curr">
        <p class="muted">Adivinhe o lance do mestre em cada posição. Acertar em cheio vale 100; chegar perto (mesma peça, casa vizinha) também pontua.</p>
        <ul class="escola__grid">
          {PARTIDAS_MESTRE.map((p) => (
            <li key={p.id}>
              <button type="button" class="escola__card" onClick={() => setSel(p)}>
                <span class="escola__card-top"><span class="escola__nivel">{p.ano}</span><span class="escola__lado">{p.lado === 'w' ? <><Icone de="king" size={14} class="ico-inline" /> Brancas</> : <><Icone de="king" size={14} class="ico-inline ico-solid" /> Pretas</>}</span></span>
                <span class="escola__card-title">{p.titulo}</span>
                <span class="escola__card-sum">{p.brancas} × {p.pretas}</span>
                {estado.mestre[p.id] !== undefined && <span class="muted">Melhor: {estado.mestre[p.id]}%</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return <MestreJogo key={sel.id} partida={sel} salvar={salvar} onSair={() => setSel(null)} />;
}

function MestreJogo({ partida, salvar, onSair }: { partida: PartidaMestre; salvar: (id: string, pct: number) => void; onSair: () => void }) {
  const passos = useMemo(() => passosDeLances(partida.lances), [partida]);
  const [k, setK] = useState(() => primeiroDoAluno(partida, passos.length));
  const [fen, setFen] = useState(() => (k < passos.length ? passos[k].fenAntes : passos[passos.length - 1].fen));
  const [last, setLast] = useState<[string, string] | undefined>(() => (k > 0 ? [passos[k - 1].from, passos[k - 1].to] : undefined));
  const [pontos, setPontos] = useState<number[]>([]);
  const [msg, setMsg] = useState('');
  const [bloq, setBloq] = useState(false);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const fim = k >= passos.length;
  const cor = partida.lado === 'w' ? 'white' : 'black';
  const dests = useMemo(() => (!fim && !bloq ? legalDests(fen) : new Map<string, string[]>()), [fen, fim, bloq]);

  useEffect(() => { if (fim && pontos.length) salvar(partida.id, mediaPontos(pontos)); }, [fim]);

  function avancar(de: number) {
    // aplica o lance do mestre em `de`, depois o da resposta (se houver) e para no próximo lance do aluno
    const p = passos[de];
    setFen(p.fen); setLast([p.from, p.to]);
    let prox = de + 1;
    if (prox >= passos.length) { setK(prox); setBloq(false); return; }
    const r = passos[prox];
    timer.current = window.setTimeout(() => { setFen(r.fen); setLast([r.from, r.to]); setK(prox + 1); setBloq(false); }, 600);
  }
  function onMove(from: string, to: string, promo?: string) {
    if (fim || bloq) return;
    const esperado = passos[k];
    let jogada;
    try { jogada = new Chess(esperado.fenAntes).move({ from, to, promotion: promo }); } catch { setFen(esperado.fenAntes); return; }
    const pts = pontosProximidade(esperado, jogada);
    setPontos((p) => [...p, pts]);
    setMsg(pts === 100 ? `Exatamente o lance do mestre: ${esperado.san}! +100` : `Você jogou ${jogada.san}; o mestre jogou ${esperado.san}. +${pts}`);
    setBloq(true);
    avancar(k);
  }
  const media = mediaPontos(pontos);
  const texto = fim ? `${notaMestre(media)} Média: ${media}%.` : msg || `Você joga com ${partida.lado === 'w' ? 'as brancas' : 'as pretas'}. Qual lance o mestre fez?`;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>{partida.titulo}</span><span>Pontos: <strong>{pontos.reduce((a, b) => a + b, 0)}</strong></span></div>
        <Board fen={fen} orientation={cor} lastMove={last} movable={!fim && !bloq ? cor : undefined} dests={dests} onMove={onMove} label={`Partida de ${partida.brancas} contra ${partida.pretas}`} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} mood={fim ? 'feliz' : 'neutro'} /><SpeakButton text={texto} /></div>
        <p class="muted">{partida.resumo}</p>
        {fim && <p class="muted escola__sans">Partida: {partida.lances.join(' ')}</p>}
        <div class="actions"><Button variant="secondary" onClick={onSair}>Outras partidas</Button></div>
      </div>
    </div>
  );
}

/** Índice do primeiro lance do aluno (brancas = 0; pretas = 1, e o lance 0 já aparece jogado). */
function primeiroDoAluno(p: PartidaMestre, n: number): number { return Math.min(n, p.lado === 'w' ? 0 : 1); }

/* ---------- radar ---------- */
function Radar({ estado }: { estado: MetodoEstado }) {
  const pts = radarAreas(estado, Date.now());
  const cx = 110, cy = 110, r = 80;
  const poli = radarPoligono(pts.map((p) => p.valor), r, cx, cy);
  const aneis = [25, 50, 75, 100].map((v) => radarPoligono(pts.map(() => v), r, cx, cy));
  const rot = pts.map((p, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / pts.length; return { ...p, x: cx + (r + 18) * Math.cos(a), y: cy + (r + 18) * Math.sin(a) }; });
  const fraca = [...pts].filter((p) => p.amostras > 0).sort((a, b) => a.valor - b.valor)[0];
  return (
    <Card title="Radar de habilidades">
      <svg viewBox="0 0 220 220" class="curr__radar" role="img" aria-label={`Radar: ${pts.map((p) => `${p.nome} ${p.valor}%`).join(', ')}`}>
        {aneis.map((a, i) => <polygon key={i} points={a} class="curr__radar-anel" />)}
        <polygon points={poli} class="curr__radar-area" />
        {rot.map((p) => <text key={p.area} x={p.x} y={p.y} text-anchor="middle" dominant-baseline="middle" class="curr__radar-rot">{p.nome}</text>)}
      </svg>
      <ul class="escola__ideias">{pts.map((p) => <li key={p.area}>{p.nome}: <strong>{p.valor}%</strong> {p.amostras ? `(${p.amostras} exercícios)` : '(sem dados ainda)'}</li>)}</ul>
      <p class="muted">{fraca ? `Ponto fraco: ${fraca.nome}. O plano do dia dá mais tempo a ele.` : 'Resolva exercícios do currículo para o radar começar a mostrar seus pontos fortes e fracos.'}</p>
    </Card>
  );
}
