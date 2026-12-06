import { useState } from 'preact/hooks';
import { Board, Card } from '../../ui';
import { contarErros, lerErros } from '../../ui/mapaCalor';

const INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Mapa de calor: casas onde você mais errou em puzzles e corrida. Dados só no aparelho. */
export default function MapaErros() {
  const [on, setOn] = useState(false);
  const [lista] = useState(() => lerErros());
  const total = lista.length;
  return (
    <Card title="Casas onde você mais erra">
      {total === 0 ? (
        <p class="pf-muted">Ainda sem erros registrados. Resolva puzzles e o mapa aparece aqui.</p>
      ) : (
        <>
          <button type="button" class="chipbtn" aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Esconder mapa de calor' : 'Mostrar mapa de calor'}</button>
          {on && (
            <>
              <Board fen={INICIO} label="Mapa de calor dos seus erros" heat={contarErros(lista)} />
              <small class="pf-muted">Quanto mais vermelha a casa, mais lances errados terminaram nela (últimos {total}).</small>
            </>
          )}
        </>
      )}
    </Card>
  );
}
