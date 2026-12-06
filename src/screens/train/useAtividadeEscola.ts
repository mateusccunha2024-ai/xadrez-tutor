import { useEffect } from 'preact/hooks';
import { lerConta, onlineConfigurado } from '../../online/api';
import { social } from '../../social/api';
import { ATIVIDADE_INTERVALO_MS, corpoAtividade, lerOpcaoAtividade } from '../../social/atividade';

/** Sinal leve para os amigos verem "Treinando na Escola": envia já e a cada ~60 s enquanto a tela está aberta. Melhor esforço, sem erro na tela. */
export function useAtividadeEscola(nivel: number | null, licao: string): void {
  useEffect(() => {
    if (nivel === null || !onlineConfigurado() || !lerConta()) return;
    const corpo = corpoAtividade(nivel, licao);
    if (!corpo) return;
    const enviar = () => {
      if (!lerOpcaoAtividade() || (typeof document !== 'undefined' && document.hidden)) return;
      void social.atividade(corpo.nivel, corpo.licao).catch(() => { /* melhor esforço */ });
    };
    enviar();
    const i = setInterval(enviar, ATIVIDADE_INTERVALO_MS);
    return () => clearInterval(i);
  }, [nivel, licao]);
}
