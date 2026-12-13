import { useEffect, useState } from 'preact/hooks';
import { api, lerConta } from '../online/api';
import { registrar } from '../platform/sino';
import { textoBanimento } from '../../server/src/social/banimento';
import { Modal } from '../ui/Modal';

const INTERVALO_MS = 5 * 60_000;
const NOME_BAU = { madeira: 'Baú de Madeira', real: 'Baú Real' } as const;

/** Recados da administração sobre a conta: banimento (motivo e prazo) e baús de presente. */
export function ContaWatcher() {
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    let ultimo = 0;
    let visto = '';
    const checar = async () => {
      const conta = lerConta();
      if (!conta || Date.now() - ultimo < INTERVALO_MS) return;
      ultimo = Date.now();
      try {
        const me = await api.me(conta.token);
        if (me.presente) registrar({ id: 'bau-equipe', v: me.presente.em, titulo: 'Você recebeu um baú da equipe', corpo: `${me.presente.qtd}× ${NOME_BAU[me.presente.bau]}`, rota: '#/colecao' });
        if (me.suspensao) {
          const texto = textoBanimento(me.suspensao);
          registrar({ id: 'banimento', v: texto, titulo: 'Conta banida', corpo: texto });
          if (visto !== texto) { visto = texto; setAviso(texto); }
        }
      } catch { /* sem rede: tenta na próxima */ }
    };
    void checar();
    const vis = () => { if (document.visibilityState === 'visible') void checar(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);
  if (!aviso) return null;
  return <Modal title="Conta banida" onClose={() => setAviso(null)} actions={<button type="button" class="btn" onClick={() => setAviso(null)}>Entendi</button>}><p>{aviso}</p></Modal>;
}
