import { useMemo, useState } from 'preact/hooks';
import { Board, type BoardProps } from '../../ui/Board';
import { squarePos } from '../../ui/board-logic';
import { casasAtacadas } from './escolaDicas';

/** Tabuleiro da Escola: o mesmo Board, com camada opcional de casas atacadas pelo adversário (vermelho suave) e setas que "desenham". */
export function TabuleiroEscola(props: BoardProps & { dicas?: boolean; oculto?: boolean }) {
  const { dicas = true, oculto = false, ...resto } = props;
  const [ataques, setAtaques] = useState(false);
  const orientation = resto.orientation ?? 'white';
  const adversario = orientation === 'white' ? 'b' : 'w';
  const casas = useMemo(() => (ataques ? casasAtacadas(resto.fen, adversario) : []), [ataques, resto.fen, adversario]);
  return (
    <div class="escola-board-wrap">
      <div class={`escola-board${oculto ? ' escola-board--oculto' : ''}`}>
        <Board {...resto} />
        {casas.length > 0 && (
          <div class="escola-ataques" aria-hidden="true">
            {casas.map((sq) => { const p = squarePos(sq, orientation); return <i key={sq} style={{ left: `${p.left}%`, top: `${p.top}%` }} />; })}
          </div>
        )}
      </div>
      {dicas && !oculto && (
        <button type="button" class="chip escola-board__dica" aria-pressed={ataques} onClick={() => setAtaques((v) => !v)}>
          {ataques ? 'Esconder ameaças' : 'Ver casas atacadas'}
        </button>
      )}
    </div>
  );
}
