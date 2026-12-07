// Conquista/título desbloqueado: pílula dourada no topo que nasce de um círculo, expande, brilha e some.
// Não bloqueia a tela (sem foco, sem clique); anuncia em aria-live="polite".
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icone } from '../icons';
import { efeitosPermitidos } from '../motion';
import { PRIORIDADE, useVezFx } from './fila';
import { tocarFx } from './sons';
import './fx.css';

export interface ConquistaToastProps {
  /** "Conquista desbloqueada" ou "Título desbloqueado". */
  rotulo: string;
  /** Nome (ou nomes) do que ganhou. */
  nome: string;
  xp?: number;
  /** Emoji dos dados ou nome do ícone (vira SVG em <Icone>). */
  icone?: string;
  /** Linha extra curta (ex.: "Equipe no Perfil"). */
  extra?: string;
  onFechar: () => void;
}

export const DURACAO_CONQUISTA = 3500;

export function ConquistaToast(p: ConquistaToastProps) {
  const vez = useVezFx(PRIORIDADE.toast);
  if (typeof document === 'undefined') return null;
  // a região viva existe antes do conteúdo, para o leitor de tela anunciar quando ele chega
  return createPortal(
    <div class="fx-raiz fx-cq-wrap" role="status" aria-live="polite">
      {vez && <Pilula {...p} />}
    </div>,
    document.body,
  );
}

function Pilula({ rotulo, nome, xp, icone = 'trophy', extra, onFechar }: ConquistaToastProps) {
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  const [estatico] = useState(() => !efeitosPermitidos());
  useEffect(() => {
    tocarFx('conquista');
    const t = setTimeout(() => fechar.current(), estatico ? DURACAO_CONQUISTA + 1500 : DURACAO_CONQUISTA);
    return () => clearTimeout(t);
  }, []);
  const linha = [nome, xp ? `+${xp} XP` : '', extra ?? ''].filter(Boolean).join(' · ');
  return (
    <div class={`fx-cq${estatico ? ' fx-estatico' : ''}`}>
      <div class="fx-cq__pill">
        <span class="fx-cq__fundo" aria-hidden="true" />
        <span class="fx-cq__anel fx-some" aria-hidden="true" />
        <span class="fx-cq__ico" aria-hidden="true"><Icone de={icone} size={30} /></span>
        <span class="fx-cq__txt">
          <span class="fx-cq__rot">{rotulo}</span>
          <span class="fx-cq__nome">{linha}</span>
        </span>
        <span class="fx-cq__brilho fx-some" aria-hidden="true" />
      </div>
    </div>
  );
}
