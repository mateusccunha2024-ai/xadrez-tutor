import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Mascot, type Expression } from './Mascot';
import { speak } from '../platform/voice';

let ultimaFala = '';

export interface CoachOption { id: string; label: string }

export interface CoachBubbleProps {
  text?: ComponentChildren;
  mood?: Expression;
  /** Estado "pensando": mostra pontinhos e a expressão pensando. */
  thinking?: boolean;
  options?: CoachOption[];
  onPick?: (id: string) => void;
  name?: string;
}

/** Balão do professor: mascote + fala + opções clicáveis. Região viva (leitor de tela anuncia a fala). */
export function CoachBubble({ text, mood = 'neutro', thinking, options, onPick, name = 'Clever Hans' }: CoachBubbleProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Voz do professor: lê cada fala nova em voz alta (se "Voz do professor" estiver ligada).
  useEffect(() => {
    if (thinking) return;
    const t = ref.current?.innerText?.trim() ?? '';
    if (!t || t === ultimaFala) return;
    ultimaFala = t;
    void speak(t);
  });
  return (
    <div class="coach">
      <Mascot expression={thinking ? 'pensando' : mood} size={56} decorative />
      <div class="coach__body">
        <div class="coach__name">{name}</div>
        <div ref={ref} class="coach__text" role="status" aria-live="polite" aria-busy={thinking || undefined}>
          {thinking ? (
            <>
              <span class="dots" aria-hidden="true"><i /><i /><i /></span>
              <span class="sr-only">{name} está pensando…</span>
            </>
          ) : text}
        </div>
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
