// Início no computador: ritmos em pílulas pequenas e um só botão para começar.
import { useState } from 'preact/hooks';

const RITMOS_PC = [['10+0', '10 min'], ['3+2', '3 min'], ['1+0', '1 min']] as const;

export function RitmosPC() {
  const [ritmo, setRitmo] = useState<string>('10+0');
  return (
    <div class="ritmos-pc">
      <div role="radiogroup" aria-label="Ritmo">
        {RITMOS_PC.map(([v, n]) => <button key={v} type="button" role="radio" aria-checked={ritmo === v} onClick={() => setRitmo(v)}>{n}</button>)}
      </div>
      <a class="ritmos-pc__ir" href={`#/online?ritmo=${encodeURIComponent(ritmo)}`}>Começar partida</a>
    </div>
  );
}
