import { registrar } from '../../platform/sino';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Toast } from '../../ui';
import { lerConta, onlineConfigurado } from '../../online/api';
import { somRecebido } from '../../platform/sound';
import { avisar } from '../../platform/avisos';
import { conversasRecentes, social } from '../../social/api';
import { repetirVisivel } from '../../platform/intervalo';
import type { ResumoConversa } from '../../social/protocol';
import { lerIdade, resumoMsg } from '../../social/state';
import { contarNaoLidas, publicarPendentes } from '../../social/pendentes';
import { anotarConversas, juntarPopup, previaPopup, type Popup } from '../../social/popup';
import { lerTela, mensagemLiberada } from '../../platform/tela';
import { vibrar } from '../../platform/vibrar';
import { MsgPopup } from './MsgPopup';

/** Conversas com mensagem nova desde a última olhada (do outro, não minhas). */
export function conversasNovas(prev: Map<string, number>, agora: ResumoConversa[], meuId?: string): ResumoConversa[] {
  return agora.filter((c) => c.naoLidas > (prev.get(c.id) ?? 0) && !!c.ultima && c.ultima.de !== meuId);
}
/** Ids que apareceram agora e não estavam antes (pedidos recebidos, amigos novos). */
export function idsNovos(prev: Set<string>, agora: string[]): string[] {
  return agora.filter((id) => !prev.has(id));
}

/**
 * Com o app aberto (inclusive em segundo plano): avisa de mensagem, desafio, pedido de amizade e amizade aceita.
 * Na tela: popup (mensagem) ou toast + som. Fora da tela (app em segundo plano): notificação do Android.
 * Com o app fechado quem avisa é o push do servidor.
 */
/** Intervalo dos vigias de conversa com o app na tela. */
export const VIGIA_MS = 10_000;

export function SocialWatcher() {
  const [aviso, setAviso] = useState('');
  const [popup, setPopup] = useState<Popup | null>(null);
  const antes = useRef<Map<string, number> | null>(null);
  const pedidos = useRef<Set<string> | null>(null);
  const amigos = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!onlineConfigurado()) return;
    let vivo = true;
    const mostrar = (titulo: string, corpo: string, dados: Record<string, string>) => {
      if (document.hidden) { void avisar(titulo, corpo, dados); return; }
      setAviso(`${titulo} · ${corpo}`);
      somRecebido();
    };
    const checarConversas = async () => {
      const conta = lerConta();
      if (!conta || lerIdade() === null) return;
      try {
        const { conversas } = await conversasRecentes(VIGIA_MS - 1000);
        if (!vivo) return;
        const prev = antes.current;
        antes.current = new Map(conversas.map((c) => [c.id, c.naoLidas]));
        publicarPendentes({ mensagens: contarNaoLidas(conversas) });
        const aberta = /^#\/amigos\?c=([a-f0-9]+)/.exec(location.hash)?.[1];
        anotarConversas(conversas, conta.id, document.hidden ? undefined : aberta);
        if (!prev) return;
        setPopup((p) => (p && p.conversa === aberta ? null : p));
        for (const c of conversasNovas(prev, conversas, conta.id)) {
          if (c.id === aberta && !document.hidden) continue; // o chat aberto já mostra
          const m = c.ultima!;
          const quem = m.apelido || 'Amigo';
          if (m.tipo === 'desafio' && m.desafio) {
            if (!document.hidden) continue; // na tela o pop-up de desafio já aparece
            mostrar(`${quem} te desafiou!`, 'Toque para aceitar ou recusar.',
              { tipo: 'desafio', conversa: c.id, codigo: m.desafio.codigo, ritmo: m.desafio.ritmo, valendo: m.desafio.valendo ? '1' : '0', apelido: quem });
          } else {
            if (document.hidden) { mostrar(c.tipo === 'grupo' && c.nome ? `${quem} em ${c.nome}` : quem, resumoMsg(m), { tipo: 'msg', conversa: c.id }); continue; }
            somRecebido();
            const t = lerTela();
            if (mensagemLiberada('vibrarMsg', t)) vibrar();
            if (mensagemLiberada('popupMsg', t)) {
              const novo: Popup = { conversa: c.id, quem, grupo: c.tipo === 'grupo' ? c.nome : undefined, previa: previaPopup(m), de: m.de, total: c.naoLidas - (prev.get(c.id) ?? 0) };
              setPopup((p) => juntarPopup(p, novo));
            }
          }
        }
      } catch { /* sem rede: tenta depois */ }
    };
    const checarAmizades = async () => {
      if (!lerConta() || lerIdade() === null) return;
      try {
        const e = await social.estadoLeve();
        if (!vivo) return;
        const rec = e.recebidos.map((p) => p.id);
        publicarPendentes({ pedidos: rec.length });
        const ami = e.amigos.map((a) => a.id);
        for (const p of e.recebidos) registrar({ id: `pedido:${p.id}`, v: (p as { em?: number }).em, titulo: 'Pedido de amizade', corpo: `${p.apelido} quer ser seu amigo`, rota: '#/amigos' });
        if (pedidos.current) for (const id of idsNovos(pedidos.current, rec)) {
          const p = e.recebidos.find((x) => x.id === id)!;
          mostrar('Pedido de amizade', `${p.apelido} quer ser seu amigo`, { tipo: 'pedido' });
        }
        if (amigos.current) for (const id of idsNovos(amigos.current, ami)) {
          const a = e.amigos.find((x) => x.id === id)!;
          mostrar('Nova amizade', `${a.apelido} agora é seu amigo`, { tipo: 'amizade' });
          registrar({ id: `amizade:${id}`, v: Date.now(), titulo: 'Nova amizade', corpo: `${a.apelido} agora é seu amigo`, rota: '#/amigos' });
        }
        pedidos.current = new Set(rec);
        amigos.current = new Set(ami);
      } catch { /* sem rede: tenta depois */ }
    };
    // na tela: a cada 10 s (o vigia de desafio usa a mesma resposta); em segundo plano: 1 min (o push e o serviço de avisos cobrem)
    const p1 = repetirVisivel(() => void checarConversas(), VIGIA_MS, 60_000);
    const p2 = repetirVisivel(() => void checarAmizades(), 30_000, 120_000);
    void checarConversas();
    void checarAmizades();
    return () => { vivo = false; p1(); p2(); };
  }, []);
  return (
    <>
      {popup && <MsgPopup popup={popup} onFechar={() => setPopup(null)} />}
      {aviso && <Toast message={aviso} autoCloseMs={6000} onClose={() => setAviso('')} />}
    </>
  );
}
