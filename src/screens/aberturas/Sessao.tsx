import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, CoachBubble } from '../../ui';
import { nomeNoCaminho, noDe, type Familia, type Indice, type Linha } from '../../content/aberturas/arvore';
import { lanceComForca } from '../../bots/forca';
import { getEngine } from '../../services';
import { gravarDominio } from '../../progress/dominio';
import { registrarAcao, registrarPartidaBot } from '../../progress/jornadaServico';
import { familiaEm, nomeEm, type Idioma } from '../../content/aberturas/traducao';
import { formatSans } from '../train/aberturas';
import { kv, legalDests } from '../train/logic';
import { esperados, gravarLinha, lanceVariado, lerProgresso } from './treino';

export type Modo = 'aprender' | 'perfeito' | 'variado';
export const FORCAS = [600, 1000, 1400, 1800, 2200];

/** Posição depois dos lances (a árvore só guarda SAN). */
export function posicao(sans: readonly string[]) {
  const jogo = new Chess();
  let ultimo: [string, string] | undefined;
  for (const s of sans) { const m = jogo.move(s); ultimo = [m.from, m.to]; }
  return { jogo, fen: jogo.fen(), ultimo };
}
export function seta(fen: string, san: string) {
  const m = new Chess(fen).move(san);
  return { from: m.from, to: m.to };
}

interface Props { ind: Indice; familia: Familia; linha: Linha; modo: Modo; cor: 'w' | 'b'; onSair: () => void; idioma: Idioma }

export default function Sessao({ ind, familia, linha, modo, cor, onSair, idioma }: Props) {
  const [sans, setSans] = useState<string[]>([]);
  const [erros, setErros] = useState(0);
  const [dica, setDica] = useState('');
  const [fim, setFim] = useState<'' | 'teoria' | 'motor' | 'partida'>('');
  const [livre, setLivre] = useState(false);
  const [forca, setForca] = useState(1000);
  const [falhaMotor, setFalhaMotor] = useState(false);
  const [rodada, setRodada] = useState(0);
  const inicio = useRef(lerProgresso(kv()));
  const contado = useRef(false);

  const { jogo, fen, ultimo } = useMemo(() => posicao(sans), [sans]);
  const meuTurno = jogo.turn() === cor;
  // lances obrigatórios: a linha inteira, ou só o caminho até a família no variado
  const roteiro = modo === 'variado' ? familia.base.sans : linha.sans;
  const no = livre ? null : noDe(ind, sans);
  const opcoes = no && !livre ? esperados(roteiro, sans.length, modo === 'variado' ? no : { ...no, filhos: [] }, familia.nome) : [];
  const nome = nomeNoCaminho(ind, sans.slice(0, livre ? undefined : sans.length));
  const acabouArvore = !livre && opcoes.length === 0 && sans.length > 0;

  function concluir() {
    if (contado.current) return;
    contado.current = true;
    // no variado vale a variante mais funda alcançada
    let id = linha.id;
    if (modo === 'variado') {
      for (let i = sans.length; i > 0; i--) {
        const n = noDe(ind, sans.slice(0, i));
        if (n?.nome?.split(':')[0] === familia.nome) { id = [...ind.linhas.values()].find((l) => l.no === n)!.id; break; }
      }
    }
    gravarLinha(kv(), id, erros === 0);
    gravarDominio(kv(), `Abertura: ${familia.pt}`, erros === 0);
    registrarAcao('exercicio', erros === 0);
  }

  useEffect(() => {
    if (fim === 'partida' || livre || !acabouArvore) return;
    if (modo === 'aprender') { setFim('teoria'); return; }
    concluir();
    setFim(modo === 'variado' && !jogo.isGameOver() ? 'motor' : 'teoria');
  }, [acabouArvore, livre]);

  // vez do bot
  useEffect(() => {
    if (modo === 'aprender' || meuTurno || (fim && !livre)) return;
    let vivo = true;
    const t = window.setTimeout(() => {
      if (livre) {
        if (jogo.isGameOver()) return;
        getEngine().then((m) => lanceComForca(m, fen, forca)).then((uci) => {
          if (!vivo || !uci) return;
          const m = posicao(sans).jogo.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
          setSans([...sans, m.san]);
        }).catch(() => vivo && setFalhaMotor(true));
      } else if (no) {
        const san = sans.length < roteiro.length ? roteiro[sans.length]
          : modo === 'variado' ? lanceVariado(no, familia.nome, sans, inicio.current)?.san : undefined;
        if (san) setSans([...sans, san]);
      }
    }, 450);
    return () => { vivo = false; clearTimeout(t); };
  }, [sans, livre, rodada]);

  useEffect(() => {
    if (livre && jogo.isGameOver()) {
      registrarPartidaBot(jogo.isCheckmate() && jogo.turn() !== cor);
      setFim('partida');
    }
  }, [sans, livre]);

  function onMove(de: string, para: string, promo?: string) {
    const m = posicao(sans).jogo.move({ from: de, to: para, promotion: promo });
    if (livre || opcoes.includes(m.san)) { setDica(''); setSans([...sans, m.san]); return; }
    if (!opcoes.length) return;
    setErros((e) => e + 1);
    setDica(opcoes[0]);
    setSans((s) => s.slice()); // devolve a peça
  }

  function recomecar() {
    contado.current = false;
    inicio.current = lerProgresso(kv());
    setSans([]); setErros(0); setDica(''); setFim(''); setLivre(false); setFalhaMotor(false); setRodada((r) => r + 1);
  }

  const posso = modo !== 'aprender' && meuTurno && (livre ? !jogo.isGameOver() : !fim);
  const dests = useMemo(() => (posso ? legalDests(fen) : new Map<string, string[]>()), [fen, posso, rodada]);
  const mostrar = modo === 'aprender' ? linha.sans[sans.length] : dica;
  const setas = useMemo(() => (mostrar ? [seta(fen, mostrar)] : []), [fen, mostrar]);

  const texto = falhaMotor ? 'O motor não abriu neste aparelho.'
    : fim === 'partida' ? (jogo.isCheckmate() ? (jogo.turn() !== cor ? 'Xeque-mate! Você venceu.' : 'Xeque-mate. O bot venceu.') : 'Partida empatada.')
    : fim === 'motor' ? `A teoria acabou${erros ? '' : ' e você acertou tudo'}. Quer jogar a posição contra o bot?`
    : fim === 'teoria' ? (modo === 'aprender' ? 'Fim da linha. Agora treine com o bot perfeito.' : erros ? `Fim da linha, com ${erros} ${erros === 1 ? 'erro' : 'erros'}. Ela volta amanhã para revisar.` : 'Linha completa sem erros!')
    : dica ? `Não era esse. O lance é ${dica}: jogue-o no tabuleiro.`
    : modo === 'aprender' ? (mostrar ? `Próximo lance: ${mostrar}` : 'Fim da linha.')
    : meuTurno ? (livre ? 'Sua vez.' : 'Sua vez: qual é o lance da teoria?') : 'O bot está pensando…';

  return (
    <div class="stack ab-treino">
      <div class="ab-titulo" aria-live="polite">
        <strong>{livre ? 'Contra o bot' : nome ? nomeEm(nome.nome, idioma) : familiaEm(familia.nome, idioma)}</strong>
        <span>{nome?.eco ?? ''}</span>
      </div>
      <Board fen={fen} orientation={cor === 'w' ? 'white' : 'black'} lastMove={ultimo} check={jogo.inCheck()} movable={posso ? (cor === 'w' ? 'white' : 'black') : undefined} dests={dests} onMove={onMove} arrows={setas} />
      <div class="stack">
        <CoachBubble text={texto} mood={dica ? 'alerta' : fim ? 'feliz' : 'neutro'} />
        <p class="muted ab-lances">{sans.length ? formatSans(sans) : 'Posição inicial'}</p>
        {fim === 'motor' && (
          <label class="ab-campo">Força do bot
            <select value={forca} onChange={(e) => setForca(Number((e.target as HTMLSelectElement).value))}>
              {FORCAS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        )}
        <div class="actions">
          {modo === 'aprender' && <>
            <Button variant="secondary" disabled={!sans.length} onClick={() => { setFim(''); setSans(sans.slice(0, -1)); }}>Voltar</Button>
            <Button disabled={!mostrar} onClick={() => setSans([...sans, linha.sans[sans.length]])}>Próximo</Button>
          </>}
          {fim === 'motor' && <Button onClick={() => { setFim(''); setLivre(true); }}>Continuar jogando</Button>}
          {(fim !== '' || livre) && <Button variant="secondary" onClick={recomecar}>Repetir</Button>}
          <Button variant="ghost" onClick={onSair}>Sair</Button>
        </div>
      </div>
    </div>
  );
}
