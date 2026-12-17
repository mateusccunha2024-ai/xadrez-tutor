// "Comprar Fragmentos": pacotes consumíveis pela Google Play. Só no Android, com conta e 13+. Preço em R$ vem da Play.
// Nada aleatório e nenhuma urgência: preço fixo, sem contagem regressiva, sem "últimas unidades".
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, dispararConfete } from '../../ui';
import { lerConta } from '../../online/api';
import { precosMoedas } from '../../platform/billing';
import { PACOTES_PADRAO, TEXTO_BLOQUEIO, bloqueioAtual, comprarMoedasReal, lerPendentes, reenviarPendentesAoAbrir } from '../../online/moedas';
import type { PacoteSrv } from '../../online/economia';

const PADRAO: PacoteSrv[] = PACOTES_PADRAO.map((id) => ({ productId: id, nome: `${id.replace('moedas_', '')} Fragmentos`, moedas: Number(id.replace('moedas_', '')) || 0 }));
const fmt = (n: number) => n.toLocaleString('pt-BR');

export default function CompraMoedas({ pacotes }: { pacotes: PacoteSrv[] | null }) {
  const bloqueio = bloqueioAtual();
  const lista = pacotes && pacotes.length ? pacotes : PADRAO;
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [msg, setMsgRaw] = useState('');
  const [pend, setPend] = useState(() => lerPendentes(undefined, lerConta()?.id ?? null).length);
  const n = useRef(0);
  const vivo = useRef(true);
  const setMsg = (t: string) => setMsgRaw(t + (n.current++ % 2 ? '​' : '')); // texto igual de novo ainda é anunciado

  useEffect(() => {
    vivo.current = true;
    if (!bloqueio) {
      void precosMoedas(lista.map((p) => p.productId)).then((p) => { if (vivo.current) setPrecos(p); });
      void reenviarPendentesAoAbrir().then(() => { if (vivo.current) setPend(lerPendentes(undefined, lerConta()?.id ?? null).length); });
    }
    return () => { vivo.current = false; };
  }, [bloqueio]);

  const comprar = async (p: PacoteSrv, el: HTMLElement) => {
    if (ocupado) return;
    setOcupado(p.productId);
    try {
      const r = await comprarMoedasReal(p.productId);
      if (!vivo.current) return;
      setMsg(r.message);
      if (r.ok && r.moedas) dispararConfete({ origem: el, quantidade: 14 });
    } catch { if (vivo.current) setMsg('Não foi possível concluir a compra agora. Se você foi cobrado, os Fragmentos chegam sozinhos.'); }
    finally { if (vivo.current) { setOcupado(null); setPend(lerPendentes(undefined, lerConta()?.id ?? null).length); } }
  };
  const tentarAgora = async () => {
    setOcupado('pend');
    try {
      await reenviarPendentesAoAbrir();
      const resta = lerPendentes(undefined, lerConta()?.id ?? null).length;
      if (vivo.current) setMsg(resta ? 'Ainda não deu. Tentamos de novo daqui a pouco.' : 'Tudo certo: os Fragmentos foram creditados.');
    } catch { if (vivo.current) setMsg('Não deu para tentar agora. Tentamos de novo daqui a pouco.'); }
    finally { if (vivo.current) { setOcupado(null); setPend(lerPendentes(undefined, lerConta()?.id ?? null).length); } }
  };

  return (
    <section class="lj-sec" aria-labelledby="lj-moedas-t">
      <h2 id="lj-moedas-t" class="hub-sec__h">Comprar Fragmentos</h2>
      {bloqueio ? (
        <p class="lj-nota" data-bloqueio={bloqueio}>
          {TEXTO_BLOQUEIO[bloqueio]}
          {bloqueio === 'idade' && <> <a href="#/amigos">Ir para Amigos</a></>}
          {bloqueio === 'sem-conta' && <> <a href="#/profile">Ir para o Perfil</a></>}
        </p>
      ) : (
        <>
          <p class="lj-nota">Fragmentos são a moeda da Loja: pacotes de preço fixo, pagos pela Google Play. Compram qualquer item da Loja do jogo, mas não vão para outros jogadores nem abrem baús. Gold vem de graça nas missões e no baú diário.</p>
          {pend > 0 && (
            <p class="lj-nota lj-nota--aviso" role="status">
              Uma compra sua ainda não foi creditada. Ela não se perde: reenviamos sozinhos.{' '}
              <button type="button" class="jx-link lj-link" disabled={!!ocupado} onClick={() => void tentarAgora()}>Tentar agora</button>
            </p>
          )}
          <ul class="lj-pacotes">
            {lista.map((p) => {
              const preco = precos[p.productId];
              return (
                <li key={p.productId} class="lj-pacote">
                  <span class="lj-pacote__n">{fmt(p.moedas)} Fragmentos</span>
                  <span class="lj-pacote__p">{preco ?? 'Preço indisponível'}</span>
                  <Button size="sm" disabled={!preco || !!ocupado} aria-label={`Comprar ${fmt(p.moedas)} Fragmentos${preco ? ` por ${preco}` : ''}`} onClick={(e) => void comprar(p, e.currentTarget as HTMLElement)}>
                    {ocupado === p.productId ? 'Abrindo a Play…' : 'Comprar'}
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div class="sr-only" role="status" aria-live="polite">{msg}</div>
      {msg && <p class="lj-nota" aria-hidden="true">{msg}</p>}
    </section>
  );
}
