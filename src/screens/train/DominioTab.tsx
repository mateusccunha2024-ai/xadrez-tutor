// Mapa de domínio: quanto você domina cada tema tático. Progresso visível que só sobe com
// acerto espaçado (3 dias diferentes), para premiar aprendizado de verdade.
import { useMemo } from 'preact/hooks';
import { Button, EmptyState } from '../../ui';
import { themeName } from '../../content/puzzles';
import { faltaPara, lerDominio, listarDominio, type NivelDominio } from '../../progress/dominio';
import { kv } from './logic';

const ROTULO: Record<NivelDominio, string> = { dominado: 'Dominado', firme: 'Firme', aprendendo: 'Aprendendo', novo: 'Novo' };

export default function DominioTab() {
  const lista = useMemo(() => listarDominio(lerDominio(kv()), Date.now()), []);
  if (!lista.length) {
    return <EmptyState title="Seu mapa ainda está vazio" text="Resolva puzzles e revise seus erros: cada tema ganha uma barra que enche conforme você aprende." mood="feliz" action={<Button href="#/train?aba=puzzles">Resolver puzzles</Button>} />;
  }
  const dominados = lista.filter((i) => i.nivel === 'dominado').length;
  return (
    <>
      <p class="dominio__resumo">{dominados > 0 ? `Você domina ${dominados} ${dominados === 1 ? 'tema' : 'temas'} de ${lista.length}.` : `Você está aprendendo ${lista.length} ${lista.length === 1 ? 'tema' : 'temas'}. Domine um acertando em 3 dias diferentes.`}</p>
      <ul class="dominio" aria-label="Domínio por tema">
        {lista.map((i) => {
          const falta = faltaPara(i);
          return (
            <li key={i.tema} class={`dominio__item dominio__item--${i.nivel}`}>
              <a class="dominio__link" href={i.tema.startsWith('Abertura: ') ? '#/aberturas' : `#/train?aba=puzzles&tema=${encodeURIComponent(i.tema)}`}>
                <span class="dominio__top">
                  <span class="dominio__nome">{themeName(i.tema)}</span>
                  <span class="dominio__nivel">{ROTULO[i.nivel]} · {i.pct}%</span>
                </span>
                <span class="dominio__barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={i.pct} aria-label={`${themeName(i.tema)}: ${i.pct}% de acerto, ${ROTULO[i.nivel]}`}>
                  <span style={{ width: `${i.pct}%` }} />
                </span>
                {falta && <span class="dominio__falta">{falta}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
