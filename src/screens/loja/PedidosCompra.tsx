// Pedidos de compra no Mercado: quem quer um item oferece Gold por ele; quem tem o item vende na hora.
// O servidor guarda o Gold oferecido até alguém vender ou o pedido voltar. Só Gold, como no resto do Mercado.
// Sem contagem regressiva e sem "corra": o público tem menores, e nada aqui apressa a decisão.
import { useRef, useState } from 'preact/hooks';
import { Button, Icone, Modal, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, type AnuncioSrv, type MercadoSrv, type MeuPedidoSrv, type PedidoSrv, type RaridadeSkinSrv, type RegrasMercado } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, RARIDADES_SKIN, SKINS, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import { precoSugerido } from './VenderMercado';
import { PRECO_MAX_LEILAO, precoLeilaoValido } from './leilaoTextos';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};

const NOME_ESTADO: Record<MeuPedidoSrv['estado'], string> = {
  ativo: 'Aberto', entregando: 'Alguém está vendendo', atendido: 'Recebido', expirado: 'Gold devolvido', cancelado: 'Cancelado',
};

/** Passo a passo do pedido de compra, com as regras que o servidor mandou. */
export function passosPedido(r: Pick<RegrasMercado, 'taxaAnuncio' | 'taxaPct' | 'duracaoH'>): string[] {
  return [
    'Toque em Fazer um pedido e escolha o item que você quer.',
    'Escolha quanto Gold você quer oferecer.',
    `Toque em Fazer pedido. O Gold oferecido fica guardado pelo jogo, e o pedido custa mais ${fmt(r.taxaAnuncio)} Gold.`,
    `Quando alguém vender, o item chega na sua Coleção. Se ninguém vender em ${r.duracaoH} horas, ou se você cancelar, o Gold oferecido volta.`,
    `Tem um item que alguém pediu? Toque em Vender no pedido e receba o Gold oferecido, menos ${r.taxaPct}%.`,
  ];
}

/** Anúncio mais barato do mesmo item, pelo preço oferecido ou menos (aí vale mais comprar o anúncio). */
export function anuncioMaisBarato(anuncios: AnuncioSrv[], itemId: string, preco: number): AnuncioSrv | undefined {
  return anuncios.filter((a) => a.itemId === itemId && a.preco <= preco).sort((x, y) => x.preco - y.preco)[0];
}


interface Props {
  m: MercadoSrv;
  avisar: (t: string) => void;
  recarregar: () => void;
  /** Abre a confirmação de compra de um anúncio (quando o item já está à venda pelo preço pedido ou menos). */
  verAnuncio: (a: AnuncioSrv) => void;
}

export default function PedidosCompra({ m, avisar, recarregar, verAnuncio }: Props) {
  const r = m.regras;
  const [novo, setNovo] = useState(false);
  const [raridade, setRaridade] = useState<RaridadeSkinSrv>('comum');
  const [itemId, setItemId] = useState('');
  const [preco, setPreco] = useState('');
  const [vender, setVender] = useState<PedidoSrv | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const gatilho = useRef<HTMLElement | null>(null);

  const opcoes = SKINS.filter((s) => s.r === raridade);
  const item = skinPorId(itemId);
  const valor = Number(preco);
  const precoOk = !!item && preco.trim() !== '' && precoLeilaoValido(valor);
  const total = precoOk ? valor + r.taxaAnuncio : 0;
  const falta = Math.max(0, total - m.moedasGanhas);
  const barato = item && precoOk ? anuncioMaisBarato(m.anuncios, item.id, valor) : undefined;

  const escolherItem = (id: string) => {
    setItemId(id);
    const s = skinPorId(id);
    setPreco(s ? String(precoSugerido(m, s)) : '');
  };
  const abrir = () => {
    const primeiro = SKINS.find((s) => s.r === raridade);
    escolherItem(primeiro?.id ?? '');
    setNovo(true);
  };

  const pedir = async () => {
    const token = lerConta()?.token;
    if (!token || !item || !precoOk || ocupado) return;
    setOcupado(true);
    try {
      const res = await economia.pedirItem(token, item.id, valor);
      guardarPosse({ moedas: res.saldo, moedasGanhas: res.moedasGanhas, inventario: res.inventario });
      setNovo(false);
      avisar(`Pedido feito: ${item.nome} por ${fmt(valor)} Gold. O Gold fica guardado até alguém vender ou o pedido voltar.`);
    } catch (e) {
      avisar(e instanceof ApiError && e.codigo ? `${e.message} Nada foi cobrado.` : 'Não deu para fazer o pedido agora. Nada foi cobrado; tente de novo daqui a pouco.');
    } finally {
      setOcupado(false);
      recarregar();
    }
  };

  const atender = async (p: PedidoSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(p.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const res = await economia.atenderPedido(token, p.id);
      guardarPosse({ moedas: res.saldo, moedasGanhas: res.moedasGanhas, inventario: res.inventario });
      setVender(null);
      avisar(`Vendido: ${s.nome} para ${p.apelido}. Você recebeu ${fmt(p.liquido)} Gold.`);
      somCompra();
      dispararConfete({ origem: gatilho.current ?? undefined, quantidade: 22 });
    } catch (e) {
      setVender(null);
      avisar(e instanceof ApiError && e.codigo ? `${e.message} O item continua com você.` : 'Não deu para vender agora. O item continua com você; tente de novo daqui a pouco.');
    } finally {
      setOcupado(false);
      recarregar();
    }
  };

  const cancelar = async (p: MeuPedidoSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(p.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const res = await economia.cancelarPedido(token, p.id);
      guardarPosse({ moedas: res.saldo, moedasGanhas: res.moedasGanhas, inventario: res.inventario });
      avisar(res.reembolsado === false ? `Pedido de ${s.nome} cancelado. O Gold volta em alguns minutos.` : `Pedido cancelado. ${fmt(p.preco)} Gold voltaram para você.`);
    } catch (e) {
      avisar(e instanceof ApiError && e.codigo ? e.message : 'Não deu para cancelar agora. Tente de novo daqui a pouco.');
    } finally {
      setOcupado(false);
      recarregar();
    }
  };

  const cartao = (p: PedidoSrv) => {
    const s = skinPorId(p.itemId);
    if (!s) return null;
    const tenho = (m.vendiveis[p.itemId] ?? 0) > 0;
    return (
      <li key={p.id} class={`lj-item cl-r-${p.raridade}`}>
        <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
        <span class="lj-item__nome">{s.nome}</span>
        <span class="cl-selo">{NOME_RARIDADE[p.raridade]}</span>
        <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> Paga {fmt(p.preco)} Gold</span>
        <span class="lj-mc__de">pedido de {p.apelido}</span>
        <span class="lj-mc__media">Você recebe {fmt(p.liquido)}</span>
        {!m.podeUsar ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: mercado ainda não liberado para você`}>Vender</button>
          : !tenho ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: você não tem uma cópia livre para vender`}>Você não tem</button>
            : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Vender ${s.nome} para ${p.apelido} por ${p.liquido} Gold`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setVender(p); }}>Vender</button>}
      </li>
    );
  };

  const sv = vender ? skinPorId(vender.itemId) : undefined;
  return (
    <section class="lj-mc__pedidos" aria-label="Pedidos de compra">
      <h3 class="lj-mc__titulo">Pedidos de compra</h3>
      <p class="lj-nota">Quer um item que ninguém anunciou? Ofereça Gold por ele. Quem tiver o item pode vender para você na hora.</p>
      <details class="lj-passos" open={m.meusPedidos.length === 0 && m.pedidos.length === 0}>
        <summary>Como fazer um pedido de compra</summary>
        <ol>{passosPedido(r).map((t) => <li key={t}>{t}</li>)}</ol>
      </details>
      <Button disabled={!m.podeUsar} onClick={abrir}>Fazer um pedido</Button>
      {m.pedidos.length
        ? <ul class="lj-grade" aria-label="Pedidos de outros jogadores">{m.pedidos.map(cartao)}</ul>
        : <p class="lj-nota">Nenhum pedido de outros jogadores agora.</p>}
      {m.meusPedidos.length > 0 && (
        <section class="lj-mc__meus" aria-label="Seus pedidos">
          <h3 class="lj-mc__titulo">Seus pedidos</h3>
          <ul>
            {m.meusPedidos.map((p) => {
              const s = skinPorId(p.itemId);
              if (!s) return null;
              return (
                <li key={p.id} class="lj-mc__meu">
                  <Amostra s={s} size={40} />
                  <span class="lj-mc__meu-txt">
                    <b>{s.nome}</b> · {fmt(p.preco)} Gold · {NOME_ESTADO[p.estado]}
                    <small>{p.estado === 'ativo' ? `Fica aberto até ${dataHora(p.expira)}. O Gold oferecido está guardado.`
                      : p.estado === 'atendido' ? 'O item chegou na sua Coleção.'
                        : p.estado === 'entregando' ? 'Alguém está vendendo para você agora.' : 'O Gold oferecido voltou para você.'}</small>
                  </span>
                  {p.estado === 'ativo' && <button type="button" class="lj-btn" disabled={ocupado} onClick={() => void cancelar(p)} aria-label={`Cancelar pedido de ${s.nome}`}>Cancelar</button>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {novo && (
        <Modal title="Fazer um pedido de compra" onClose={() => { if (!ocupado) setNovo(false); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setNovo(false)}>Cancelar</Button>
            <Button disabled={ocupado || !precoOk || falta > 0} onClick={() => void pedir()}>{ocupado ? 'Enviando…' : 'Fazer pedido'}</Button>
          </>}>
          <div class="lj-conf">
            <div class="lj-mc__filtros" role="group" aria-label="Raridade do item">
              {RARIDADES_SKIN.map((x) => (
                <button key={x} type="button" class={`lj-mc__chip${raridade === x ? ' lj-mc__chip--on' : ''}`} aria-pressed={raridade === x}
                  onClick={() => { setRaridade(x); escolherItem(SKINS.find((s) => s.r === x)?.id ?? ''); }}>
                  {NOME_RARIDADE[x]}
                </button>
              ))}
            </div>
            <label class="lj-mc__preco">
              Item
              <select value={itemId} onChange={(e) => escolherItem((e.currentTarget as HTMLSelectElement).value)}>
                {opcoes.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            </label>
            {item && <Amostra s={item} size={96} />}
            {item && (
              <label class="lj-mc__preco">
                Quanto Gold você oferece
                <input type="number" inputMode="numeric" min={1} max={PRECO_MAX_LEILAO} step={1} value={preco} aria-invalid={!precoOk}
                  onInput={(e) => setPreco((e.currentTarget as HTMLInputElement).value)} />
              </label>
            )}
            {item && m.medias[item.id] && <p class="lj-nota">Esse item foi vendido por {fmt(m.medias[item.id].media)} Gold em média nos últimos 7 dias.</p>}
            {precoOk && <p>Você paga {fmt(valor)} Gold, que ficam guardados, mais {fmt(r.taxaAnuncio)} Gold do pedido. Você tem {fmt(m.moedasGanhas)} Gold.</p>}
            {precoOk && falta > 0 && <p class="lj-msg" role="status">Faltam {fmt(falta)} Gold para esse pedido.</p>}
            {item && !precoOk && <p class="lj-msg">Escolha quanto Gold oferecer, um número inteiro de 1 a {fmt(PRECO_MAX_LEILAO)}.</p>}
            {barato && (
              <p class="lj-msg" role="status">
                {skinPorId(barato.itemId)?.nome} já está à venda por {fmt(barato.preco)} Gold, de {barato.apelido}.{' '}
                <button type="button" class="lj-btn" onClick={() => { setNovo(false); verAnuncio(barato); }}>Ver o anúncio</button>
              </p>
            )}
          </div>
        </Modal>
      )}

      {vender && sv && (
        <Modal title="Vender para o pedido" onClose={() => { if (!ocupado) setVender(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setVender(null)}>Cancelar</Button>
            <Button disabled={ocupado} onClick={() => void atender(vender)}>{ocupado ? 'Vendendo…' : `Vender por ${fmt(vender.liquido)} Gold`}</Button>
          </>}>
          <div class="lj-conf">
            <Amostra s={sv} size={120} />
            <p><b>{sv.nome}</b> · {NOME_RARIDADE[vender.raridade]} · pedido de {vender.apelido}</p>
            <p>Uma cópia sai da sua Coleção e você recebe {fmt(vender.liquido)} Gold ({fmt(vender.preco)} menos {r.taxaPct}%).</p>
          </div>
        </Modal>
      )}
    </section>
  );
}
