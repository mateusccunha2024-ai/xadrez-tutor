import { useState } from 'preact/hooks';
import { CALCULO, NIVEIS } from '../../content/escola';
import { Card } from '../../ui';
import Calculo from './EscolaCalculo';
import { kv } from './logic';
import { registrarAcao } from '../../progress/jornadaServico';
import { calculoComoExercicio } from './escolaVisual';
import { loadMetodo, registrarResultado, saveMetodo } from './escolaMetodoDados';

/** Todas as lições de cálculo e visualização, agrupadas por nível. */
export default function CalculoTodos() {
  const [feitos, setFeitos] = useState<Record<string, boolean>>({});
  return (
    <div class="curr">
      <p class="muted">Os lances aparecem um a um. Depois as peças somem e você responde só pela memória. Treina o cálculo sem mexer as peças.</p>
      {NIVEIS.map((n) => {
        const ls = CALCULO.filter((c) => c.nivel === n.n);
        if (!ls.length) return null;
        return (
          <Card key={n.id} title={`Nível ${n.n} · ${n.nome}`}>
            {ls.map((c) => (
              <Calculo key={c.id} licao={c} onFeito={(ok) => {
                setFeitos((f) => ({ ...f, [c.id]: ok }));
                registrarAcao('exercicio', ok);
                const s = kv();
                saveMetodo(s, registrarResultado(loadMetodo(s), calculoComoExercicio(c), ok, Date.now()));
              }} />
            ))}
          </Card>
        );
      })}
      <p class="muted">Acertos nesta sessão: {Object.values(feitos).filter(Boolean).length}/{CALCULO.length}</p>
    </div>
  );
}
