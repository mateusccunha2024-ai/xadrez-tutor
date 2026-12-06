import { useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { api, lerConta } from '../online/api';
import { useLocation } from './router';
import { ativarPush, devePerguntar, pushNativo, salvarEstado } from '../platform/push';

/** Servidor de push com a conta salva neste aparelho. */
export const pushServidor = {
  registrar: async (t: string) => { const c = lerConta(); if (c) await api.registrarPush(c.token, t); },
  remover: async (t: string) => { const c = lerConta(); if (c) await api.removerPush(c.token, t); },
};

/** Cartão "Permitir notificações?": uma vez só, ao criar a conta online ou abrir Amigos. */
export function PushPrompt() {
  const { path } = useLocation();
  const [fechado, setFechado] = useState(false);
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
