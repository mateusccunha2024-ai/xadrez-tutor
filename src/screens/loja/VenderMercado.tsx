// Anunciar uma cópia da Coleção no Leilão entre jogadores. O jogador escolhe o preço (Gold inteiro, de 1 ao limite técnico);
// a tela mostra a taxa e quanto a pessoa recebe antes de confirmar. Aberto pela ficha do item na Coleção.
// Também dá para pôr o item num leilão com lances (24 horas, o maior lance leva).
import HistoricoPreco from './HistoricoPreco';
import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, liquidoVenda, normalizarMercado, type MercadoSrv, type RespMercado } from '../../online/economia';
import { NOME_RARIDADE, type Skin } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import { avisoPrecoBaixo, PRECO_MAX_LEILAO, precoLeilaoValido, textoRequisitos } from './leilaoTextos';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Preço sugerido (o jogador pode trocar): a média da semana, se houver, senão o preço de referência da raridade. */
export function precoSugerido(m: Pick<MercadoSrv, 'regras' | 'medias'>, s: Pick<Skin, 'id' | 'r'>): number {
  const media = m.medias[s.id]?.media;
  return Math.min(PRECO_MAX_LEILAO, Math.max(1, Math.round(media ?? m.regras.faixas[s.r].min)));
}

type RespVenda = Pick<RespMercado, 'saldo' | 'moedasGanhas' | 'inventario' | 'vinculados' | 'copias'>;
export type JeitoVenda = 'fixo' | 'lances';

export default function VenderMercado({ s, onClose, onAnunciado }: { s: Skin; onClose: () => void; onAnunciado: (r: RespVenda, texto: string) => void }) {
  const [jeito, setJeito] = useState<JeitoVenda>('fixo');
  const [m, setM] = useState<MercadoSrv | null>(null);
  const [erro, setErro] = useState('');
  const [preco, setPreco] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const token = lerConta()?.token;
    if (!token) { setErro('Entre na sua conta para usar o Leilão.'); return; }
    economia.mercado(token).then((raw) => {
      const r = normalizarMercado(raw);
      if (!r || !r.aberto) { setErro('O Leilão está fechado agora.'); return; }
      setM(r);
      setPreco(String(precoSugerido(r, s)));
    }).catch(() => setErro('Não deu para abrir o Leilão agora. Tente de novo daqui a pouco.'));
  }, [s.id]);

  const n = Number(preco);
  const valido = preco.trim() !== '' && precoLeilaoValido(n);
  const vendiveis = m?.vendiveis[s.id] ?? 0;
  const pode = !!m && m.podeUsar && vendiveis > 0 && m.moedasGanhas >= m.regras.taxaAnuncio;

  const anunciar = async () => {
    const token = lerConta()?.token;
    if (!token || !valido || !pode || ocupado) return;
    setOcupado(true);
    try {
      if (jeito === 'lances') {
        const r = await economia.leiloar(token, s.id, n);
        onAnunciado(r, `O leilão de ${s.nome} começou, com lance inicial de ${fmt(n)} Gold. Ele fica aberto por 24 horas, e você acompanha em Lances.`);
        return;
      }
      const r = await economia.anunciar(token, s.id, n);
      onAnunciado(r, `${s.nome} está no Leilão por ${fmt(n)} Gold. Se vender, você recebe ${fmt(liquidoVenda(n, m!.regras.taxaPct))}.`);
    } catch (e) {
      setErro(e instanceof ApiError && e.codigo ? e.message : 'Não deu para anunciar agora. Nada mudou; tente de novo daqui a pouco.');
      setOcupado(false);
    }
  };

  return (
    <Modal title="Vender no Leilão" onClose={() => { if (!ocupado) onClose(); }}
      actions={<>
        <Button variant="ghost" disabled={ocupado} onClick={onClose}>Voltar</Button>
        {m && pode && <Button disabled={ocupado || !valido} onClick={() => void anunciar()}>{ocupado ? 'Anunciando…' : jeito === 'lances' ? 'Começar leilão' : 'Anunciar'}</Button>}
      </>}>
      <div class="lj-conf">
        <Amostra s={s} size={96} />
        <p><b>{s.nome}</b> · {NOME_RARIDADE[s.r]}</p>
        {erro && <p class="lj-msg" role="alert">{erro}</p>}
        {!m && !erro && <p class="lj-nota">Carregando…</p>}
        {m && !m.podeUsar && <p class="lj-nota">{m.mensagem} {textoRequisitos(m)}</p>}
        {m && m.podeUsar && vendiveis === 0 && <p class="lj-nota">Nenhuma cópia desse item pode ir ao Leilão agora. Itens presos à conta não vão, e itens comprados no Leilão esperam {m.regras.esperaH} horas para voltar.</p>}
        {m && m.podeUsar && vendiveis > 0 && m.moedasGanhas < m.regras.taxaAnuncio && <p class="lj-nota">Anunciar custa {m.regras.taxaAnuncio} Gold, e você tem {fmt(m.moedasGanhas)}.</p>}
        {m && pode && (
          <>
            <div class="lj-mc__filtros" role="radiogroup" aria-label="Como vender">
              <button type="button" role="radio" aria-checked={jeito === 'fixo'} class={`lj-mc__chip${jeito === 'fixo' ? ' lj-mc__chip--on' : ''}`} onClick={() => setJeito('fixo')}>Preço fixo</button>
              <button type="button" role="radio" aria-checked={jeito === 'lances'} class={`lj-mc__chip${jeito === 'lances' ? ' lj-mc__chip--on' : ''}`} onClick={() => setJeito('lances')}>Leilão com lances (24h)</button>
            </div>
            <label class="lj-mc__preco">
              <span>{jeito === 'lances' ? 'Lance inicial em Gold (você escolhe)' : 'Preço em Gold (você escolhe)'}</span>
              <input type="number" inputMode="numeric" min={1} max={PRECO_MAX_LEILAO} step={1} value={preco} onInput={(e) => setPreco((e.currentTarget as HTMLInputElement).value)} aria-invalid={!valido} />
            </label>
            {m.medias[s.id] && <HistoricoPreco m={m.medias[s.id]} preco={valido ? n : undefined} />}
            {jeito === 'lances' && valido && <p>Quem der o maior lance em 24 horas leva o item; você recebe o lance menos {m.regras.taxaPct}%. Começar custa {m.regras.taxaAnuncio} Gold. Se ninguém der lance, o item volta. Depois do primeiro lance, não dá para cancelar.</p>}
            {jeito === 'lances' ? null : valido
              ? <p>Se vender, você recebe <b>{fmt(liquidoVenda(n, m.regras.taxaPct))} Gold</b> ({m.regras.taxaPct}% fica com o jogo). Anunciar custa {m.regras.taxaAnuncio} Gold agora.</p>
              : <p class="lj-msg">Escolha um preço em Gold, um número inteiro de 1 a {fmt(PRECO_MAX_LEILAO)}.</p>}
            {valido && avisoPrecoBaixo(n, m.regras) && <p class="lj-msg" role="status">{avisoPrecoBaixo(n, m.regras)}</p>}
            {jeito === 'fixo' && <p class="lj-nota">Uma cópia sai da sua Coleção enquanto o anúncio estiver no ar ({m.regras.duracaoH} horas). Se ninguém comprar, ou se você cancelar, ela volta.</p>}
            {jeito === 'lances' && !valido && <p class="lj-msg">Escolha o lance inicial em Gold, um número inteiro de 1 a {fmt(PRECO_MAX_LEILAO)}.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}
