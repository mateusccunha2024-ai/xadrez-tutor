import { marcarAula } from '../../progress/aulaHoje';
import { useMemo, useRef, useState } from 'preact/hooks';
import { Button, Card, CoachBubble, Icone } from '../../ui';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { BotaoFoco, Confete, PassosLicao } from './EscolaPassos';
import { lerTempoProva, notaProva, PROVA_N, salvarTempoProva, selecionarProva, temasErrados, TEMPOS_PROVA } from './escolaProva';
import { calculoDoNivel } from '../../content/escola';
import Calculo from './EscolaCalculo';
import { calculoComoExercicio } from './escolaVisual';
import { SpeakButton } from '../../platform/SpeakButton';
import { AREAS, NIVEIS, type Exercicio, type LicaoNivel, type NivelCurriculo } from '../../content/escola';
import { botDoNivel } from '../../bots/treino';
import { Chess } from 'chess.js';
import { kv } from './logic';
import { exerciciosDoTema, loadMetodo, nomeTema, PROVA_MIN, provaPassou, registrarProva, registrarResultado, saveMetodo, type MetodoEstado } from './escolaMetodoDados';
import { TrilhaNiveis } from './EscolaInicio';
import { faixaDoExame, faixaDoNivel, lerUsados, marcarUsado, textoDiploma } from '../../progress/caminho';
import { shareText } from '../../platform/share';
import { contarEvento } from '../../platform/metricas';
import Exercicios from './EscolaExercicios';
import { registrarAcao, registrarPerfeita } from '../../progress/jornadaServico';
import PartidaBot from './EscolaPartida';
import { useAtividadeEscola } from './useAtividadeEscola';
import { PRIO, useVoltar } from '../../platform/voltar';

type Visao = { t: 'niveis' } | { t: 'nivel'; n: number } | { t: 'licao'; n: number; id: string } | { t: 'prova'; n: number };

export default function Curriculo({ inicio }: { inicio?: { nivel?: number; licao?: string; prova?: boolean } }) {
  const [estado, setEstado] = useState<MetodoEstado>(() => loadMetodo(kv()));
  const [v, setV] = useState<Visao>(() => {
    const n = NIVEIS.find((x) => x.n === inicio?.nivel);
    const porLicao = inicio?.licao ? NIVEIS.find((x) => x.licoes.some((l) => l.id === inicio.licao)) : undefined;
    if (porLicao) return { t: 'licao', n: porLicao.n, id: inicio!.licao! };
    if (n && inicio?.prova) return { t: 'prova', n: n.n };
    return n ? { t: 'nivel', n: n.n } : { t: 'niveis' };
  });
  const atualiza = (fn: (e: MetodoEstado) => MetodoEstado) => setEstado((e) => { const n = fn(e); saveMetodo(kv(), n); return n; });
  const registrar = (ex: Exercicio, ok: boolean) => { registrarAcao('exercicio', ok); atualiza((e) => registrarResultado(e, ex, ok, Date.now())); };
  const nivAtual = v.t === 'niveis' ? undefined : NIVEIS.find((x) => x.n === v.n);
  const licAtual = v.t === 'licao' ? nivAtual?.licoes.find((l) => l.id === v.id) : undefined;
  useAtividadeEscola(nivAtual ? nivAtual.n : null, licAtual ? licAtual.titulo : nivAtual ? nivAtual.nome : '');

  useVoltar(v.t === 'licao' || v.t === 'prova' ? () => setV({ t: 'nivel', n: v.n }) : v.t === 'nivel' ? () => setV({ t: 'niveis' }) : null, PRIO.tela);

  if (v.t === 'licao') {
    const nivel = NIVEIS.find((x) => x.n === v.n)!;
    const licao = nivel.licoes.find((l) => l.id === v.id)!;
    return <Licao key={licao.id} nivel={nivel} licao={licao} estado={estado} registrar={registrar}
      salvar={(acertos) => { marcarAula('licao'); if (licao.exercicios.length > 0 && acertos >= licao.exercicios.length) registrarPerfeita(); registrarAcao(estado.licoes[licao.id] === undefined && acertos / Math.max(1, licao.exercicios.length) >= 0.6 ? 'licao' : 'revisao', true); atualiza((e) => ({ ...e, licoes: { ...e.licoes, [licao.id]: Math.max(e.licoes[licao.id] ?? 0, acertos) } })); }}
      onExit={() => setV({ t: 'nivel', n: nivel.n })} />;
  }
  if (v.t === 'prova') {
    const nivel = NIVEIS.find((x) => x.n === v.n)!;
    return <Prova key={nivel.n} nivel={nivel} registrar={registrar}
      salvar={(pct) => { contarEvento('exame'); registrarAcao('prova', pct >= PROVA_MIN * 100 - 1e-9); atualiza((e) => registrarProva(e, nivel.n, pct)); }}
      onExit={() => setV({ t: 'nivel', n: nivel.n })} />;
  }
  if (v.t === 'nivel') {
    const nivel = NIVEIS.find((x) => x.n === v.n)!;
    const bot = botDoNivel(nivel.n);
    const prova = estado.provas[String(nivel.n)];
    return (
      <div class="curr">
        <div class="escola-lesson__head">
          <button type="button" class="escola__back" onClick={() => setV({ t: 'niveis' })}>← Níveis</button>
          <div>
            <h2 class="escola-lesson__title">Nível {nivel.n} · {nivel.nome} <Icone de={nivel.peca} size={20} class="ico-inline" /></h2>
            <div class="module__sub">{faixa(nivel)} · bot do nível: <Icone de={bot.avatar} size={16} class="ico-inline" /> {bot.nome} ({bot.rating})</div>
          </div>
        </div>
        <p>{nivel.resumo}</p>
        <ul class="escola__grid">
          {nivel.licoes.map((l) => {
            const a = estado.licoes[l.id];
            const usados = lerUsados(kv());
            return (
              <li key={l.id}>
                <button type="button" class={`escola__card${a !== undefined ? ' escola__card--done' : ''}`} onClick={() => setV({ t: 'licao', n: nivel.n, id: l.id })}>
                  <span class="escola__card-top"><span class="escola__nivel">{AREAS.find((x) => x.id === l.area)?.nome}</span><span class="escola__lado">{l.exercicios.length} exercícios</span></span>
                  <span class="escola__card-title">{a !== undefined && <span class="escola__check" aria-hidden="true"><Icone de="check" size={16} class="ico-inline" /></span>}{l.titulo}</span>
                  <span class="escola__card-sum">{l.objetivo}</span>
                  <span class="curr__passos" aria-label={`Aprender ${a !== undefined ? 'feito' : 'a fazer'}, praticar ${a !== undefined ? 'feito' : 'a fazer'}, usar ${usados.includes(l.id) ? 'feito' : 'a fazer'}`}>{a !== undefined ? '✓' : '○'} Aprender · {a !== undefined ? '✓' : '○'} Praticar · {usados.includes(l.id) ? '✓' : '○'} Usar</span>
                  {a !== undefined && <span class="muted">Melhor: {a}/{l.exercicios.length} de primeira</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {calculoDoNivel(nivel.n).length > 0 && (
          <Card title="Cálculo e visualização">
            <p class="muted">Veja os lances, as peças somem e você responde de cabeça.</p>
            {calculoDoNivel(nivel.n).map((c) => <Calculo key={c.id} licao={c} onFeito={(ok) => registrar(calculoComoExercicio(c), ok)} />)}
          </Card>
        )}
        <Card title={nivel.n < NIVEIS.length ? `Exame da faixa ${faixaDoExame(nivel.n).nome}` : 'Exame final da faixa Preta'} tone={provaPassou(estado, nivel.n) ? 'accent' : undefined}>
          <p>{Math.min(PROVA_N, selecionarProva(nivel).length)} posições com relógio ({lerTempoProva(kv())} s cada). Acerte {Math.round(PROVA_MIN * 100)}% de primeira para ganhar a faixa {faixaDoExame(nivel.n).nome}. Pode refazer quantas vezes quiser: errar não tira nada.</p>
          {prova !== undefined && <p class="muted">Melhor resultado: {Math.round(prova)}%{provaPassou(estado, nivel.n) ? <> · aprovado <Icone de="check" size={16} class="ico-inline" /></> : ''}</p>}
          <div class="actions"><Button onClick={() => setV({ t: 'prova', n: nivel.n })}>Fazer o exame</Button>{provaPassou(estado, nivel.n) && <Diploma n={nivel.n} />}</div>
        </Card>
      </div>
    );
  }
  return (
    <div class="curr">
      <p class="muted">Oito níveis, do primeiro lance ao nível de grande mestre. Cada lição tem explicação, exercícios graduados e uma partida contra o bot do nível. Passe de nível acertando a prova.</p>
      <TrilhaNiveis estado={estado} onPick={(n) => setV({ t: 'nivel', n })} detalhe />
    </div>
  );
}

const faixa = (n: NivelCurriculo): string => (n.ate === null ? `rating ${n.de}+` : `rating ${n.de}–${n.ate}`);

type Passo = 'aprender' | 'exercicios' | 'partida';
const PASSOS: { id: Passo; nome: string }[] = [{ id: 'aprender', nome: '1 · Aprender' }, { id: 'exercicios', nome: '2 · Praticar' }, { id: 'partida', nome: '3 · Usar' }];

function Licao({ nivel, licao, registrar, salvar, onExit }: { nivel: NivelCurriculo; licao: LicaoNivel; estado: MetodoEstado; registrar: (ex: Exercicio, ok: boolean) => void; salvar: (acertos: number) => void; onExit: () => void }) {
  const [passo, setPasso] = useState<Passo>('aprender');
  const [resultado, setResultado] = useState<{ acertos: number; total: number } | null>(null);
  return (
    <div class="curr">
      <div class="escola-lesson__head">
        <button type="button" class="escola__back" onClick={onExit}>← Nível {nivel.n}</button>
        <div>
          <h2 class="escola-lesson__title">{licao.titulo}</h2>
          <div class="module__sub">Nível {nivel.n} · {nivel.nome} · {AREAS.find((x) => x.id === licao.area)?.nome}</div>
        </div>
        <BotaoFoco />
      </div>
      <PassosLicao passos={PASSOS} atual={passo} onPick={(id) => setPasso(id as Passo)} />
      {passo === 'aprender' && <Aprender licao={licao} onNext={() => setPasso('exercicios')} />}
      {passo === 'exercicios' && (resultado ? (
        <Card title="Exercícios concluídos" tone="accent">
          <Confete ativo={resultado.acertos > 0} />
          <p>Você acertou {resultado.acertos} de {resultado.total} de primeira. Os que errou voltam na sua revisão em 1, 3, 7 e 21 dias (aba Método).</p>
          <div class="actions">
            <Button onClick={() => setPasso('partida')}>Usar: jogue a partida do tema</Button>
            <Button variant="secondary" onClick={() => setResultado(null)}>Refazer</Button>
            <Button variant="ghost" onClick={onExit}>Voltar ao nível</Button>
          </div>
        </Card>
      ) : (
        <Exercicios lista={licao.exercicios} onResultado={registrar} onFim={(r) => { salvar(r.acertos); setResultado(r); }} rotuloFim="Ver resultado" />
      ))}
      {passo === 'partida' && <PartidaBot key="p" nivel={nivel.n} fen={licao.partida.fen} lado={licao.partida.lado} foco={licao.partida.foco} onExit={onExit} onUsado={() => { if (marcarUsado(kv(), licao.id)) contarEvento('usar'); }} />}
    </div>
  );
}

function Aprender({ licao, onNext }: { licao: LicaoNivel; onNext: () => void }) {
  const d = licao.demo;
  const g = new Chess(d.fen);
  let seta: { from: string; to: string }[] | undefined;
  try { const m = g.move(d.solucao[0]); seta = [{ from: m.from, to: m.to }]; } catch { /* sem seta */ }
  const nota = `${licao.demoNota} A solução é ${d.solucao[0]}.`;
  const fala = `${licao.objetivo} ${licao.explicacao.join(' ')}`;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <TabuleiroEscola fen={d.fen} orientation={new Chess(d.fen).turn() === 'w' ? 'white' : 'black'} arrows={seta} label={`Posição de demonstração: ${licao.titulo}`} />
        <p class="muted">{nota}</p>
      </div>
      <div class="escola-lesson__side">
        <Card title="Objetivo"><p>{licao.objetivo}</p></Card>
        <div class="escola__coach">
          <CoachBubble text={<>{licao.explicacao.map((p) => <p key={p}>{p}</p>)}</>} mood="neutro" />
          <SpeakButton text={fala} />
        </div>
        <p class="muted">Tema: {nomeTema(d.tema)} · {licao.exercicios.length} exercícios, do mais fácil ao mais difícil.</p>
        <Button onClick={onNext}>Ir para os exercícios</Button>
      </div>
    </div>
  );
}

function Prova({ nivel, registrar, salvar, onExit }: { nivel: NivelCurriculo; registrar: (ex: Exercicio, ok: boolean) => void; salvar: (pct: number) => void; onExit: () => void }) {
  const [res, setRes] = useState<{ acertos: number; total: number; tempo?: number } | null>(null);
  const [seg, setSeg] = useState(() => lerTempoProva(kv()));
  const [rodada, setRodada] = useState(0);
  const [comecou, setComecou] = useState(false);
  const lista = useMemo(() => selecionarProva(nivel, PROVA_N, rodada), [nivel, rodada]);
  const respostas = useRef<{ tema: string; ok: boolean }[]>([]);
  const [treino, setTreino] = useState<string | null>(null);
  const anotar = (ex: Exercicio, ok: boolean) => { respostas.current.push({ tema: ex.tema, ok }); registrar(ex, ok); };
  const exs = useMemo(() => (treino ? exerciciosDoTema(treino, nivel.n, 5, Date.now() % 997) : []), [treino, nivel.n]);
  if (treino) {
    return (
      <div class="curr">
        <div class="escola-lesson__head"><button type="button" class="escola__back" onClick={() => setTreino(null)}>← Resultado da prova</button><h2 class="escola-lesson__title">Treino: {nomeTema(treino)}</h2></div>
        <Exercicios lista={exs} onResultado={registrar} onFim={() => setTreino(null)} onSair={() => setTreino(null)} rotuloFim="Voltar ao resultado" />
      </div>
    );
  }
  if (res) {
    const nota = notaProva(Array.from({ length: res.total }, (_, i) => (i < res.acertos ? 'certo' : 'errado')), res.total);
    const ok = nota.aprovado;
    const prox = NIVEIS.find((x) => x.n === nivel.n + 1);
    return (
      <Card title={ok ? 'Aprovado!' : 'Quase lá'} tone={ok ? 'accent' : undefined}>
        <Confete ativo={ok} />
        <p>Você acertou {res.acertos} de {res.total} de primeira ({Math.round(nota.pct)}%){res.tempo ? `, com ${res.tempo} por tempo esgotado` : ''}. {ok ? (prox ? `Faixa ${faixaDoNivel(prox.n).nome} conquistada! Nível ${prox.n} (${prox.nome}) liberado.` : 'Faixa Preta concluída!') : `Precisa de ${Math.round(PROVA_MIN * 100)}%. Revise as lições e tente de novo.`}</p>
        {!ok && temasErrados(respostas.current).length > 0 && (
          <div class="stack" style={{ gap: 'var(--s-2)' }}>
            <p><b>Onde você errou:</b> treine estes temas antes de tentar de novo.</p>
            <div class="chips">
              {temasErrados(respostas.current).map((t) => <button key={t} type="button" class="chip" onClick={() => setTreino(t)}>Treinar {nomeTema(t).toLowerCase()}</button>)}
            </div>
          </div>
        )}
        <div class="actions">
          {!ok && <Button onClick={() => { respostas.current = []; setRes(null); setComecou(false); setRodada((r) => r + 1); }}>Tentar de novo</Button>}
          {ok && <Diploma n={nivel.n} />}
          <Button variant={ok ? 'primary' : 'ghost'} onClick={onExit}>Voltar ao nível</Button>
        </div>
      </Card>
    );
  }
  if (!comecou) {
    return (
      <div class="curr">
        <div class="escola-lesson__head"><button type="button" class="escola__back" onClick={onExit}>← Nível {nivel.n}</button><h2 class="escola-lesson__title">Prova do nível {nivel.n} · {nivel.nome}</h2></div>
        <Card title="Antes de começar">
          <p>{lista.length} posições, uma por vez, com relógio. Acertando {Math.round(PROVA_MIN * 100)}% de primeira, você passa. Sem dicas e sem refazer lances errados que contem.</p>
          <div class="chips" role="group" aria-label="Tempo por posição">
            {TEMPOS_PROVA.map((t) => <button key={t} type="button" class="chip" aria-pressed={seg === t} onClick={() => { setSeg(t); salvarTempoProva(kv(), t); }}>{t === 60 ? '1 min' : `${t} s`} por posição</button>)}
          </div>
          <div class="actions"><Button onClick={() => setComecou(true)}>Começar a prova</Button></div>
        </Card>
      </div>
    );
  }
  return (
    <div class="curr">
      <div class="escola-lesson__head"><button type="button" class="escola__back" onClick={onExit}>← Nível {nivel.n}</button><h2 class="escola-lesson__title">Prova do nível {nivel.n} · {nivel.nome}</h2></div>
      <Exercicios key={rodada} lista={lista} tempoSeg={seg} onResultado={anotar} onFim={(r) => { salvar((r.acertos / r.total) * 100); setRes(r); }} rotuloFim="Ver resultado" />
    </div>
  );
}

/** Diploma da faixa: compartilha só a faixa, a data e os temas do nível. */
function Diploma({ n }: { n: number }) {
  const [msg, setMsg] = useState('');
  const nv = NIVEIS.find((x) => x.n === n);
  const temas = [...new Set((nv?.licoes ?? []).map((l) => l.titulo))];
  return (
    <>
      <Button variant="secondary" onClick={async () => { contarEvento('diploma'); const r = await shareText(textoDiploma(n, temas, new Date())); setMsg(r === 'copied' ? 'Diploma copiado. Cole onde quiser.' : ''); }}>Compartilhar diploma</Button>
      {msg && <span role="status" class="muted">{msg}</span>}
    </>
  );
}
