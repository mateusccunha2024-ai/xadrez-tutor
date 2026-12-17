// Abertura do baú: só MOSTRA o que o servidor já sorteou. Sem "quase saiu" e sem pressa; um toque pula a animação.
import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { MOEDAS_REPETIDO, NOME_RARIDADE, skinPorId, type RaridadeSkin, type TipoBau } from '../../../server/src/economia/skins';
import Amostra from './Amostra';
import BauArte from './BauArte';

/** `copia`: o repetido ficou guardado como cópia extra na Coleção (em vez de virar moedas). */
export interface Resultado { item: string; raridade: RaridadeSkin; repetido: boolean; moedas: number; garantido?: boolean; copia?: boolean }

const PARTICULAS: Record<RaridadeSkin, number> = { comum: 0, raro: 8, epico: 14, mitico: 22, lendario: 32 };
const semMovimento = () => typeof document !== 'undefined'
  && (document.documentElement.classList.contains('sem-animacao') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** `resultado` null = ainda esperando o servidor. */
export default function Abertura({ bau, resultado, onClose, onUsar }: { bau: TipoBau; resultado: Resultado | null; onClose: () => void; onUsar: (item: string) => void }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!resultado) return;
    const t = setTimeout(() => setAberto(true), semMovimento() ? 0 : 900);
    return () => clearTimeout(t);
  }, [resultado]);

  const s = resultado && skinPorId(resultado.item);
  const r = resultado?.raridade;
  const mostrar = aberto && resultado && s && r;
  return (
    <Modal title="Abrindo o baú" onClose={onClose}>
      <div class={`cl-abre${mostrar ? ` cl-abre--aberto cl-r-${r}` : ''}`} onClick={() => { if (resultado) setAberto(true); }}>
        <div class="cl-abre__palco">
          {mostrar && (r === 'epico' || r === 'mitico' || r === 'lendario') && <span class="cl-abre__raios" aria-hidden="true" />}
          {mostrar && <span class="cl-abre__onda" aria-hidden="true" />}
          {mostrar && Array.from({ length: PARTICULAS[r] }, (_, i) => (
            <i key={i} class="cl-abre__p" aria-hidden="true" style={{ '--a': `${(360 / PARTICULAS[r]) * i}deg`, '--d': `${90 + (i % 3) * 28}px`, '--t': `${(i % 4) * 0.07}s` }} />
          ))}
          <span class="cl-abre__bau"><BauArte tipo={bau} size={150} /></span>
          {mostrar && <span class="cl-abre__item"><Amostra s={s} size={112} /></span>}
        </div>
        <div aria-live="polite" class="cl-abre__texto">
          {mostrar ? (
            <>
              <span class="cl-selo">{NOME_RARIDADE[r]}</span>
              <b>{s.nome}</b>
              {!resultado.repetido
                ? <span>Item novo na sua coleção.</span>
                : resultado.copia
                  ? <span>Você já tinha este item: a cópia extra ficou guardada na sua Coleção. Se quiser, desmanche por {MOEDAS_REPETIDO[r]} moedas.</span>
                  : <span>Você já tinha este item: virou {resultado.moedas || MOEDAS_REPETIDO[r]} moedas.</span>}
              {resultado.garantido && <span class="cl-nota">Este veio pela garantia de Épico.</span>}
            </>
          ) : <span>Abrindo…</span>}
        </div>
        {mostrar && (
          <div class="cl-abre__botoes">
            {!resultado.repetido && <Button onClick={() => { onUsar(s.id); onClose(); }}>Usar agora</Button>}
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
