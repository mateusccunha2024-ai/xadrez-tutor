import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { primeiraVitoria } from '../../platform/metricas';
import { COACH_NAME } from '../../coach';
import type { Puzzle } from '../../content/puzzles';
import { getProgress, getPuzzles } from '../../services';
import { Board, Button, CoachBubble, EmptyState } from '../../ui';
import {
  destsOf, estimateLevel, getSettings, METAS, nivelNome, pickTestPuzzles, playRun, sideToMove, SpeakButton, startRun,
  type MetaMin, type RunState,
} from '../../platform';
import { importBackup } from '../../platform/backup';
import './onboarding.css';

type Fase = 'oi' | 'teste' | 'resultado';
const NIVEIS_MANUAIS = [
  { label: 'Estou começando', nivel: 600 },
  { label: 'Sei as regras e jogo às vezes', nivel: 1000 },
  { label: 'Jogo bem e quero evoluir', nivel: 1400 },
];

export default function Onboarding() {
  const [fase, setFase] = useState<Fase>('oi');
  const [nome, setNome] = useState('');
  const [nivel, setNivel] = useState(800);
  const [meta, setMeta] = useState<MetaMin>(getSettings().get().metaMin);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    document.body.classList.add('is-onboarding');
    return () => document.body.classList.remove('is-onboarding');
  }, []);

  const idx = fase === 'oi' ? 0 : fase === 'teste' ? 1 : 2;

  const arquivo = useRef<HTMLInputElement>(null);
  async function restaurar(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setErro('');
    try {
      await importBackup(await f.text());
      window.location.hash = '#/';
      window.location.reload();
    } catch {
      setErro('Esse arquivo não é um backup do Metchess. Procure o arquivo "xadrez-tutor-backup" em Downloads.');
    }
  }

  async function concluir() {
    setSalvando(true);
    setErro('');
    try {
      const p = getProgress();
      await p.setNivelInicial(nivel, nome.trim() || undefined);
      await p.setDailyGoal({ minutes: meta, exercises: 0 });
      getSettings().update({ onboarded: true, metaMin: meta });
      window.location.hash = '#/';
    } catch {
      setErro('Não consegui salvar. Tente de novo.');
      setSalvando(false);
    }
  }

  return (
    <div class="ob">
      <h1 class="sr-only">Boas-vindas ao Metchess</h1>
      <div class="ob__steps" role="progressbar" aria-label="Passo da apresentação" aria-valuemin={1} aria-valuemax={3} aria-valuenow={idx + 1}>
        {[0, 1, 2].map((i) => <span key={i} class={`ob__dot${i <= idx ? ' ob__dot--on' : ''}`} />)}
      </div>

      {fase === 'oi' && (
        <>
          <div class="home-head">
            <CoachBubble
              mood="feliz"
              text={<>Oi! Eu sou o <b>{COACH_NAME}</b>, seu professor de xadrez. Vou te ensinar jogando, com calma e sem pressa. Primeiro, um teste rápido de uns 3 minutos para eu conhecer seu nível.</>}
            />
            <SpeakButton text={`Oi! Eu sou o ${COACH_NAME}, seu professor de xadrez. Vou te ensinar jogando, com calma e sem pressa. Primeiro, um teste rápido para eu conhecer seu nível.`} />
          </div>
          <label class="ob__field">
            <span class="ob__label">Como posso te chamar? <span class="ob__hint">(opcional)</span></span>
            <input class="ob__input" type="text" name="nome" autoComplete="given-name" maxLength={24} value={nome} placeholder="Seu nome" onInput={(e) => setNome((e.target as HTMLInputElement).value)} />
          </label>
          <Button size="lg" full onClick={() => setFase('teste')}>Fazer o teste de nível</Button>
          <Button variant="ghost" full onClick={() => arquivo.current?.click()}>Já usei o app: restaurar meu progresso</Button>
          <input ref={arquivo} type="file" accept="application/json,.json" aria-label="Escolher arquivo de backup" tabIndex={-1} style={{ display: 'none' }} onChange={restaurar} />
          {erro && <p role="alert" style={{ color: 'var(--danger)' }}>{erro}</p>}
        </>
      )}

      {fase === 'teste' && <Teste onDone={(n) => { setNivel(n); setFase('resultado'); }} />}

      {fase === 'resultado' && (
        <>
          <CoachBubble mood="feliz" text={`Prazer${nome.trim() ? `, ${nome.trim()}` : ''}! Já sei por onde começar. Agora escolha quanto tempo por dia você quer treinar.`} />
          <div class="ob__result">
            <span class="ob__hint">Seu nível inicial</span>
            <span class="ob__big">{nivel}</span>
            <span class="ob__label">{nivelNome(nivel)}</span>
          </div>
          <div class="ob__field">
            <span class="ob__label" id="meta-lbl">Meta diária</span>
            <div class="ob__chips" role="group" aria-labelledby="meta-lbl">
              {METAS.map((m) => (
                <button key={m} type="button" class="chip" aria-pressed={meta === m} onClick={() => setMeta(m)}>
                  {m} min<small>{m === 5 ? 'leve' : m === 10 ? 'ideal' : 'intenso'}</small>
                </button>
              ))}
            </div>
          </div>
          {erro && <p role="alert" style={{ color: 'var(--danger)' }}>{erro}</p>}
          <Button size="lg" full disabled={salvando} onClick={concluir}>Começar a treinar</Button>
        </>
      )}
    </div>
  );
}

function Teste({ onDone }: { onDone: (nivel: number) => void }) {
  const [pool, setPool] = useState<Puzzle[] | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    getPuzzles()
      .then((all) => {
        if (!vivo) return;
        const t = pickTestPuzzles(all);
        if (t.length >= 3) setPool(t); else setFalhou(true);
      })
      .catch(() => vivo && setFalhou(true));
    return () => { vivo = false; };
  }, []);

  if (falhou) {
    return (
      <>
        <EmptyState title="Sem o teste por agora" text="Me diga seu nível e a gente ajusta com o tempo." mood="pensando" />
        <div class="ob__levels">
          {NIVEIS_MANUAIS.map((f) => (
            <Button key={f.nivel} variant="secondary" full onClick={() => onDone(f.nivel)}>{f.label}</Button>
          ))}
        </div>
      </>
    );
  }
  if (!pool) return <CoachBubble thinking />;
  return <Puzzles pool={pool} onDone={onDone} />;
}

function Puzzles({ pool, onDone }: { pool: Puzzle[]; onDone: (nivel: number) => void }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<{ rating: number; ok: boolean }[]>([]);
  const [run, setRun] = useState<RunState>(() => startRun(pool[0]));
  const [fb, setFb] = useState<'' | 'ok' | 'erro' | 'pulou'>('');
  const lock = useRef(false);
  const puzzle = pool[i];
  const dests = useMemo(() => (fb || run.done ? new Map<string, string[]>() : destsOf(run.fen)), [run.fen, fb, run.done]);

  function proximo(ok: boolean) {
    const novo = [...results, { rating: puzzle.rating, ok }];
    if (i + 1 >= pool.length) { onDone(estimateLevel(novo)); return; }
    setResults(novo);
    setI(i + 1);
    setRun(startRun(pool[i + 1]));
    setFb('');
    lock.current = false;
  }

  function onMove(from: string, to: string, promo?: string) {
    if (lock.current) return;
    const step = playRun(puzzle, run, from + to + (promo ?? ''));
    lock.current = true;
    if (!step.correct) { setFb('erro'); return; }
    if (step.state.done) { setRun(step.state); setFb('ok'); primeiraVitoria(localStorage); return; }
    setRun({ ...run, fen: step.midFen!, last: [from, to] });
    setTimeout(() => { setRun(step.state); lock.current = false; }, 450);
  }

  const orient = sideToMove(puzzle.fen);
  const vez = orient === 'white' ? 'Brancas' : 'Pretas';

  return (
    <div class="ob">
      <div class="ob__prog">
        <span>Posição {i + 1} de {pool.length}</span>
        <span class="ob__q">{vez} jogam · ache o melhor lance</span>
      </div>
      <Board
        key={`${puzzle.id}-${fb}`}
        fen={run.fen}
        orientation={orient}
        lastMove={run.last}
        movable={fb ? undefined : 'both'}
        dests={dests}
        onMove={onMove}
        label={`Posição ${i + 1} do teste. ${vez} jogam.`}
      />
      {fb === '' && <Button variant="ghost" full onClick={() => { lock.current = true; setFb('pulou'); }}>Não sei, pular</Button>}
      {fb !== '' && (
        <>
          <CoachBubble
            mood={fb === 'ok' ? 'feliz' : 'neutro'}
            text={fb === 'ok' ? 'Isso! Boa.' : fb === 'erro' ? 'Esse não era. Sem problema, é só para eu te conhecer.' : 'Tudo bem, vamos para a próxima.'}
          />
          <Button size="lg" full onClick={() => proximo(fb === 'ok')}>{i + 1 >= pool.length ? 'Ver meu nível' : 'Próxima posição'}</Button>
        </>
      )}
    </div>
  );
}
