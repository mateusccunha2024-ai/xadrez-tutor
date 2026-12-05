import { useState } from 'preact/hooks';
import { Board, Button, Card, CoachBubble } from '../../ui';
import { SpeakButton } from '../../platform/SpeakButton';
import { AREAS, NIVEIS, type Exercicio, type LicaoNivel, type NivelCurriculo } from '../../content/escola';
import { botDoNivel } from '../../bots/treino';
import { Chess } from 'chess.js';
import { kv } from './logic';
import { aprovado, loadMetodo, nivelAtual, nomeTema, PROVA_MIN, provaDoNivel, registrarResultado, saveMetodo, type MetodoEstado } from './escolaMetodo';
import Exercicios from './EscolaExercicios';
import PartidaBot from './EscolaPartida';

type Visao = { t: 'niveis' } | { t: 'nivel'; n: number } | { t: 'licao'; n: number; id: string } | { t: 'prova'; n: number };

export default function Curriculo({ inicio }: { inicio?: { nivel?: number; licao?: string } }) {
  const [estado, setEstado] = useState<MetodoEstado>(() => loadMetodo(kv()));
  const [v, setV] = useState<Visao>(() => {
    const n = NIVEIS.find((x) => x.n === inicio?.nivel);
    const porLicao = inicio?.licao ? NIVEIS.find((x) => x.licoes.some((l) => l.id === inicio.licao)) : undefined;
    if (porLicao) return { t: 'licao', n: porLicao.n, id: inicio!.licao! };
    return n ? { t: 'nivel', n: n.n } : { t: 'niveis' };
  });
  const atualiza = (fn: (e: MetodoEstado) => MetodoEstado) => setEstado((e) => { const n = fn(e); saveMetodo(kv(), n); return n; });
  const registrar = (ex: Exercicio, ok: boolean) => atualiza((e) => registrarResultado(e, ex, ok, Date.now()));

  if (v.t === 'licao') {
    const nivel = NIVEIS.find((x) => x.n === v.n)!;
    const licao = nivel.licoes.find((l) => l.id === v.id)!;
    return <Licao key={licao.id} nivel={nivel} licao={licao} estado={estado} registrar={registrar}
      salvar={(acertos) => atualiza((e) => ({ ...e, licoes: { ...e.licoes, [licao.id]: Math.max(e.licoes[licao.id] ?? 0, acertos) } }))}
      onExit={() => setV({ t: 'nivel', n: nivel.n })} />;
  }
  if (v.t === 'prova') {
    const nivel = NIVEIS.find((x) => x.n === v.n)!;
    return <Prova key={nivel.n} nivel={nivel} registrar={registrar}
      salvar={(pct) => atualiza((e) => ({ ...e, provas: { ...e.provas, [String(nivel.n)]: Math.max(e.provas[String(nivel.n)] ?? 0, pct) } }))}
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
            <h2 class="escola-lesson__title">Nível {nivel.n} · {nivel.nome} {nivel.peca}</h2>
            <div class="module__sub">{faixa(nivel)} · bot do nível: {bot.avatar} {bot.nome} ({bot.rating})</div>
          </div>
        </div>
        <p>{nivel.resumo}</p>
        <ul class="escola__grid">
          {nivel.licoes.map((l) => {
            const a = estado.licoes[l.id];
            return (
              <li key={l.id}>
                <button type="button" class={`escola__card${a !== undefined ? ' escola__card--done' : ''}`} onClick={() => setV({ t: 'licao', n: nivel.n, id: l.id })}>
                  <span class="escola__card-top"><span class="escola__nivel">{AREAS.find((x) => x.id === l.area)?.nome}</span><span class="escola__lado">{l.exercicios.length} exercícios</span></span>
                  <span class="escola__card-title">{a !== undefined && <span class="escola__check" aria-hidden="true">✓</span>}{l.titulo}</span>
                  <span class="escola__card-sum">{l.objetivo}</span>
                  {a !== undefined && <span class="muted">Melhor: {a}/{l.exercicios.length} de primeira</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <Card title="Prova de passagem" tone={prova !== undefined && prova >= PROVA_MIN * 100 ? 'accent' : undefined}>
          <p>{provaDoNivel(nivel).length} exercícios difíceis das lições. Acerte {Math.round(PROVA_MIN * 100)}% de primeira para passar ao nível {nivel.n + 1 <= NIVEIS.length ? nivel.n + 1 : 'final'}.</p>
          {prova !== undefined && <p class="muted">Melhor resultado: {Math.round(prova)}%{prova >= PROVA_MIN * 100 ? ' · aprovado ✓' : ''}</p>}
          <Button onClick={() => setV({ t: 'prova', n: nivel.n })}>Fazer a prova</Button>
        </Card>
      </div>
    );
  }
  const recomendado = nivelAtual(estado);
  return (
    <div class="curr">
      <p class="muted">Oito níveis, do primeiro lance ao nível de grande mestre. Cada lição tem explicação, exercícios graduados e uma partida contra o bot do nível. Passe de nível acertando a prova.</p>
      <ul class="escola__grid curr__niveis">
        {NIVEIS.map((n) => {
          const feitas = n.licoes.filter((l) => estado.licoes[l.id] !== undefined).length;
          const prova = estado.provas[String(n.n)];
          return (
            <li key={n.id}>
              <button type="button" class={`escola__card${prova !== undefined && prova >= PROVA_MIN * 100 ? ' escola__card--done' : ''}`} onClick={() => setV({ t: 'nivel', n: n.n })} aria-label={`Nível ${n.n}, ${n.nome}, ${faixa(n)}`}>
                <span class="escola__card-top"><span class="escola__nivel">Nível {n.n}</span>{recomendado === n.n && <span class="escola__lado">Recomendado</span>}</span>
                <span class="escola__card-title"><span aria-hidden="true">{n.peca} </span>{n.nome}</span>
                <span class="escola__card-sum">{faixa(n)}</span>
                <span class="muted">{feitas}/{n.licoes.length} lições{prova !== undefined ? ` · prova ${Math.round(prova)}%` : ''}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const faixa = (n: NivelCurriculo): string => (n.ate === null ? `rating ${n.de}+` : `rating ${n.de}–${n.ate}`);

type Passo = 'aprender' | 'exercicios' | 'partida';
const PASSOS: { id: Passo; nome: string }[] = [{ id: 'aprender', nome: '1 · Aprender' }, { id: 'exercicios', nome: '2 · Exercícios' }, { id: 'partida', nome: '3 · Partida' }];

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
      </div>
      <div class="tabs escola-lesson__steps" role="tablist" aria-label="Passos da lição">
        {PASSOS.map((s) => <button key={s.id} type="button" role="tab" class="tabs__tab" aria-selected={passo === s.id} onClick={() => setPasso(s.id)}>{s.nome}</button>)}
      </div>
      {passo === 'aprender' && <Aprender licao={licao} onNext={() => setPasso('exercicios')} />}
      {passo === 'exercicios' && (resultado ? (
        <Card title="Exercícios concluídos" tone="accent">
          <p>Você acertou {resultado.acertos} de {resultado.total} de primeira. Os que errou foram para a sua revisão (aba Método).</p>
          <div class="actions">
            <Button onClick={() => setPasso('partida')}>Jogar a partida do nível</Button>
            <Button variant="secondary" onClick={() => setResultado(null)}>Refazer</Button>
            <Button variant="ghost" onClick={onExit}>Voltar ao nível</Button>
          </div>
        </Card>
      ) : (
        <Exercicios lista={licao.exercicios} onResultado={registrar} onFim={(r) => { salvar(r.acertos); setResultado(r); }} rotuloFim="Ver resultado" />
      ))}
      {passo === 'partida' && <PartidaBot key="p" nivel={nivel.n} fen={licao.partida.fen} lado={licao.partida.lado} foco={licao.partida.foco} onExit={onExit} />}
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
        <Board fen={d.fen} orientation={new Chess(d.fen).turn() === 'w' ? 'white' : 'black'} arrows={seta} label={`Posição de demonstração: ${licao.titulo}`} />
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
  const [res, setRes] = useState<{ acertos: number; total: number } | null>(null);
  const lista = provaDoNivel(nivel);
  if (res) {
    const ok = aprovado(res.acertos, res.total);
    return (
      <Card title={ok ? 'Aprovado! 🎉' : 'Quase lá'} tone={ok ? 'accent' : undefined}>
        <p>Você acertou {res.acertos} de {res.total} de primeira ({Math.round((res.acertos / res.total) * 100)}%). {ok ? `Nível ${nivel.n} concluído.` : `Precisa de ${Math.round(PROVA_MIN * 100)}%. Revise as lições e tente de novo.`}</p>
        <div class="actions">
          {!ok && <Button onClick={() => setRes(null)}>Tentar de novo</Button>}
          <Button variant={ok ? 'primary' : 'ghost'} onClick={onExit}>Voltar ao nível</Button>
        </div>
      </Card>
    );
  }
  return (
    <div class="curr">
      <div class="escola-lesson__head"><button type="button" class="escola__back" onClick={onExit}>← Nível {nivel.n}</button><h2 class="escola-lesson__title">Prova do nível {nivel.n} · {nivel.nome}</h2></div>
      <Exercicios lista={lista} onResultado={registrar} onFim={(r) => { salvar((r.acertos / r.total) * 100); setRes(r); }} rotuloFim="Ver resultado" />
    </div>
  );
}
