// Perguntas prontas ao Clever Hans na partida contra o bot. Só botões fixos (sem texto livre: vale para menores).
// Ameaça e plano tentam o professor com IA do servidor (até 7 s); sem servidor ou com falha, respondem offline.
import { useState } from 'preact/hooks';
import type { Color } from 'chess.js';
import { PERGUNTAS, respostaAmeaca, respostaPlano, respostaPorque, type Pergunta } from '../../coach/perguntas';
import type { CoachMessage, Seta } from '../../coach/types';
import type { CoachIntencao } from '../../coachclient';
import { getCoachClient } from '../../platform/coach';

const INTENCAO: Partial<Record<Pergunta, CoachIntencao>> = { ameaca: 'qual_ameaca', plano: 'plano' };
const ESPERA_IA_MS = 7000;

async function perguntarIa(p: Pergunta, fen: string): Promise<CoachMessage | null> {
  const intencao = INTENCAO[p];
  const c = intencao ? getCoachClient() : null;
  if (!c || !intencao) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tempo = new Promise<null>((res) => { timer = setTimeout(() => res(null), ESPERA_IA_MS); });
  try {
    const r = await Promise.race([c.coach({ contexto: 'jogo-contra-bot', fen, pergunta: { intencao } }), tempo]);
    if (!r) return null;
    return { fala: r.fala, setas: r.setas.slice(0, 3).map((s): Seta => ({ de: s.de as Seta['de'], para: s.para as Seta['para'], cor: 'azul' })) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface PerguntasHansProps {
  fen: string;
  aluno: Color;
  /** Último lance do adversário: posição antes dele e o lance em UCI. */
  ultimoAdv: { antes: string; uci: string } | null;
  desligado?: boolean;
  /** Já usou ajuda nesta partida (para não repetir o aviso). */
  jaUsouAjuda: boolean;
  onResposta: (m: CoachMessage) => void;
  /** Cada pergunta conta como dica: a partida deixa de valer rating. */
  onAjuda: () => void;
  onPensando: (sim: boolean) => void;
}

export function PerguntasHans({ fen, aluno, ultimoAdv, desligado, jaUsouAjuda, onResposta, onAjuda, onPensando }: PerguntasHansProps) {
  const [ocupado, setOcupado] = useState(false);

  async function perguntar(p: Pergunta) {
    if (ocupado) return;
    setOcupado(true);
    onPensando(true);
    try {
      onAjuda();
      let m = await perguntarIa(p, fen);
      if (!m) {
        m = p === 'ameaca' ? respostaAmeaca(fen, aluno)
          : p === 'plano' ? respostaPlano(fen, aluno)
          : ultimoAdv ? respostaPorque(ultimoAdv.antes, ultimoAdv.uci, aluno)
          : { fala: 'O adversário ainda não jogou nesta partida.' };
      }
      onResposta(m);
    } finally {
      setOcupado(false);
      onPensando(false);
    }
  }

  return (
    <div class="perguntas-hans" role="group" aria-label="Perguntar ao Clever Hans">
      {PERGUNTAS.map((q) => (
        <button key={q.id} type="button" class="chipbtn" disabled={desligado || ocupado || (q.id === 'porque' && !ultimoAdv)} onClick={() => void perguntar(q.id)}>
          {q.label}
        </button>
      ))}
      {!jaUsouAjuda && <p class="muted perguntas-hans__aviso">Perguntar conta como dica: a partida deixa de valer rating.</p>}
    </div>
  );
}
