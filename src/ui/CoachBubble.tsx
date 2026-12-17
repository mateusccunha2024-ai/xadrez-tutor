import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Mascot } from './Mascot';
import { casasCitadas, cortesDigitacao, dividirCasas, escolherEstado, intervaloDigitacao, type Expression } from './mascotEstado';
import { animacoesAtivas } from './motion';
import { getSettings } from '../platform/settings';
import { speak } from '../platform/voice';
import type { TipoFala } from '../coach/types';

let ultimaFala = '';

export interface CoachOption { id: string; label: string }

export interface CoachBubbleProps {
  text?: ComponentChildren;
  mood?: Expression;
  /** Papel da fala no roteiro (acerto, erro, pergunta, dica, ...). Define o estado do mascote. */
  tipo?: TipoFala;
  /** Estado "pensando": mostra pontinhos e o mascote pensando. */
  thinking?: boolean;
  options?: CoachOption[];
  onPick?: (id: string) => void;
  name?: string;
  /** Mini-checagem mostrada abaixo da fala. */
  checagem?: string;
  /** Chamado com as casas citadas na fala (ex.: "e4") para a tela destacá-las no tabuleiro; [] = limpar. */
  onDestacar?: (casas: string[]) => void;
}

function lerAnimacoes(): boolean {
  try { return animacoesAtivas(getSettings().get().animacoes); } catch { return false; }
}

/** Texto aparecendo palavra por palavra. Desligado (texto inteiro) sem animações ou com `ativo` falso. */
function useDigitando(texto: string | null): { n: number; pronto: boolean; pular: () => void } {
  // `de` guarda a qual texto o `n` pertence: numa fala nova, o primeiro render já começa do zero
  // (sem piscar a fala inteira nem destacar casas antes da hora).
  const [st, setSt] = useState<{ de: string | null; n: number }>({ de: texto, n: texto === null ? 0 : texto.length });
  const alvo = texto ?? '';
  const setN = (n: number) => setSt({ de: texto, n });
  useEffect(() => {
    if (texto === null) return;
    const cortes = cortesDigitacao(alvo);
    if (!lerAnimacoes() || cortes.length === 0) { setN(alvo.length); return; }
    const passo = intervaloDigitacao(cortes.length);
    let i = 0;
    setN(0);
    let t = 0;
    const roda = () => {
      setN(cortes[i]);
      i += 1;
      if (i < cortes.length) t = window.setTimeout(roda, passo);
      else setN(alvo.length);
    };
    t = window.setTimeout(roda, passo);
    return () => window.clearTimeout(t);
  }, [texto]);
  const n = st.de === texto ? st.n : (lerAnimacoes() && cortesDigitacao(alvo).length > 0 ? 0 : alvo.length);
  const pronto = texto === null || n >= alvo.length;
  return { n: pronto ? alvo.length : n, pronto, pular: () => setN(alvo.length) };
}

/** Balão do professor: mascote animado + fala que aparece aos poucos + opções. Leitor de tela recebe a fala inteira de uma vez. */
export function CoachBubble({ text, mood = 'neutro', tipo, thinking, options, onPick, name = 'Clever Hans', checagem, onDestacar }: CoachBubbleProps) {
  const ref = useRef<HTMLDivElement>(null);
  const plano = typeof text === 'string' ? text : null;
  const { n, pronto, pular } = useDigitando(thinking ? null : plano);
  const casas = useMemo(() => (plano ? casasCitadas(plano) : []), [plano]);
  const [ativa, setAtiva] = useState<string | null>(null);

  // Voz do professor: lê cada fala nova em voz alta (se "Voz do professor" estiver ligada). Usa o texto inteiro.
  useEffect(() => {
    if (thinking) return;
    const t = (plano ?? ref.current?.innerText ?? '').trim();
    if (!t || t === ultimaFala) return;
    ultimaFala = t;
    void speak(t);
  });

  // Destaca no tabuleiro as casas citadas quando a fala termina de aparecer; limpa ao trocar de fala.
  useEffect(() => {
    setAtiva(null);
    if (!onDestacar || thinking) return;
    onDestacar(pronto ? casas : []);
    return () => onDestacar([]);
  }, [plano, pronto, thinking]);

  const estado = escolherEstado({ tipo, mood, thinking, digitando: !pronto, temCasas: casas.length > 0, texto: plano ?? undefined });

  function tocarCasa(c: string) {
    setAtiva(c);
    onDestacar?.([c]);
  }

  const trechos = useMemo(() => (plano ? dividirCasas(plano) : []), [plano]);
  let usados = 0;
  const visual = trechos.map((tr, i) => {
    const ini = usados;
    usados += tr.texto.length;
    const vis = Math.max(0, Math.min(tr.texto.length, n - ini));
    const mostrado = tr.texto.slice(0, vis);
    const resto = tr.texto.slice(vis);
    if (tr.casa) {
      return (
        <span key={i} class={`coach__casa${ativa === tr.casa ? ' coach__casa--ativa' : ''}`} onClick={(ev) => { ev.stopPropagation(); tocarCasa(tr.casa as string); }}>
          {mostrado}{resto && <span class="coach__resto">{resto}</span>}
        </span>
      );
    }
    return <span key={i}>{mostrado}{resto && <span class="coach__resto">{resto}</span>}</span>;
  });

  return (
    <div class="coach" data-estado={estado}>
      <Mascot estado={estado} size={112} retrato decorative />
      <div class="coach__body">
        <div class="coach__head">
          <div class="coach__name">{name}</div>
          {!thinking && plano && !pronto && (
            <button type="button" class="coach__pular" onClick={pular} aria-label="Mostrar a fala inteira agora">Mostrar tudo</button>
          )}
        </div>
        <div ref={ref} class="coach__text" role="status" aria-live="polite" aria-busy={thinking || undefined}>
          {thinking ? (
            <>
              <span class="dots" aria-hidden="true"><i /><i /><i /></span>
              <span class="sr-only">{name} está pensando…</span>
            </>
          ) : plano !== null ? (
            <>
              <span class={`coach__vis${pronto ? '' : ' coach__vis--toque'}`} aria-hidden="true" onClick={pronto ? undefined : pular}>{visual}</span>
              <span class="sr-only">{plano}</span>
            </>
          ) : text}
        </div>
        {!thinking && checagem && pronto && <p class="coach__cheque">{checagem}</p>}
        {!thinking && options && options.length > 0 && (
          <div class="coach__options" role="group" aria-label="Respostas">
            {options.map((o) => (
              <button key={o.id} type="button" class="coach__opt" onClick={() => onPick?.(o.id)}>{o.label}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
