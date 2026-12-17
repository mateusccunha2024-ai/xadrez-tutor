// Linha da recompensa da vitória contra bot, no fim da partida. Só mostra o que o servidor confirmou.
import { useEffect, useState } from 'preact/hooks';
import { EVENTO_RECOMPENSA_BOT } from '../../online/recompensaBot';
import type { RespVitoriaBot } from '../../online/economia';
import { BAUS } from '../../../server/src/economia/skins';

const NOME_FAIXA: Record<RespVitoriaBot['faixa'], string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado', mestre: 'Mestre' };

export function textoRecompensa(r: RespVitoriaBot): string | null {
  if (r.limiteDia && !r.moedas && !r.bau) return r.porDia ? `Você já recebeu as ${r.porDia} recompensas de vitória contra bots de hoje. Amanhã tem mais.` : null;
  const partes = [r.moedas > 0 ? `${r.moedas} moedas` : '', r.bau ? `1 ${BAUS[r.bau]?.nome ?? 'baú'}` : ''].filter(Boolean);
  if (!partes.length) return null;
  return `Vitória contra um bot ${NOME_FAIXA[r.faixa]}: você ganhou ${partes.join(' e ')}.${r.bau ? ' O baú está na sua Coleção.' : ''}`;
}

export default function RecompensaBot() {
  const [r, setR] = useState<RespVitoriaBot | null>(null);
  useEffect(() => {
    const ouvir = (e: Event) => setR((e as CustomEvent<RespVitoriaBot>).detail);
    window.addEventListener(EVENTO_RECOMPENSA_BOT, ouvir);
    return () => window.removeEventListener(EVENTO_RECOMPENSA_BOT, ouvir);
  }, []);
  const texto = r && textoRecompensa(r);
  if (!texto || !r) return null;
  return (
    <p class="play__recompensa" role="status">
      {texto}
      {r.bau && <> <a href="#/colecao">Abrir na Coleção</a></>}
    </p>
  );
}
