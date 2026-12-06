import { useEffect, useState } from 'preact/hooks';
import { Board, Button, Card, EmptyState } from '../../ui';
import { onlineConfigurado } from '../../online/api';
import { formatarRelogio } from '../../online/state';
import { rotuloRitmo } from '../../online/protocol';
import { social, SocialError } from '../../social/api';
import type { EstadoAssistir } from '../../social/protocol';
import { ASSISTIR_POLL_MS, AVISO_ATRASO, erroAssistir, relogioAssistir, textoResultado } from '../../social/atividade';
import { useLocation } from '../../app/router';
import './social.css';

const voltar = () => { location.hash = '#/amigos'; };

/** Tela "Assistindo": tabuleiro só de leitura, sem chat, sem motor/dicas (fair play). Polling a cada ~3 s. */
export default function Assistir() {
  const { query } = useLocation();
  const jogoId = query.j ?? '';
  const [est, setEst] = useState<EstadoAssistir | null>(null);
  const [recebido, setRecebido] = useState(0);
  const [erro, setErro] = useState('');
  const [fatal, setFatal] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!jogoId || !onlineConfigurado()) { setFatal(true); return; }
    let vivo = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const buscar = async () => {
      try {
        const e = await social.assistir(jogoId);
        if (!vivo) return;
        setEst(e); setRecebido(Date.now()); setErro('');
        if (e.fim) return; // terminou: resultado completo, não precisa mais atualizar
      } catch (x) {
        if (!vivo) return;
        const st = x instanceof SocialError ? x.status : 0;
        if (st === 404 || st === 401 || st === 403) { setFatal(true); setErro(erroAssistir(404)); return; }
        setErro(erroAssistir(st));
      }
      t = setTimeout(() => void buscar(), ASSISTIR_POLL_MS);
    };
    void buscar();
    return () => { vivo = false; if (t) clearTimeout(t); };
  }, [jogoId]);

  // relógio aproximado: redesenha 1x por segundo enquanto a partida corre
  useEffect(() => {
    if (!est || est.fim) return;
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, [est?.fim, est?.jogoId]);

  if (fatal && !est) {
    return (
      <div class="so">
        <h1 class="so__h1">Assistindo</h1>
        <EmptyState title="Partida indisponível" text={erro || erroAssistir(404)} action={<Button onClick={voltar}>Voltar</Button>} />
      </div>
    );
  }
  if (!est) return <div class="so"><h1 class="so__h1">Assistindo</h1><p class="so__note">Carregando a partida...</p><Button variant="secondary" onClick={voltar}>Voltar</Button></div>;

  const rel = relogioAssistir(est, recebido, Date.now());
  const ult = est.ultimo ? ([est.ultimo.slice(0, 2), est.ultimo.slice(2, 4)] as [string, string]) : undefined;
  const linha = (cor: 'b' | 'p') => (
    <div class="so__row" style={{ justifyContent: 'space-between' }}>
      <b>{cor === 'b' ? est.brancas : est.pretas} {cor === 'b' ? '(brancas)' : '(pretas)'}</b>
      <span aria-label="Relógio aproximado">{formatarRelogio(rel[cor])}</span>
    </div>
  );
  return (
    <div class="so">
      <div class="so__row" style={{ justifyContent: 'space-between' }}>
        <h1 class="so__h1">Assistindo</h1>
        <Button size="sm" variant="secondary" onClick={voltar}>Voltar</Button>
      </div>
      <p class="so__note">{est.fim ? `Partida terminada · ${rotuloRitmo(est.ritmo)}` : `${AVISO_ATRASO} · ${rotuloRitmo(est.ritmo)}`}</p>
      {erro && <p class="so__error" role="status">{erro}</p>}
      {linha('p')}
      <Board fen={est.fen} orientation="white" lastMove={ult} label="Partida de um amigo (só leitura)" />
      {linha('b')}
      {est.fim && <Card title="Resultado"><p>{est.fim.resultado} · {textoResultado(est.fim)}</p></Card>}
    </div>
  );
}
