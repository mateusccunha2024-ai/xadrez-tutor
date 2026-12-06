import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { api, lerConta } from '../online/api';
import { useLocation } from './router';
import {
  abrirAjustesNotificacao, adiarAviso, ativarPush, deveAvisarNotificacao, devePerguntar, lerSoneca, notificacoesAtivas, notificacoesSuportadas,
  pedirNotificacoes, pushNativo, salvarEstado, type NotifEstado,
} from '../platform/push';

/** Servidor de push com a conta salva neste aparelho. */
export const pushServidor = {
  registrar: async (t: string) => { const c = lerConta(); if (!c) throw new Error('sem conta online'); await api.registrarPush(c.token, t); },
  remover: async (t: string) => { const c = lerConta(); if (c) await api.removerPush(c.token, t); },
};

/** Cartão "Permitir notificações?": uma vez só, ao criar a conta online ou abrir Amigos. */
export function PushPrompt() {
  const { path } = useLocation();
  const [fechado, setFechado] = useState(false);
  const velho = !fechado && (path === '/amigos' || path === '/online') && devePerguntar(pushNativo(), !!lerConta());
  if (!velho) return <AvisoNotificacoes />;
  if (fechado || (path !== '/amigos' && path !== '/online')) return null;
  if (!devePerguntar(pushNativo(), !!lerConta())) return null;
  const fim = () => { salvarEstado({ perguntou: true }); setFechado(true); };
  return (
    <Modal title="Permitir notificações?" onClose={fim}
      actions={<><Button variant="secondary" onClick={fim}>Agora não</Button><Button onClick={() => { fim(); void ativarPush(pushServidor); }}>Permitir</Button></>}>
      <p>Avisamos quando um amigo mandar mensagem, te desafiar ou pedir amizade, mesmo com o app fechado.</p>
    </Modal>
  );
}

/** Ao abrir o app ou voltar a ele: se as notificações estão desligadas, convida a ligar (soneca de 24 h em "Agora não"). */
function AvisoNotificacoes() {
  const [estado, setEstado] = useState<NotifEstado | null>(null);
  const [dica, setDica] = useState('');
  useEffect(() => {
    let vivo = true;
    const checar = async () => {
      if (document.visibilityState === 'hidden' || !pushNativo() || !notificacoesSuportadas()) return; // só no app Android (no navegador não há push)
      const e = await notificacoesAtivas();
      if (vivo) setEstado(deveAvisarNotificacao(e, lerSoneca()) ? e : null);
    };
    void checar();
    document.addEventListener('visibilitychange', checar);
    return () => { vivo = false; document.removeEventListener('visibilitychange', checar); };
  }, []);
  if (!estado) return null;
  const agoraNao = () => { adiarAviso(); setEstado(null); };
  async function permitir() {
    if (estado === 'nao') {
      // negada de vez: o sistema não pergunta mais, só os ajustes resolvem
      if (!(await abrirAjustesNotificacao())) setDica('Abra Ajustes > Apps > Metchess > Notificações e ligue.');
      else setEstado(null);
      return;
    }
    const r = await pedirNotificacoes();
    if (r === 'sim') { setEstado(null); if (lerConta()) void ativarPush(pushServidor); }
    else if (r === 'nao') setEstado('nao');
  }
  return (
    <Modal title="Notificações" onClose={agoraNao}
      actions={<><Button variant="secondary" onClick={agoraNao}>Agora não</Button><Button onClick={() => void permitir()}>{estado === 'nao' ? 'Abrir ajustes' : 'Permitir'}</Button></>}>
      <p>Ative as notificações para saber de desafios e mensagens</p>
      {dica && <p role="status">{dica}</p>}
    </Modal>
  );
}
