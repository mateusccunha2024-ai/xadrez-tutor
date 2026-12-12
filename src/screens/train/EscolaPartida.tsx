import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { registrarAcao } from '../../progress/jornadaServico';
import { Board, Button, Card, CoachBubble, Icone } from '../../ui';
import { SpeakButton } from '../../platform/SpeakButton';
import { botDoNivel } from '../../bots/treino';
import { kv, legalDests, UCI_RE } from './logic';
import { adicionarAoSrs, analisarPartida, exerciciosDaPartida, loadMetodo, resumoPartida, saveMetodo } from './escolaMetodoDados';
import { avaliarRapido, lanceDoBotTreino } from './escolaBot';

interface Props { nivel: number; fen: string; lado: 'w' | 'b'; foco: string; onExit?: () => void; /** Chamado quando a partida termina (passo Usar). */ onUsado?: () => void }

/** Partida temática contra o bot do nível, com explicação depois da partida (e exercícios dos seus erros). */
export default function PartidaBot({ nivel, fen: inicio, lado, foco, onExit, onUsado }: Props) {
  const bot = botDoNivel(nivel);
  const game = useRef(new Chess(inicio));
  const run = useRef({ gen: 0, over: false });
  const alive = useRef(true);
  const hist = useRef<string[]>([inicio]);
  const [fen, setFen] = useState(inicio);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [pensando, setPensando] = useState(false);
  const [sans, setSans] = useState<string[]>([]);
  const [fim, setFim] = useState('');
  const [err, setErr] = useState('');
  const [analise, setAnalise] = useState<string[] | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const me = lado === 'w' ? 'white' : 'black';

  useEffect(() => () => { alive.current = false; }, []);

  function verificar(): boolean {
    const g = game.current;
    if (!g.isGameOver()) return false;
    if (!run.current.over) { registrarAcao('partida', true); onUsado?.(); } // XP local; o servidor conta a partida online por conta própria
    run.current.over = true;
    setFim(g.isCheckmate() ? (g.turn() !== lado ? 'Xeque-mate! Você venceu.' : 'Xeque-mate. O bot venceu desta vez.') : g.isStalemate() ? 'Empate por afogamento.' : 'Empate.');
    return true;
  }
  async function vezDoBot(gen: number) {
    const g = game.current;
    if (run.current.over || g.turn() === lado || verificar()) return;
    setPensando(true); setErr('');
    try {
      const uci = await lanceDoBotTreino(bot, hist.current);
      if (!alive.current || gen !== run.current.gen) return;
      if (!uci || !UCI_RE.test(uci)) { setErr('O motor não achou um lance. Reinicie.'); return; }
      const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      hist.current.push(g.fen());
      setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]);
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
    hist.current.push(g.fen());
    setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]);
    if (!verificar()) void vezDoBot(run.current.gen);
  }
  function reiniciar() {
    run.current = { gen: run.current.gen + 1, over: false };
    game.current = new Chess(inicio); hist.current = [inicio];
    setFen(inicio); setLast(undefined); setSans([]); setFim(''); setErr(''); setPensando(false); setAnalise(null);
    void vezDoBot(run.current.gen);
  }
  function desistir() {
    run.current.over = true; run.current.gen += 1; setPensando(false);
    setFim('Você desistiu. Tudo bem: reinicie ou peça a explicação para aprender com a partida.');
  }
  async function explicar() {
    setAnalisando(true); setErr('');
    try {
      const an = await analisarPartida(inicio, sans, lado, avaliarRapido);
      const novos = exerciciosDaPartida(an, 3);
      const store = kv();
      if (novos.length) saveMetodo(store, adicionarAoSrs(loadMetodo(store), novos, Date.now()));
      const linhas = resumoPartida(an, fim || 'Partida em andamento.');
      if (novos.length) linhas.push(`${novos.length} posição(ões) dos seus maiores erros foram para a aba Método, em Revisão.`);
      if (alive.current) setAnalise(linhas);
    } catch { if (alive.current) setErr('Não consegui analisar agora. Tente de novo em instantes.'); }
    finally { if (alive.current) setAnalisando(false); }
  }

  const minhaVez = !fim && !pensando && game.current.turn() === lado;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = fim || (pensando ? '' : `Partida contra ${bot.nome} (${bot.rating}). Foco: ${foco}`);
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span><Icone de={bot.avatar} size={16} class="ico-inline" /> <strong>{bot.nome}</strong> · {bot.rating}</span></div>
        <Board fen={fen} orientation={me} lastMove={last} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={onMove} label={`Partida contra ${bot.nome}`} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} thinking={pensando} mood={fim.startsWith('Xeque-mate! Você') ? 'feliz' : 'neutro'} />{texto && <SpeakButton text={texto} />}</div>
        <p class="muted">{bot.descricao}</p>
        {err && <p class="muted" role="alert">{err}</p>}
        {sans.length > 0 && <p class="muted escola__sans">Lances: {sans.join(' ')}</p>}
        {analise && (
          <Card title="Explicação do Clever Hans">
            <ul class="escola__ideias">{analise.map((l) => <li key={l}>{l}</li>)}</ul>
          </Card>
        )}
        <div class="actions">
          {(fim || sans.length >= 4) && !analise && <Button onClick={() => void explicar()} disabled={analisando}>{analisando ? 'Analisando…' : 'Explicar a partida'}</Button>}
          <Button variant="secondary" onClick={reiniciar}>Reiniciar</Button>
          <Button variant="ghost" onClick={desistir} disabled={!!fim}>Desistir</Button>
          {onExit && <Button variant="ghost" onClick={onExit}>Voltar</Button>}
        </div>
      </div>
    </div>
  );
}
