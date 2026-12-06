// Aba "Duelos" do social: duelo de puzzles assíncrono (L10) e Lance da turma (L16). Só entre amigos aceitos; sem texto livre.
import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, EmptyState } from '../../ui';
import { getEngine, getPuzzles } from '../../services';
import { destsOf, playRun, sideToMove, startRun, type RunState } from '../../platform/logic';
import type { Puzzle } from '../../content/puzzles';
import type { AmigoInfo } from '../../social/protocol';
import {
  contagemOrdenada, duelos, duelosSuaVez, escolherPuzzlesDuelo, formatarTempo, puzzlesDoDuelo, segundosRestantes, textoDuelo, turma, uciParaSan,
  type DueloVisao, type TurmaVisao,
} from '../../social/duelo';
import { msgErro } from './index';

interface Props { amigos: AmigoInfo[]; onErro(t: string): void; onAviso(t: string): void; onBadge?(n: number): void }

export default function Duelos({ amigos, onErro, onAviso, onBadge }: Props) {
  const [lista, setLista] = useState<DueloVisao[] | null>(null);
  const [turmas, setTurmas] = useState<TurmaVisao[]>([]);
  const [jogando, setJogando] = useState<DueloVisao | null>(null);
  const [turmaAberta, setTurmaAberta] = useState<{ id: string; dono: boolean } | null>(null);
  const [novo, setNovo] = useState(false);
  const [novaTurma, setNovaTurma] = useState(false);
  const [pool, setPool] = useState<Puzzle[] | null>(null);
  const vivo = useRef(true);

  async function recarregar() {
    try {
      const [d, t] = await Promise.all([duelos.listar(), turma.listar()]);
      if (!vivo.current) return;
      setLista(d.duelos); setTurmas(t.turmas); onBadge?.(duelosSuaVez(d.duelos));
    } catch (x) { if (vivo.current) onErro(msgErro(x)); }
  }
  useEffect(() => {
    vivo.current = true;
    void recarregar();
    getPuzzles().then((p) => vivo.current && setPool(p)).catch(() => setPool([]));
    const t = setInterval(() => { if (!jogando && !turmaAberta) void recarregar(); }, 15000);
    return () => { vivo.current = false; clearInterval(t); };
  }, [!!jogando, !!turmaAberta]);

  if (jogando) {
    const ps = pool ? puzzlesDoDuelo(pool, jogando.puzzles) : null;
    if (!ps) return <Card title="Duelo"><p class="so__note">{pool ? 'Este aparelho não tem todos os puzzles deste duelo. Atualize o app.' : 'Carregando puzzles…'}</p><Button variant="secondary" onClick={() => setJogando(null)}>Voltar</Button></Card>;
    return <JogarDuelo duelo={jogando} puzzles={ps} onFim={() => { setJogando(null); void recarregar(); }} onErro={onErro} />;
  }
  if (turmaAberta) return <TurmaSessao id={turmaAberta.id} onFim={() => { setTurmaAberta(null); void recarregar(); }} onErro={onErro} />;

  async function criar(amigo: AmigoInfo) {
    if (!pool) return;
    try {
      const ps = escolherPuzzlesDuelo(pool);
      if (ps.length < 5) { onErro('Ainda não há puzzles suficientes neste aparelho.'); return; }
      await duelos.criar(amigo.id, ps.map((p) => p.id));
      setNovo(false); onAviso(`Duelo enviado para ${amigo.apelido}!`); await recarregar();
    } catch (x) { onErro(msgErro(x)); }
  }

  return (
    <div class="so__sec">
      <Card title="Duelo de puzzles">
        <div class="so__form">
          <p class="so__note">Vocês resolvem os mesmos 5 puzzles, cada um quando puder. Vence quem acertar mais (e, no empate, for mais rápido). Dura 7 dias.</p>
          {novo ? (
            <>
              {amigos.length === 0 && <p class="so__note">Adicione um amigo primeiro.</p>}
              {amigos.map((a) => <Button key={a.id} variant="secondary" full disabled={!pool} onClick={() => void criar(a)}>Desafiar {a.apelido}</Button>)}
              <Button variant="ghost" onClick={() => setNovo(false)}>Cancelar</Button>
            </>
          ) : <Button full onClick={() => setNovo(true)} disabled={!amigos.length}>Novo duelo</Button>}
        </div>
      </Card>
      {lista === null ? <p class="so__note" aria-busy="true">Carregando…</p>
        : lista.length === 0 ? <EmptyState title="Nenhum duelo ainda" text="Desafie um amigo: os dois resolvem a mesma série de puzzles." />
        : (
          <ul class="so__list" aria-label="Duelos">
            {lista.map((d) => (
              <li key={d.id} class="so__item">
                <div class="so__who"><b>{d.outro.apelido}</b><span class="so__sub">{textoDuelo(d)}</span></div>
                {d.suaVez && <Button size="sm" onClick={() => setJogando(d)}>Jogar</Button>}
                {d.estado !== 'aguardando' && <Button size="sm" variant="ghost" onClick={() => void duelos.apagar(d.id).then(recarregar).catch((x) => onErro(msgErro(x)))}>Limpar</Button>}
              </li>
            ))}
          </ul>
        )}

      <Card title="Lance da turma">
        <div class="so__form">
          <p class="so__note">Você joga contra o computador e seus amigos votam no seu próximo lance. O mais votado é jogado. Se ninguém votar, você escolhe.</p>
          {turmas.map((t) => (
            <div key={t.id} class="so__item">
              <div class="so__who"><b>{t.souDono ? 'Sua partida' : `Partida de ${t.dono.apelido}`}</b><span class="so__sub">{t.rodada && !t.rodada.fechada ? 'votação aberta' : 'em andamento'}</span></div>
              <Button size="sm" onClick={() => setTurmaAberta({ id: t.id, dono: t.souDono })}>Abrir</Button>
            </div>
          ))}
          {novaTurma ? <NovaTurma amigos={amigos} onCriada={(id) => { setNovaTurma(false); setTurmaAberta({ id, dono: true }); }} onCancel={() => setNovaTurma(false)} onErro={onErro} />
            : <Button full variant="secondary" disabled={!amigos.length} onClick={() => setNovaTurma(true)}>Começar uma partida da turma</Button>}
        </div>
      </Card>
    </div>
  );
}

function NovaTurma({ amigos, onCriada, onCancel, onErro }: { amigos: AmigoInfo[]; onCriada(id: string): void; onCancel(): void; onErro(t: string): void }) {
  const [sel, setSel] = useState<string[]>([]);
  const alternar = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 10 ? [...s, id] : s));
  return (
    <div class="so__form">
      {amigos.map((a) => (
        <label key={a.id} class="so__check"><input type="checkbox" checked={sel.includes(a.id)} onChange={() => alternar(a.id)} /> {a.apelido}</label>
      ))}
      <div class="so__row">
        <Button disabled={!sel.length} onClick={() => void turma.criar(sel).then((t) => onCriada(t.id)).catch((x) => onErro(msgErro(x)))}>Convidar e começar</Button>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  );
}

function JogarDuelo({ duelo, puzzles, onFim, onErro }: { duelo: DueloVisao; puzzles: Puzzle[]; onFim(): void; onErro(t: string): void }) {
  const [i, setI] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [run, setRun] = useState<RunState>(() => startRun(puzzles[0]));
  const [fb, setFb] = useState<'' | 'ok' | 'erro'>('');
  const [final, setFinal] = useState<DueloVisao | null>(null);
  const lock = useRef(false);
  const inicio = useRef(Date.now());
  const puzzle = puzzles[i];
  const dests = useMemo(() => (fb || run.done || final ? new Map<string, string[]>() : destsOf(run.fen)), [run.fen, fb, run.done, final]);

  async function terminar(total: number) {
    try { setFinal(await duelos.resultado(duelo.id, total, Date.now() - inicio.current)); } catch (x) { onErro(msgErro(x)); onFim(); }
  }
  function proximo(ok: boolean) {
    const total = acertos + (ok ? 1 : 0);
    setAcertos(total);
    if (i + 1 >= puzzles.length) { void terminar(total); return; }
    setI(i + 1); setRun(startRun(puzzles[i + 1])); setFb(''); lock.current = false;
  }
  function onMove(from: string, to: string, promo?: string) {
    if (lock.current) return;
    const step = playRun(puzzle, run, from + to + (promo ?? ''));
    lock.current = true;
    if (!step.correct) { setFb('erro'); return; }
    if (step.state.done) { setRun(step.state); setFb('ok'); return; }
    setRun({ ...run, fen: step.midFen!, last: [from, to] });
    setTimeout(() => { setRun(step.state); lock.current = false; }, 450);
  }

  if (final) {
    return (
      <Card title="Duelo">
        <div class="so__form">
          <p>Você acertou {final.meu?.acertos ?? acertos} de {puzzles.length} em {formatarTempo(final.meu?.ms ?? 0)}.</p>
          <p class="so__note">{textoDuelo(final)}</p>
          <Button full onClick={onFim}>Voltar</Button>
        </div>
      </Card>
    );
  }
  const orient = sideToMove(puzzle.fen);
  return (
    <div class="so__sec">
      <p class="so__note">Duelo com {duelo.outro.apelido} · puzzle {i + 1} de {puzzles.length} · {orient === 'white' ? 'brancas' : 'pretas'} jogam</p>
      <Board key={`${puzzle.id}-${fb}`} fen={run.fen} orientation={orient} lastMove={run.last} movable={fb ? undefined : 'both'} dests={dests} onMove={onMove} label={`Puzzle ${i + 1} do duelo`} />
      {fb === '' && <Button variant="ghost" full onClick={() => { lock.current = true; setFb('erro'); }}>Não sei, pular</Button>}
      {fb !== '' && <Button size="lg" full onClick={() => proximo(fb === 'ok')}>{fb === 'ok' ? 'Acertou! ' : 'Errou. '}{i + 1 >= puzzles.length ? 'Ver resultado' : 'Próximo'}</Button>}
    </div>
  );
}

/** Sessão do Lance da turma: o dono joga contra o computador, os convidados votam. */
function TurmaSessao({ id, onFim, onErro }: { id: string; onFim(): void; onErro(t: string): void }) {
  const [t, setT] = useState<TurmaVisao | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const [game] = useState(() => new Chess());
  const [fen, setFen] = useState(game.fen());
  const [escolha, setEscolha] = useState(false); // ninguém votou: o dono escolhe
  const [ocupado, setOcupado] = useState(false);
  const vivo = useRef(true);

  async function ver() {
    try { const v = await turma.ver(id); if (vivo.current) setT(v); } catch (x) { if (vivo.current) { onErro(msgErro(x)); onFim(); } }
  }
  useEffect(() => {
    vivo.current = true;
    void ver();
    const a = setInterval(() => void ver(), 3000);
    const b = setInterval(() => setAgora(Date.now()), 1000);
    return () => { vivo.current = false; clearInterval(a); clearInterval(b); };
  }, [id]);

  const dono = !!t?.souDono;
  const r = t?.rodada;
  // dono: abre a votação quando é a vez do aluno (brancas) e não há votação aberta nem escolha pendente
  useEffect(() => {
    if (!t || !dono || t.encerrada || ocupado || escolha || game.isGameOver() || game.turn() !== 'w') return;
    if (r && !r.fechada) return;
    void turma.abrirVotacao(id, game.fen()).then(setT).catch((x) => onErro(msgErro(x)));
  }, [t?.encerrada, r?.n, r?.fechada, fen, escolha]);

  async function jogarEResponder(uci: string) {
    setOcupado(true);
    try {
      game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      setFen(game.fen());
      if (!game.isGameOver()) {
        try {
          const e = await getEngine();
          const best = (await e.analyze(game.fen(), { depth: 6, skill: 4, movetimeMs: 400 })).bestMove;
          if (best) game.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best.slice(4) || undefined });
        } catch { const l = game.moves(); if (l.length) game.move(l[Math.floor(Math.random() * l.length)]); }
        setFen(game.fen());
      }
      if (game.isGameOver()) await turma.encerrar(id).then(setT).catch(() => undefined);
    } finally { setOcupado(false); setEscolha(false); }
  }
  async function apurar() {
    try {
      const ap = await turma.apurar(id);
      if (ap.uci) await jogarEResponder(ap.uci); else setEscolha(true);
    } catch (x) { onErro(msgErro(x)); }
  }
  // fecha sozinho quando o prazo acaba ou todos votaram
  useEffect(() => {
    if (dono && r && !r.fechada && !ocupado && (r.encerravel || agora >= r.ate)) void apurar();
  }, [dono, r?.n, r?.encerravel, r?.fechada, agora >= (r?.ate ?? Infinity)]);

  if (!t) return <p class="so__note" aria-busy="true">Carregando…</p>;
  const voltar = <Button variant="ghost" onClick={onFim}>Voltar</Button>;
  if (t.encerrada) return <Card title="Lance da turma"><div class="so__form"><p>A partida da turma terminou.</p>{voltar}</div></Card>;

  const placar = r && contagemOrdenada(r.contagem);
  const faltam = r ? segundosRestantes(r.ate, agora) : 0;

  if (dono) {
    const dests = escolha && !ocupado ? destsOf(game.fen()) : new Map<string, string[]>();
    return (
      <div class="so__sec">
        <p class="so__note">Sua partida da turma · você joga de brancas · {t.convidados.map((c) => c.apelido).join(', ')}</p>
        <Board key={`d-${fen}-${escolha}`} fen={fen} orientation="white" movable={escolha && !ocupado ? 'white' : undefined} dests={dests}
          onMove={(from, to, promo) => void jogarEResponder(from + to + (promo ?? ''))} label="Tabuleiro da turma" />
        {escolha ? <p class="so__note">Ninguém votou. Escolha você o lance.</p>
          : r && !r.fechada ? <PlacarVotos fen={r.fen} placar={placar!} votaram={r.votaram} de={r.de} faltam={faltam} />
          : <p class="so__note">{ocupado ? 'O computador está pensando…' : 'Aguardando…'}</p>}
        <div class="so__row">
          {r && !r.fechada && <Button size="sm" variant="secondary" onClick={() => void apurar()} disabled={!r.encerravel && faltam > 0}>Fechar votação</Button>}
          <Button size="sm" variant="ghost" onClick={() => void turma.encerrar(id).then(onFim).catch((x) => onErro(msgErro(x)))}>Encerrar partida</Button>
          {voltar}
        </div>
      </div>
    );
  }
  // convidado: vota movendo uma peça no tabuleiro da posição
  const aberta = !!r && !r.fechada && faltam > 0;
  const vez = r ? sideToMove(r.fen) : 'white';
  return (
    <div class="so__sec">
      <p class="so__note">Partida de {t.dono.apelido} contra o computador · vote no próximo lance</p>
      {r ? (
        <Board key={`v-${r.n}-${r.meuVoto ?? ''}`} fen={r.fen} orientation={vez} movable={aberta ? vez : undefined} dests={aberta ? destsOf(r.fen) : new Map()}
          onMove={(from, to, promo) => void turma.votar(id, r.n, from + to + (promo ?? '')).then(setT).catch((x) => onErro(msgErro(x)))} label="Vote movendo uma peça" />
      ) : <p class="so__note">Esperando o dono abrir a votação…</p>}
      {r && <PlacarVotos fen={r.fen} placar={placar!} votaram={r.votaram} de={r.de} faltam={aberta ? faltam : 0} meu={r.meuVoto} />}
      {voltar}
    </div>
  );
}

function PlacarVotos({ fen, placar, votaram, de, faltam, meu }: { fen: string; placar: { uci: string; n: number }[]; votaram: number; de: number; faltam: number; meu?: string }) {
  return (
    <div class="so__form" aria-live="polite">
      <p class="so__note">{votaram} de {de} votaram{faltam > 0 ? ` · ${faltam}s` : ' · votação encerrada'}{meu ? ` · seu voto: ${uciParaSan(fen, meu)}` : ''}</p>
      {placar.map((p) => <span key={p.uci} class="so__sub">{uciParaSan(fen, p.uci)}: {p.n} {p.n === 1 ? 'voto' : 'votos'}</span>)}
    </div>
  );
}
