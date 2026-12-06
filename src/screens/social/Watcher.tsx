import { useEffect, useRef, useState } from 'preact/hooks';
import { Toast } from '../../ui';
import { lerConta, onlineConfigurado } from '../../online/api';
import { somRecebido } from '../../platform/sound';
import { social } from '../../social/api';
import { lerIdade, resumoMsg, totalNaoLidas } from '../../social/state';

/** Aviso local de mensagem nova com o app aberto (sem push com o app fechado). Só consulta se a conta e a idade já existem. */
export function SocialWatcher() {
  const [aviso, setAviso] = useState('');
  const antes = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (!onlineConfigurado()) return;
    let vivo = true;
    const checar = async () => {
      if (!lerConta() || lerIdade() === null || location.hash.startsWith('#/amigos?c=')) return;
      try {
        const { conversas } = await social.conversas();
        if (!vivo) return;
        const mapa = new Map(conversas.map((c) => [c.id, c.naoLidas]));
        const prev = antes.current;
        antes.current = mapa;
        if (!prev) return;
        const nova = conversas.find((c) => c.naoLidas > (prev.get(c.id) ?? 0));
        if (nova && totalNaoLidas(conversas) > 0) {
          const txt = `${nova.ultima?.apelido ?? 'Amigo'}: ${resumoMsg(nova.ultima)}`;
          setAviso(txt);
          somRecebido();
          if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Xadrez Tutor', { body: txt });
        }
      } catch { /* sem rede: tenta depois */ }
    };
    const t = setInterval(() => void checar(), 20000);
    void checar();
    return () => { vivo = false; clearInterval(t); };
  }, []);
  if (!aviso) return null;
  return <Toast message={`Nova mensagem · ${aviso}`} autoCloseMs={6000} onClose={() => setAviso('')} />;
}
