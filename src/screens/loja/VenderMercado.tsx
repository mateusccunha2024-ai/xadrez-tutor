// Anunciar uma cópia da Coleção no mercado entre jogadores. O preço fica dentro da faixa da raridade;
// a tela mostra a taxa e quanto a pessoa recebe antes de confirmar. Aberto pela ficha do item na Coleção.
import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, liquidoVenda, normalizarMercado, type MercadoSrv, type RespMercado } from '../../online/economia';
import { NOME_RARIDADE, type Skin } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import { textoRequisitos } from './Mercado';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Preço sugerido: a média da semana, se houver, senão o mínimo da faixa; sempre dentro da faixa. */
export function precoSugerido(m: Pick<MercadoSrv, 'regras' | 'medias'>, s: Pick<Skin, 'id' | 'r'>): number {
  const f = m.regras.faixas[s.r];
  const media = m.medias[s.id]?.media;
  return Math.min(f.max, Math.max(f.min, Math.round(media ?? f.min)));
}

export default function VenderMercado({ s, onClose, onAnunciado }: { s: Skin; onClose: () => void; onAnunciado: (r: RespMercado, texto: string) => void }) {
  const [m, setM] = useState<MercadoSrv | null>(null);
  const [erro, setErro] = useState('');
  const [preco, setPreco] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const token = lerConta()?.token;
    if (!token) { setErro('Entre na sua conta para usar o mercado.'); return; }
    economia.mercado(token).then((raw) => {
      const r = normalizarMercado(raw);
      if (!r || !r.aberto) { setErro('O mercado está fechado agora.'); return; }
      setM(r);
      setPreco(String(precoSugerido(r, s)));
    }).catch(() => setErro('Não deu para abrir o mercado agora. Tente de novo daqui a pouco.'));
  }, [s.id]);

  const f = m?.regras.faixas[s.r];
  const n = Number(preco);
  const valido = !!f && Number.isInteger(n) && n >= f.min && n <= f.max;
  const vendiveis = m?.vendiveis[s.id] ?? 0;
  const pode = !!m && m.podeUsar && vendiveis > 0 && m.moedasGanhas >= m.regras.taxaAnuncio;

  const anunciar = async () => {
    const token = lerConta()?.token;
    if (!token || !valido || !pode || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.anunciar(token, s.id, n);
      onAnunciado(r, `${s.nome} está no mercado por ${fmt(n)} moedas. Se vender, você recebe ${fmt(liquidoVenda(n, m!.regras.taxaPct))}.`);
    } catch (e) {
      setErro(e instanceof ApiError && e.codigo ? e.message : 'Não deu para anunciar agora. Nada mudou; tente de novo daqui a pouco.');
      setOcupado(false);
    }
  };

  return (
    <Modal title="Vender no mercado" onClose={() => { if (!ocupado) onClose(); }}
      actions={<>
        <Button variant="ghost" disabled={ocupado} onClick={onClose}>Voltar</Button>
        {m && pode && <Button disabled={ocupado || !valido} onClick={() => void anunciar()}>{ocupado ? 'Anunciando…' : 'Anunciar'}</Button>}
      </>}>
      <div class="lj-conf">
        <Amostra s={s} size={96} />
        <p><b>{s.nome}</b> · {NOME_RARIDADE[s.r]}</p>
        {erro && <p class="lj-msg" role="alert">{erro}</p>}
        {!m && !erro && <p class="lj-nota">Carregando…</p>}
        {m && !m.podeUsar && <p class="lj-nota">{m.mensagem} {textoRequisitos(m)}</p>}
        {m && m.podeUsar && vendiveis === 0 && <p class="lj-nota">Nenhuma cópia desse item pode ir ao mercado agora. Itens presos à conta não vão, e itens comprados no mercado esperam {m.regras.esperaH} horas para voltar.</p>}
        {m && m.podeUsar && vendiveis > 0 && m.moedasGanhas < m.regras.taxaAnuncio && <p class="lj-nota">Anunciar custa {m.regras.taxaAnuncio} moedas ganhas, e você tem {fmt(m.moedasGanhas)}.</p>}
        {m && pode && f && (
          <>
            <label class="lj-mc__preco">
              <span>Preço (de {fmt(f.min)} a {fmt(f.max)} moedas)</span>
              <input type="number" inputMode="numeric" min={f.min} max={f.max} step={1} value={preco} onInput={(e) => setPreco((e.currentTarget as HTMLInputElement).value)} aria-invalid={!valido} />
            </label>
            {m.medias[s.id] && <p class="lj-nota">Vendido por {fmt(m.medias[s.id].media)} moedas em média nos últimos 7 dias.</p>}
            {valido
              ? <p>Se vender, você recebe <b>{fmt(liquidoVenda(n, m.regras.taxaPct))} moedas</b> ({m.regras.taxaPct}% fica com o jogo). Anunciar custa {m.regras.taxaAnuncio} moedas agora.</p>
              : <p class="lj-msg">Escolha um preço entre {fmt(f.min)} e {fmt(f.max)} moedas.</p>}
            <p class="lj-nota">Uma cópia sai da sua Coleção enquanto o anúncio estiver no ar ({m.regras.duracaoH} horas). Se ninguém comprar, ou se você cancelar, ela volta.</p>
          </>
        )}
      </div>
    </Modal>
  );
}
