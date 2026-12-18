// Gerenciar um anúncio seu no Leilão: mudar o preço ou cancelar (o item volta para a Coleção).
// Aberto ao tocar num anúncio seu, na aba Comprar ou em "Seus anúncios" na aba Vender.
import HistoricoPreco from './HistoricoPreco';
import type { MediaPreco } from '../../online/economia';
import { useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, liquidoVenda, type MeuAnuncioSrv, type RegrasMercado, type RespMercado } from '../../online/economia';
import { NOME_RARIDADE, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import { avisoPrecoBaixo, PRECO_MAX_LEILAO, precoLeilaoValido } from './leilaoTextos';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};

export default function GerenciarAnuncio({ a, regras, media, onClose, onFeito }: {
  a: MeuAnuncioSrv;
  regras: Pick<RegrasMercado, 'taxaPct' | 'taxaAnuncio'>;
  media?: MediaPreco;
  onClose: () => void;
  /** Depois de mudar ou cancelar: a resposta do servidor (null se não mudou nada na posse) e o texto para avisar. */
  onFeito: (r: RespMercado | null, texto: string) => void;
}) {
  const s = skinPorId(a.itemId);
  const [preco, setPreco] = useState(String(a.preco));
  const [ocupado, setOcupado] = useState<'' | 'preco' | 'cancelar'>('');
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [erro, setErro] = useState('');
  if (!s) return null;

  const n = Number(preco);
  const valido = preco.trim() !== '' && precoLeilaoValido(n);
  const mudou = valido && n !== a.preco;
  const aviso = valido ? avisoPrecoBaixo(n, regras) : null;

  const mudar = async () => {
    const token = lerConta()?.token;
    if (!token || !mudou || ocupado) return;
    setOcupado('preco');
    setErro('');
    try {
      await economia.mudarPreco(token, a.id, n);
      onFeito(null, `${s.nome} agora está à venda por ${fmt(n)} Gold. Se vender, você recebe ${fmt(liquidoVenda(n, regras.taxaPct))}.`);
    } catch (e) {
      setErro(e instanceof ApiError && e.codigo ? e.message : 'Não deu para mudar o preço agora. Nada mudou; tente de novo daqui a pouco.');
      setOcupado('');
    }
  };

  const cancelar = async () => {
    const token = lerConta()?.token;
    if (!token || ocupado) return;
    setOcupado('cancelar');
    setErro('');
    try {
      const r = await economia.cancelarAnuncio(token, a.id);
      onFeito(r, r.devolvido === false
        ? `Anúncio de ${s.nome} cancelado. O item volta para a sua Coleção em alguns minutos.`
        : `Anúncio cancelado. ${s.nome} voltou para a sua Coleção.`);
    } catch (e) {
      setErro(e instanceof ApiError && e.codigo ? e.message : 'Não deu para cancelar agora. Tente de novo daqui a pouco.');
      setOcupado('');
      setConfirmarCancelar(false);
    }
  };

  return (
    <Modal title="Seu anúncio" onClose={() => { if (!ocupado) onClose(); }}
      actions={confirmarCancelar
        ? <>
          <Button variant="ghost" disabled={!!ocupado} onClick={() => setConfirmarCancelar(false)}>Voltar</Button>
          <Button disabled={!!ocupado} onClick={() => void cancelar()}>{ocupado === 'cancelar' ? 'Cancelando…' : 'Sim, tirar do Leilão'}</Button>
        </>
        : <>
          <Button variant="ghost" disabled={!!ocupado} onClick={() => setConfirmarCancelar(true)}>Cancelar anúncio</Button>
          <Button disabled={!!ocupado || !mudou} onClick={() => void mudar()}>{ocupado === 'preco' ? 'Mudando…' : 'Mudar preço'}</Button>
        </>}>
      <div class="lj-conf">
        <Amostra s={s} size={96} />
        <p><b>{s.nome}</b> · {NOME_RARIDADE[a.raridade]}</p>
        <p>À venda por <b>{fmt(a.preco)} Gold</b> até {dataHora(a.expira)}.</p>
        {erro && <p class="lj-msg" role="alert">{erro}</p>}
        {confirmarCancelar
          ? <p>O anúncio sai do Leilão e {s.nome} volta para a sua Coleção. Os {fmt(regras.taxaAnuncio)} Gold de anunciar não voltam.</p>
          : (
            <>
              <label class="lj-mc__preco">
                <span>Novo preço em Gold</span>
                <input type="number" inputMode="numeric" min={1} max={PRECO_MAX_LEILAO} step={1} value={preco}
                  onInput={(e) => setPreco((e.currentTarget as HTMLInputElement).value)} aria-invalid={!valido} />
              </label>
              {media && <HistoricoPreco m={media} preco={valido ? n : undefined} />}
              {valido
                ? <p>Se vender, você recebe <b>{fmt(liquidoVenda(n, regras.taxaPct))} Gold</b> ({regras.taxaPct}% fica com o jogo). Mudar o preço é grátis.</p>
                : <p class="lj-msg">Escolha um preço em Gold, um número inteiro de 1 a {fmt(PRECO_MAX_LEILAO)}.</p>}
              {aviso && <p class="lj-msg" role="status">{aviso}</p>}
            </>
          )}
      </div>
    </Modal>
  );
}
