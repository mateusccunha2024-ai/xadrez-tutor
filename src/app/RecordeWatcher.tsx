// Ciclo de retenção 1: avisa quando o aluno bate o próprio recorde de XP num dia (1 vez por dia).
import { useEffect, useState } from 'preact/hooks';
import { Toast } from '../ui';
import { escutarJornada } from '../progress/jornadaServico';
import { diaLocal } from '../progress/jornada';
import { RECORDE_KEY, checarRecorde, lerRecorde } from '../progress/recordeDia';

export function RecordeWatcher() {
  const [msg, setMsg] = useState('');
  useEffect(() => escutarJornada((e) => {
    try {
      const dia = diaLocal(new Date());
      if (e.estado.dia !== dia) return;
      const r = checarRecorde(lerRecorde(localStorage), dia, e.estado.xpHoje);
      localStorage.setItem(RECORDE_KEY, JSON.stringify(r.estado));
      if (r.anterior !== null) setMsg(`Novo recorde pessoal: ${e.estado.xpHoje} XP hoje! Seu melhor dia era ${r.anterior} XP.`);
    } catch { /* sem armazenamento */ }
  }), []);
  return msg ? <Toast message={msg} onClose={() => setMsg('')} /> : null;
}
