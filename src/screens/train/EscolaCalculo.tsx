import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Button, CoachBubble } from '../../ui';
import type { LicaoCalculo } from '../../content/escola';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { conferirCalculo, listaDeLances, passosDoCalculo } from './escolaVisual';
import { animacoesLigadas, tocarSom } from './escolaFx';

type Fase = 'inicio' | 'mostrando' | 'escondido' | 'revelado';

/** Lição de cálculo: os lances rodam na tela, as peças somem, e o aluno responde sem ver o tabuleiro. */
export default function Calculo({ licao, onFeito }: { licao: LicaoCalculo; onFeito?: (ok: boolean) => void }) {
  const { inicio, passos } = useMemo(() => passosDoCalculo(licao), [licao]);
  const [fase, setFase] = useState<Fase>('inicio');
  const [i, setI] = useState(0);
  const [texto, setTexto] = useState('');
  const [ok, setOk] = useState<boolean | null>(null);
  const timer = useRef<number>(0);
  const fim = useRef<number>(0);
  const aberto = fase !== 'inicio';
  const passoMs = animacoesLigadas() ? 650 : 120;

  useEffect(() => () => { window.clearInterval(timer.current); window.clearTimeout(fim.current); }, []);
  function comecar() {
    setFase('mostrando'); setI(0); setOk(null); setTexto('');
    let k = 0;
    window.clearInterval(timer.current); window.clearTimeout(fim.current);
    timer.current = window.setInterval(() => {
      k += 1; setI(k);
      if (k >= passos.length) { window.clearInterval(timer.current); fim.current = window.setTimeout(() => setFase('escondido'), passoMs); }
    }, passoMs);
  }
  function enviar(e: Event) {
    e.preventDefault();
    const certo = conferirCalculo(licao, texto);
    setOk(certo); setFase('revelado'); tocarSom(certo ? 'acerto' : 'erro'); onFeito?.(certo);
  }
  const atual = i > 0 ? passos[i - 1] : null;
  const fen = fase === 'revelado' || fase === 'escondido' ? passos[passos.length - 1]?.fen ?? inicio : atual ? atual.fen : inicio;
  const fala = fase === 'inicio' ? 'Vou jogar alguns lances. Depois as peças somem e você responde de cabeça.'
    : fase === 'mostrando' ? `Lance ${i} de ${passos.length}${atual ? `: ${atual.san}` : ''}`
    : fase === 'escondido' ? licao.pergunta
    : ok ? `Certo! ${licao.explicacao}` : `A resposta era ${licao.resposta}. ${licao.explicacao}`;
  return (
    <div class="calculo">
      <div class="calculo__titulo"><strong>{licao.titulo}</strong>{ok !== null && <span class={ok ? 'calculo__ok' : 'calculo__erro'}>{ok ? 'Acertou' : 'Errou'}</span>}</div>
      {!aberto && <Button variant="secondary" onClick={comecar}>Começar</Button>}
      {aberto && (
        <div class="escola-lesson__body">
          <div class="escola-lesson__board">
            <TabuleiroEscola dicas={false} oculto={fase === 'escondido'} fen={fen} orientation="white" lastMove={fase === 'mostrando' && atual ? [atual.from, atual.to] : undefined} label={`Cálculo: ${licao.titulo}`} />
            {fase === 'escondido' && <p class="calculo__lances" aria-label="Lances jogados">{listaDeLances(licao)}</p>}
          </div>
          <div class="escola-lesson__side">
            <CoachBubble text={fala} mood={ok === true ? 'feliz' : ok === false ? 'alerta' : fase === 'escondido' ? 'pensando' : 'neutro'} />
            {fase === 'escondido' && (
              <form class="calculo__form" onSubmit={enviar}>
                <label>{licao.tipo === 'casa' ? 'Sua resposta (casa, ex.: e4)' : 'Seu lance (ex.: Cf3 ou Nf3)'}
                  <input class="escola__search" type="text" autocomplete="off" autocapitalize="off" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} />
                </label>
                <Button type="submit" disabled={!texto.trim()}>Conferir</Button>
              </form>
            )}
            {fase === 'revelado' && <Button variant="secondary" onClick={comecar}>Ver de novo</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
