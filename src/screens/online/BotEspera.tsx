// Partida contra o bot de espera, dentro do Jogar online: o jogador continua na fila enquanto joga.
// O bot é sempre mostrado como bot (nome, ícone de robô e selo "Bot"). Motor do próprio aparelho.
// Conta para XP e missões; fica fora do rating online e das Ligas.
import { Chess } from 'chess.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, Icone } from '../../ui';
import { getEngine } from '../../services';
import { lanceComForca } from '../../bots/forca';
import { atrasoBot, BOT_ESPERA, lerNivelEspera, nivelNoRelogio, proximoNivel, salvarNivelEspera } from '../../bots/espera';
import { registrarAcao, registrarPartidaBot } from '../../progress/jornadaServico';
import RecompensaBot from '../play/RecompensaBot';
import { parseRitmo, rotuloRitmo, type Ritmo } from '../../online/protocol';
import { destinos, formatarRelogio, motivoTexto, type Cor } from '../../online/state';
import { lancesSan, nivelTempo, paresDeLances } from '../../online/partidaView';
import type { ContaLocal } from '../../online/api';
import { useGuardaVoltar, useVoltar } from '../../platform/voltar';
import { ControlesPartida, DeslizeLances, useRevisao } from '../../ui/ControlesPartida';
import { setReviewInput } from '../review/state';

type Fim = { resultado: 0 | 0.5 | 1; motivo: string };
const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function BotEspera({ conta, ritmo, humano, onTrocar, onSair }: {
  conta: ContaLocal; ritmo: Ritmo;
  /** Partida com uma pessoa já criada (o jogador continuou na fila). */
  humano: boolean;
  onTrocar(): void;
  /** Fecha a partida com o bot e volta à espera. */
  onSair(): void;
}) {
  const p = parseRitmo(ritmo) ?? { baseMin: 3, incSeg: 0 };
  const baseMs = p.baseMin * 60_000, incMs = p.incSeg * 1000;
  const [cor] = useState<Cor>(() => (Math.random() < 0.5 ? 'b' : 'p'));
  const [nivel] = useState(() => lerNivelEspera(conta.id, conta.rating));
  const jogo = useRef(new Chess());
  const [fen, setFen] = useState(jogo.current.fen());
  const [ultimo, setUltimo] = useState<[string, string] | undefined>();
  const rel = useRef({ b: baseMs, p: baseMs });
  const desde = useRef(Date.now());
  const [, tick] = useState(0);
  const [fim, setFim] = useState<Fim | null>(null);
  useGuardaVoltar(fim ? null : { titulo: 'Sair da partida?', texto: 'A partida contra o bot de espera será encerrada.' });
  const fimRef = useRef<Fim | null>(null);
  const [confirma, setConfirma] = useState(false);
  useVoltar(confirma && (() => setConfirma(false)));
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);

  const ucis = jogo.current.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
  const rev = useRevisao(ucis);
  const [invertido, setInvertido] = useState(false);

  const vez = (): Cor => (jogo.current.turn() === 'w' ? 'b' : 'p');
  const restante = (c: Cor) => (fimRef.current || vez() !== c ? rel.current[c] : rel.current[c] - (Date.now() - desde.current));

  function encerrar(f: Fim) {
    if (!vivo.current || fimRef.current) return;
    rel.current = { b: restante('b'), p: restante('p') };
    fimRef.current = f;
    setFim(f);
    const plies = jogo.current.history().length;
    salvarNivelEspera(conta.id, proximoNivel(nivel, f.resultado));
    if (plies >= 6) registrarAcao('partida', true); // XP (partida de 1 lance não rende)
    if (plies >= 20) registrarPartidaBot(f.resultado === 1, nivel.nivel); // missões, Rankings e recompensa de partidas contra bot
  }

  function aplicar(uci: string): boolean {
    if (fimRef.current) return false;
    const c = vez();
    try { jogo.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return false; }
    const agora = Date.now();
    rel.current = { ...rel.current, [c]: rel.current[c] - (agora - desde.current) + incMs };
    desde.current = agora;
    setFen(jogo.current.fen());
    setUltimo([uci.slice(0, 2), uci.slice(2, 4)]);
    const g = jogo.current;
    if (g.isCheckmate()) encerrar({ resultado: c === cor ? 1 : 0, motivo: 'xeque-mate' });
    else if (g.isStalemate()) encerrar({ resultado: 0.5, motivo: 'afogamento' });
    else if (g.isInsufficientMaterial()) encerrar({ resultado: 0.5, motivo: 'material' });
    else if (g.isThreefoldRepetition()) encerrar({ resultado: 0.5, motivo: 'repeticao' });
    else if (g.isDrawByFiftyMoves()) encerrar({ resultado: 0.5, motivo: '50-lances' });
    return true;
  }

  // relógio e tempo esgotado
  useEffect(() => {
    const t = setInterval(() => {
      if (fimRef.current) return;
      const c = vez();
      if (restante(c) <= 0) { rel.current = { ...rel.current, [c]: 0 }; desde.current = Date.now(); encerrar({ resultado: c === cor ? 0 : 1, motivo: 'tempo' }); }
      tick((n) => n + 1);
    }, 250);
    return () => clearInterval(t);
  }, []);

  // vez do bot: pensa (motor do aparelho + atraso humano) e joga
  useEffect(() => {
    if (fimRef.current || vez() === cor) return;
    let cancelado = false;
    const posicao = fen;
    (async () => {
      const g = jogo.current;
      const meu = restante(vez());
      const atraso = atrasoBot({ restanteMs: meu, incMs, legais: g.moves().length, emXeque: g.inCheck(), ply: g.history().length, nivel: nivel.nivel });
      const inicio = Date.now();
      let uci: string | null = null;
      try { uci = await lanceComForca(await getEngine(), posicao, nivelNoRelogio(nivel.nivel, meu)); }
      catch { const l = g.moves({ verbose: true }); const m = l[Math.floor(Math.random() * l.length)]; uci = m ? m.from + m.to + (m.promotion ?? '') : null; }
      await esperar(Math.max(0, atraso - (Date.now() - inicio)));
      if (cancelado || !vivo.current || jogo.current.fen() !== posicao || !uci) return;
      aplicar(uci);
    })();
    return () => { cancelado = true; };
  }, [fen]);

  const minhaVez = !fim && vez() === cor;
  const outra: Cor = cor === 'b' ? 'p' : 'b';
  const san = lancesSan(jogo.current.pgn());
  const titulo = fim ? (fim.resultado === 1 ? 'Você venceu' : fim.resultado === 0 ? 'Você perdeu' : 'Empate') : '';
  const relogio = (c: Cor) => (
    <div class={`on__clock on__clock--${nivelTempo(restante(c), baseMs)}${!fim && vez() === c ? ' on__clock--on' : ''}`} role="timer"
      aria-label={`Relógio de ${c === cor ? 'você' : BOT_ESPERA.nome}`}>{formatarRelogio(restante(c))}</div>
  );

  return (
    <div class="on on--jogo">
      {humano && (
        <div class="on__humano" role="alert">
          <strong>Oponente humano encontrado</strong>
          <span class="on__note">A partida com a pessoa começa quando você entrar (até 1 minuto). A partida com o bot fica sem resultado.</span>
          <Button size="sm" onClick={onTrocar}><Icone de="people" size={18} /> Trocar para a partida</Button>
        </div>
      )}
      <div class="on__tab">
        <div class={`on__cartao${!fim && vez() === outra ? ' on__cartao--vez' : ''}`}>
          <span class="on__botav" aria-hidden="true"><Icone de="bot" size={24} /></span>
          <div class="on__quem">
            <span class="on__nome">{BOT_ESPERA.nome} <span class="chip on__selobot">{BOT_ESPERA.selo}</span></span>
            <span class="on__sub">Bot do seu nível · {nivel.nivel}</span>
          </div>
          {relogio(outra)}
        </div>
        <DeslizeLances rev={rev} fen={rev.vista?.fen ?? fen} orientacao={(cor === 'b') !== invertido ? 'white' : 'black'} movable={fim || rev.vista ? undefined : cor === 'b' ? 'white' : 'black'}>
          <Board
            fen={rev.vista?.fen ?? fen}
            orientation={(cor === 'b') !== invertido ? 'white' : 'black'}
            lastMove={rev.vista ? rev.vista.lastMove : ultimo}
            check={rev.vista?.check}
            movable={fim || rev.vista ? undefined : cor === 'b' ? 'white' : 'black'}
            premove={!rev.vista}
            dests={minhaVez && !rev.vista ? destinos(fen) : undefined}
            onMove={(from, to, promo) => { if (vez() === cor) aplicar(from + to + (promo ?? '')); }}
            label="Tabuleiro da partida contra o bot de espera"
          />
        </DeslizeLances>
        <div class={`on__cartao${minhaVez ? ' on__cartao--vez' : ''}`}>
          <div class="on__quem">
            <span class="on__nome">{conta.apelido}<small> (você)</small></span>
            <span class="on__sub">{cor === 'b' ? 'Brancas' : 'Pretas'}</span>
          </div>
          {relogio(cor)}
        </div>
      </div>
      <div class="on__lado">
        <p class="on__note" role="status">Você continua na fila ({rotuloRitmo(ritmo)}). Esta partida é contra um bot: vale XP e missões, não vale rating online nem Liga.</p>
        {fim && <RecompensaBot />}
        <p class={`on__turn${minhaVez ? ' on__turn--sua' : ''}`} role="status">{fim ? 'Partida encerrada' : minhaVez ? 'Sua vez' : `${BOT_ESPERA.nome} está pensando…`}</p>
        {san.length > 0 && (
          <ol class="on__lances" aria-label="Lances da partida">
            {paresDeLances(san).map((x) => <li key={x.n}><span class="on__ln">{x.n}.</span> <span>{x.b}</span>{x.p && <> <span>{x.p}</span></>}</li>)}
          </ol>
        )}
        <ControlesPartida rev={rev} ucis={ucis} onInverter={() => setInvertido((v) => !v)} />
        {fim && ucis.length > 0 && <div class="cp-revisao"><Button size="lg" full onClick={() => { setReviewInput({ id: `bot-espera-${desde.current}`, moves: ucis, student: cor === 'b' ? 'w' : 'b', opponent: BOT_ESPERA.nome, result: fim.resultado, casual: true }); location.hash = '#/review'; }}><Icone de="brain" size={20} /> Revisão da partida</Button></div>}
        {fim ? (
          <Card>
            <h2 class="on__h2">Fim da partida</h2>
            <p>{titulo} por {motivoTexto(fim.motivo)}.</p>
            <p class="on__note">{fim.resultado === 1 ? 'O bot vai ficar um pouco mais forte.' : fim.resultado === 0 ? 'O bot vai pegar um pouco mais leve.' : 'O nível do bot fica igual.'}</p>
            <Button full onClick={onSair}><Icone de="back" size={18} /> Voltar à espera</Button>
          </Card>
        ) : confirma ? (
          <Card>
            <p>Desistir da partida contra o bot?</p>
            <div class="on__row">
              <Button size="sm" onClick={() => { setConfirma(false); encerrar({ resultado: 0, motivo: 'desistencia' }); }}>Desistir</Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirma(false)}>Continuar</Button>
            </div>
          </Card>
        ) : (
          <div class="on__acoes" role="group" aria-label="Ações da partida contra o bot">
            <Button size="sm" variant="secondary" onClick={() => setConfirma(true)}><Icone de="close" size={18} /> Desistir</Button>
          </div>
        )}
      </div>
    </div>
  );
}
