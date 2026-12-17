import { useEffect, useRef } from 'preact/hooks';
import type { MoveReview } from '../../analysis';

function label(m: MoveReview): { text: string; tag: string; kind: string } {
  if (m.livro) return { text: 'Lance de livro', tag: '📖', kind: 'livro' };
  if (m.bestMoveUci === m.uci) return { text: 'Melhor lance', tag: '★', kind: 'melhor' };
  if (m.fatos.melhorLanceGanhava.some((f) => f.tipo === 'mateEm1')) return { text: 'Chance perdida', tag: '!', kind: 'chance' };
  if (m.cpLoss > 10 && m.cpLoss <= 20) return { text: 'Excelente', tag: '✦', kind: 'excelente' };
  const names = {
    brilhante: ['Brilhante', '!!'], otimo: ['Ótimo lance', '!'], bom: ['Bom', '✓'],
    imprecisao: ['Imprecisão', '?!'], erro: ['Erro', '?'], capivarada: ['Gafe grave', '??'],
  } as const;
  const [text, tag] = names[m.classificacao];
  return { text, tag, kind: m.classificacao };
}

export function MoveRibbon({ moves, selected, onSelect }: { moves: MoveReview[]; selected: number; onSelect: (index: number) => void }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-index="${selected}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);
  return (
    <div class="mv-ribbon" role="group" aria-label="Classificação dos lances">
      <button type="button" class="mv-ribbon__nav" aria-label="Lance anterior" disabled={selected <= 0} onClick={() => onSelect(Math.max(0, selected - 1))}>‹</button>
      <div class="mv-ribbon__items" ref={list}>
        {moves.map((m, i) => {
          const info = label(m);
          return (
            <button key={m.ply} type="button" class="mv-ribbon__item" data-index={i} data-kind={info.kind}
              aria-pressed={selected === i} aria-label={`Lance ${m.ply}: ${info.text}`} title={info.text}
              onClick={() => onSelect(i)}>
              <span class="mv-ribbon__num">{m.ply % 2 ? `${(m.ply + 1) / 2}.` : ''}</span>
              <span>{m.san}</span><span class="mv-ribbon__tag">{info.tag}</span>
            </button>
          );
        })}
      </div>
      <button type="button" class="mv-ribbon__nav" aria-label="Próximo lance" disabled={selected >= moves.length - 1} onClick={() => onSelect(Math.min(moves.length - 1, selected + 1))}>›</button>
    </div>
  );
}
