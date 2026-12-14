// Tela cheia "Dia fechado!": celebra o momento do hábito (anel fechando, sequência +1, XP do dia, mascote).
// Sem animações (html.sem-animacao ou prefers-reduced-motion) mostra direto o estado final.
import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Button, Contador, Icone, Mascot, ProgressRing } from '../../ui';
import { efeitosPermitidos } from '../../ui/motion';
import { shareText } from '../../platform/share';
import { useVoltar } from '../../platform/voltar';

export interface DiaFechadoProps {
  /** Sequência já contando hoje. */
  sequencia: number;
  /** XP ganho hoje (0 = não mostra). */
  xpHoje: number;
  previa: string;
  /** Minutos que faltam para a meta diária (a sequência só conta hoje com a meta cumprida). 0 = já conta. */
  faltaMin?: number;
  onClose: () => void;
}

export function textoCompartilhar(sequencia: number): string {
  if (sequencia < 1) return 'Fechei minha aula de xadrez de hoje!';
  return `Fechei meu dia de xadrez: ${sequencia} ${sequencia === 1 ? 'dia seguido' : 'dias seguidos'}!`;
}

const FOCAVEIS = 'a[href],button:not([disabled])';

export function DiaFechado({ sequencia, xpHoje, previa, faltaMin = 0, onClose }: DiaFechadoProps) {
  const anima = efeitosPermitidos();
  const [fim, setFim] = useState(!anima);
  const [aviso, setAviso] = useState('');
  const raiz = useRef<HTMLDivElement>(null);
  const continuar = useRef<HTMLButtonElement>(null);
  const fechar = useRef(onClose);
  fechar.current = onClose;

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    continuar.current?.focus({ preventScroll: true });
    const t = anima ? setTimeout(() => setFim(true), 120) : 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); fechar.current(); return; }
      if (e.key !== 'Tab' || !raiz.current) return;
      const f = Array.from(raiz.current.querySelectorAll<HTMLElement>(FOCAVEIS));
      if (!f.length) return;
      const primeiro = f[0], ultimo = f[f.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { if (t) clearTimeout(t); document.removeEventListener('keydown', onKey); antes?.focus?.(); };
  }, []);

  useVoltar(() => fechar.current());

  const compartilhar = async () => {
    const r = await shareText(textoCompartilhar(sequencia));
    if (r === 'copied') setAviso('Texto copiado. É só colar onde quiser.');
    else if (r === 'failed') setAviso('Não deu para compartilhar agora.');
  };

  const antes = faltaMin > 0 ? sequencia : Math.max(0, sequencia - 1);
  // Portal no body: o Início usa isolation: isolate, que prenderia o z-index abaixo da barra inferior.
  return createPortal(
    <div class={`dia-fechado${anima ? ' dia-fechado--anima' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dia-fechado-t" ref={raiz}>
      <div class="dia-fechado__corpo">
        <div class="dia-fechado__mascote"><Mascot estado="comemorando" size={96} decorative /></div>
        <h2 id="dia-fechado-t" class="dia-fechado__t">Dia fechado!</h2>
        <ProgressRing value={fim ? 100 : 0} size={132} stroke={12} label="Meta do dia: completa">
          <Icone de="check" size={44} />
        </ProgressRing>
        <div class="dia-fechado__nums">
          {sequencia > 0 && <p class="dia-fechado__num">
            <span class="dia-fechado__chama" aria-hidden="true"><Icone de="flame" size={28} /></span>
            <span aria-hidden="true"><Contador valor={fim ? sequencia : antes} class="dia-fechado__valor" /></span>
            <span class="dia-fechado__rot" aria-hidden="true">{sequencia === 1 ? 'dia seguido' : 'dias seguidos'}</span>
            <span class="sr-only">{sequencia} {sequencia === 1 ? 'dia seguido' : 'dias seguidos'}</span>
          </p>}
          {xpHoje > 0 && (
            <p class="dia-fechado__num">
              <span class="dia-fechado__xp" aria-hidden="true"><Icone de="star-fill" size={24} /></span>
              <span aria-hidden="true"><Contador valor={fim ? xpHoje : 0} sufixo=" XP" class="dia-fechado__valor" /></span>
              <span class="dia-fechado__rot" aria-hidden="true">hoje</span>
              <span class="sr-only">{xpHoje} XP hoje</span>
            </p>
          )}
        </div>
        {faltaMin > 0 && <p class="dia-fechado__previa"><strong>Mais {faltaMin} min de treino e a sequência conta hoje.</strong></p>}
        {previa && <p class="dia-fechado__previa">{previa}</p>}
        <p class="sr-only" role="status">{aviso}</p>
        {aviso && <p class="dia-fechado__aviso" aria-hidden="true">{aviso}</p>}
        <div class="dia-fechado__acoes">
          <button ref={continuar} type="button" class="btn btn--primary btn--lg btn--full" onClick={onClose}>Continuar</button>
          <Button variant="secondary" size="lg" full href="#/train?aba=escola&sub=album" onClick={onClose}>Abrir o baú de estudo</Button>
          <Button variant="secondary" size="lg" full onClick={() => void compartilhar()}>Compartilhar</Button>
        </div>
      </div>
    </div>
  , document.body);
}
