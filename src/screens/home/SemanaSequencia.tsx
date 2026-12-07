// Semana da sequência: 7 bolinhas (seg→dom). Feito = chama, congelado = gelo (saída gentil), hoje = contorno pulsando.
import { Icone } from '../../ui';
import type { DiaSemana, EstadoDia } from '../../progress/habit';

const NOMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const ROTULO: Record<EstadoDia, string> = {
  feito: 'meta cumprida',
  congelado: 'congelado, a sequência foi protegida',
  perdido: 'sem treino',
  hoje: 'hoje, ainda falta treinar',
  futuro: 'ainda não chegou',
};

export function SemanaSequencia({ dias }: { dias: DiaSemana[] }) {
  if (dias.length !== 7) return null;
  const temCongelado = dias.some((d) => d.estado === 'congelado');
  return (
    <div class="semana">
      <ul class="semana__lista" aria-label="Sua semana de treino">
        {dias.map((d, i) => (
          <li key={d.dia} class={`semana__dia semana__dia--${d.estado}`} aria-label={`${NOMES[i]}: ${ROTULO[d.estado]}`}>
            <span class="semana__bola" aria-hidden="true">
              {d.estado === 'feito' ? <Icone de="flame" size={16} /> : d.estado === 'congelado' ? <span class="semana__floco">❄</span> : null}
            </span>
            <span class="semana__letra" aria-hidden="true">{d.letra}</span>
            {d.estado === 'congelado' && <span class="sr-only">congelado</span>}
          </li>
        ))}
      </ul>
      {temCongelado && <p class="semana__gentil">Um dia congelado protegeu sua sequência.</p>}
    </div>
  );
}
