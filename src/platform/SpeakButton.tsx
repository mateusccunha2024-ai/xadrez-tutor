import { useEffect, useRef, useState } from 'preact/hooks';
import { speak, stopSpeaking, voiceSupported } from './voice';

/** Botão "ouvir" do professor (TTS). Some se o aparelho não tiver voz. */
export function SpeakButton({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  const turn = useRef(0);
  useEffect(() => () => { turn.current++; stopSpeaking(); }, []);
  if (!voiceSupported()) return null;
  return (
    <button
      type="button"
      class="speak-btn"
      aria-label={on ? 'Parar a fala do professor' : 'Ouvir o professor'}
      aria-pressed={on}
      onClick={async () => {
        const my = ++turn.current;
        if (on) { stopSpeaking(); setOn(false); return; }
        setOn(true);
        const ok = await speak(text, { force: true, onEnd: () => { if (turn.current === my) setOn(false); } });
        if (!ok && turn.current === my) setOn(false);
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 010 7" /><path d="M19 6a8.5 8.5 0 010 12" />
      </svg>
    </button>
  );
}
