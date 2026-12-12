// Escola › Meu progresso: os cartões de acompanhamento, agrupados em seções que abrem e fecham.
import type { ComponentChildren } from 'preact';
import { BauDiario, PainelMissoes } from '../jornada';
import EscolaEvolucao from './EscolaEvolucao';
import * as X from './EscolaExtras';

function Secao({ titulo, aberta, children }: { titulo: string; aberta?: boolean; children: ComponentChildren }) {
  return (
    <details class="progresso-sec card" open={aberta}>
      <summary class="progresso-sec__h">{titulo}</summary>
      <div class="stack">{children}</div>
    </details>
  );
}

export default function EscolaProgresso() {
  return (
    <div class="stack">
      <Secao titulo="Mapa de temas" aberta>
        <X.MapaTemas />
      </Secao>
      <Secao titulo="Esta semana">
        <X.ResumoSemana />
        <X.FocoSemana />
        <X.MetaSemana />
      </Secao>
      <Secao titulo="Treino rápido">
        <X.FlashAbertura />
        <X.LembraIdeia />
      </Secao>
      <Secao titulo="Sua evolução">
        <X.Conquistas />
        <X.Estilo />
        <X.MeuMotivo />
        <EscolaEvolucao />
        <X.Calendario />
      </Secao>
      <Secao titulo="Meu caderno">
        <X.Caderno />
      </Secao>
      <Secao titulo="Baú e missões">
        <BauDiario />
        <PainelMissoes />
      </Secao>
    </div>
  );
}
