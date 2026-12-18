// Barra de reações rápidas e as bolhas que sobem por cima do tabuleiro.
import { REACOES, type BolhaReacao } from './reacoes';

export function BarraReacoes({ onReagir, espera }: { onReagir: (id: string) => void; espera: boolean }) {
  return (
    <div class="on-reacoes" role="group" aria-label="Reações rápidas">
      {REACOES.map((r) => (
        <button key={r.id} type="button" class="on-reacoes__b" disabled={espera} aria-label={`Reagir: ${r.texto}`} title={r.texto} onClick={() => onReagir(r.id)}>
          <span aria-hidden="true">{r.emoji}</span>
        </button>
      ))}
    </div>
  );
}

/** Bolhas por cima do tabuleiro: a sua sobe de baixo, a do adversário aparece no alto. */
export function BolhasReacao({ bolhas }: { bolhas: readonly BolhaReacao[] }) {
  return (
    <div class="on-bolhas" aria-hidden="true">
      {bolhas.map((b) => (
        <span key={b.n} class={`on-bolha${b.meu ? ' on-bolha--meu' : ''}`} style={{ left: `${b.x}%` }}>
          <span class="on-bolha__emoji">{b.emoji}</span>
          <span class="on-bolha__txt">{b.texto}</span>
        </span>
      ))}
    </div>
  );
}
