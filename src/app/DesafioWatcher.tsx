import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { api, lerConta, onlineConfigurado } from '../online/api';
import { conversasRecentes, social } from '../social/api';
import { repetirVisivel } from '../platform/intervalo';
import { VIGIA_MS } from '../screens/social/Watcher';
import { lerIdade, lerPendentes, removerPendente } from '../social/state';
// a tela Online só baixa quando uma partida abre de fato
const abrirPartidaOnline = (id: string, ritmo: string, valendo?: boolean) => void import('../screens/online').then((m) => m.abrirPartidaOnline(id, ritmo, valendo));
import { EVENTO_DESAFIO_PUSH, EVENTO_VEZ_PUSH } from '../platform/push';

type Convite = { codigo: string; ritmo: string; valendo: boolean; apelido: string };
const VISTOS = 'xt.desafios.vistos';
const vistos = (): string[] => { try { return JSON.parse(localStorage.getItem(VISTOS) || '[]') as string[]; } catch { return []; } };
const marcar = (c: string) => { try { localStorage.setItem(VISTOS, JSON.stringify([...vistos(), c].slice(-50))); } catch { /* cheio */ } };

/**
 * Desafios entre amigos com o app aberto:
 * - quem enviou fica conferindo; quando o amigo aceita, cai direto no tabuleiro;
 * - quem recebe vê um pop-up com Aceitar / Recusar.
 */
export function DesafioWatcher() {
  const [convite, setConvite] = useState<Convite | null>(null);
  const [erro, setErro] = useState('');
  const aberto = useRef(false);
  aberto.current = !!convite;

  useEffect(() => {
    if (!onlineConfigurado()) return;
    let vivo = true;
    const enviados = async () => {
      const conta = lerConta();
      if (!conta) return;
      for (const d of lerPendentes()) {
        try {
          const s = await api.statusDesafio(conta.token, d.codigo);
          if (!vivo) return;
          if (s.pronto && s.jogoId) { removerPendente(d.codigo); abrirPartidaOnline(s.jogoId, d.ritmo, s.valendo ?? d.valendo); return; }
        } catch (x) { if ((x as { status?: number }).status === 404) removerPendente(d.codigo); }
      }
    };
    const recebidos = async () => {
      const conta = lerConta();
      if (!conta || lerIdade() === null || aberto.current) return;
      try {
        const { conversas } = await conversasRecentes(VIGIA_MS - 1000); // mesma resposta do vigia de mensagens
        if (!vivo) return;
        const ja = vistos();
        const agora = Date.now();
        for (const c of conversas) {
          const m = c.ultima;
          if (m?.tipo === 'desafio' && m.desafio && m.de && m.de !== conta.id && agora - m.em < 10 * 60_000 && !ja.includes(m.desafio.codigo)) {
            setConvite({ ...m.desafio, apelido: m.apelido });
            return;
          }
        }
      } catch { /* sem rede: tenta depois */ }
    };
    const onPush = (e: Event) => { const d = (e as CustomEvent<Convite>).detail; if (d?.codigo && !vistos().includes(d.codigo)) setConvite(d); };
    window.addEventListener(EVENTO_DESAFIO_PUSH, onPush);
    const onVez = (e: Event) => { const d = (e as CustomEvent<{ jogoId: string; ritmo: string }>).detail; if (d?.jogoId) abrirPartidaOnline(d.jogoId, d.ritmo); };
    window.addEventListener(EVENTO_VEZ_PUSH, onVez);
    // desafio que eu mandei: 3 s na tela, 15 s fora. Desafio recebido: só na tela (fora dela o vigia de mensagens avisa).
    const p1 = repetirVisivel(() => void enviados(), 3000, 15_000);
    const p2 = repetirVisivel(() => void recebidos(), VIGIA_MS, 0);
    void recebidos();
    return () => { vivo = false; window.removeEventListener(EVENTO_DESAFIO_PUSH, onPush); window.removeEventListener(EVENTO_VEZ_PUSH, onVez); p1(); p2(); };
  }, []);

  if (!convite) return null;
  const fechar = () => { marcar(convite.codigo); setConvite(null); setErro(''); };
  async function aceitar() {
    const c = convite!;
    try {
      const r = await social.aceitarDesafio(c.codigo);
      fechar();
      abrirPartidaOnline(r.jogoId, c.ritmo, r.valendo ?? c.valendo);
    } catch { setErro('Esse desafio não está mais valendo.'); }
  }
  return (
    <Modal title="Desafio recebido!" onClose={fechar}
      actions={<><Button variant="secondary" onClick={fechar}>Recusar</Button><Button onClick={() => void aceitar()}>Aceitar</Button></>}>
      <p><b>{convite.apelido}</b> te desafiou para uma partida de <b>{convite.ritmo}</b>{convite.valendo ? ' valendo rating' : ' amistosa'}.</p>
      {erro && <p role="alert" style={{ color: 'var(--danger)' }}>{erro}</p>}
    </Modal>
  );
}
