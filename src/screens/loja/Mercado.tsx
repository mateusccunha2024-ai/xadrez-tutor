// Mercado entre jogadores: itens da Coleção anunciados por outros jogadores, com preço fixo.
// O servidor guarda o item enquanto o anúncio está no ar; comprar usa só Gold.
// Sem contagem regressiva e sem "últimas unidades": o público tem menores, e nada aqui apressa a compra.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, Icone, Modal, Skeleton, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarMercado, temConta, type AnuncioSrv, type MercadoSrv, type MeuAnuncioSrv, type RaridadeSkinSrv, type RegrasMercado } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, RARIDADES_SKIN, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import '../colecao/colecao.css';

const NOME_ESTADO: Record<MeuAnuncioSrv['estado'], string> = {
  ativo: 'No ar', vendendo: 'Sendo vendido', vendido: 'Vendido', expirado: 'Voltou para você', cancelado: 'Cancelado',
};
const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};
const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Texto de quem ainda não pode usar o mercado (a mensagem do servidor, com as regras para chegar lá). */
export function textoRequisitos(m: Pick<MercadoSrv, 'regras'>): string {
  const r = m.regras;
  return `Para usar o mercado: 13 anos ou mais, nível ${r.nivelMin}, conta com ${r.diasMin} dias${r.partidasMin ? `, ${r.partidasMin} partidas online` : ''}${r.exigeEmail ? ' e e-mail cadastrado' : ''}.`;
}

/** Passo a passo para anunciar, com as regras que o servidor mandou (taxa, porcentagem e duração). */
export function passosAnunciar(r: Pick<RegrasMercado, 'taxaAnuncio' | 'taxaPct' | 'duracaoH'>): string[] {
  return [
    'Abra a Coleção, na aba Inventário, e toque no item que quer vender.',
    'Toque em Vender no mercado.',
    'Escolha o preço em Gold, dentro da faixa que aparece. A média da semana ajuda a decidir.',
    `Toque em Anunciar. Custa ${fmt(r.taxaAnuncio)} Gold, e o item fica guardado pelo jogo enquanto está à venda.`,
    `Se alguém comprar, você recebe o preço em Gold, menos ${r.taxaPct}%. Se ninguém comprar em ${r.duracaoH} horas, ou se você cancelar, o item volta para a sua Coleção.`,
  ];
}

export default function Mercado({ avisar }: { avisar: (t: string) => void }) {
  const [m, setM] = useState<MercadoSrv | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [filtro, setFiltro] = useState<RaridadeSkinSrv | 'todas'>('todas');
  const [conf, setConf] = useState<AnuncioSrv | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const gatilho = useRef<HTMLElement | null>(null);
  const vivo = useRef(true);

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const r = normalizarMercado(await economia.mercado(token));
      if (vivo.current) setM(r);
    } catch {
      if (vivo.current) setM(null); // mercado fora do ar: some sem alarde (o aviso de conexão da Loja já aparece)
    }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { vivo.current = true; void carregar(); return () => { vivo.current = false; }; }, []);

  const comprar = async (a: AnuncioSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(a.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.comprarAnuncio(token, a.id);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (!vivo.current) return;
      setConf(null);
      avisar(`Comprado: ${s.nome} por ${fmt(a.preco)} Gold, de ${a.apelido}. Ele está na sua Coleção.`);
      somCompra();
      dispararConfete({ origem: gatilho.current ?? undefined, quantidade: 22 });
    } catch (e) {
      if (!vivo.current) return;
      setConf(null);
      avisar(e instanceof ApiError && e.codigo ? `${e.message} Nada foi cobrado.` : 'Não deu para comprar agora. Nada foi cobrado; tente de novo daqui a pouco.');
    } finally {
      if (vivo.current) { setOcupado(false); void carregar(); }
    }
  };

  const cancelar = async (a: MeuAnuncioSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(a.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.cancelarAnuncio(token, a.id);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (vivo.current) avisar(r.devolvido === false ? `Anúncio de ${s.nome} cancelado. O item volta para a sua Coleção em alguns minutos.` : `Anúncio cancelado. ${s.nome} voltou para a sua Coleção.`);
    } catch (e) {
      if (vivo.current) avisar(e instanceof ApiError && e.codigo ? e.message : 'Não deu para cancelar agora. Tente de novo daqui a pouco.');
    } finally {
      if (vivo.current) { setOcupado(false); void carregar(); }
    }
  };

  if (!temConta()) return null;
  if (carregando && !m) return <Skeleton height="120px" label="Carregando o mercado" />;
  if (!m || !m.aberto) return null;

  const r = m.regras;
  const lista = m.anuncios.filter((a) => filtro === 'todas' || a.raridade === filtro);

  const cartao = (a: AnuncioSrv) => {
    const s = skinPorId(a.itemId);
    if (!s) return null;
    const falta = Math.max(0, a.preco - m.moedasGanhas);
    const media = m.medias[a.itemId];
    return (
      <li key={a.id} class={`lj-item cl-r-${a.raridade}`}>
        <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
        <span class="lj-item__nome">{s.nome}</span>
        <span class="cl-selo">{NOME_RARIDADE[a.raridade]}</span>
        <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> {fmt(a.preco)} Gold</span>
        <span class="lj-mc__de">de {a.apelido}</span>
        {media && <span class="lj-mc__media">Média da semana: {fmt(media.media)}</span>}
        {!m.podeUsar ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: mercado ainda não liberado para você`}>Comprar</button>
          : falta > 0 ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: faltam ${falta} Gold`}>Faltam {fmt(falta)}</button>
            : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Comprar ${s.nome} de ${a.apelido} por ${a.preco} Gold`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setConf(a); }}>Comprar</button>}
      </li>
    );
  };

  const sc = conf ? skinPorId(conf.itemId) : undefined;
  return (
    <Card title="Mercado">
      <p class="lj-nota">Itens da Coleção anunciados por outros jogadores, com preço fixo. Aqui só vale Gold.</p>
      <details class="lj-passos" open={m.meus.length === 0}>
        <summary>Como anunciar um item seu</summary>
        <ol>{passosAnunciar(r).map((p) => <li key={p}>{p}</li>)}</ol>
        <p class="lj-nota">Itens presos à conta (presentes e itens comprados com Fragmentos) não vão ao mercado.</p>
        <a class="lj-btn lj-passos__ir" href="#/colecao?aba=itens">Abrir a Coleção</a>
      </details>
      {!m.podeUsar && <p class="lj-msg" role="status">{m.mensagem ?? 'O mercado ainda não está liberado para você.'} {textoRequisitos(m)}</p>}
      <div class="lj-mc__filtros" role="group" aria-label="Filtrar por raridade">
        {(['todas', ...RARIDADES_SKIN] as const).map((x) => (
          <button key={x} type="button" class={`lj-mc__chip${filtro === x ? ' lj-mc__chip--on' : ''}`} aria-pressed={filtro === x} onClick={() => setFiltro(x)}>
            {x === 'todas' ? 'Todas' : NOME_RARIDADE[x]}
          </button>
        ))}
      </div>
      {lista.length
        ? <ul class="lj-grade" aria-label="Anúncios do mercado">{lista.map(cartao)}</ul>
        : <p class="lj-nota">{m.anuncios.length ? 'Nenhum anúncio dessa raridade agora.' : 'Nenhum anúncio agora. Volte mais tarde ou anuncie um item da sua Coleção.'}</p>}
      {m.meus.length > 0 && (
        <section class="lj-mc__meus" aria-label="Seus anúncios">
          <h3 class="lj-mc__titulo">Seus anúncios</h3>
          <ul>
            {m.meus.map((a) => {
              const s = skinPorId(a.itemId);
              if (!s) return null;
              return (
                <li key={a.id} class="lj-mc__meu">
                  <Amostra s={s} size={40} />
                  <span class="lj-mc__meu-txt">
                    <b>{s.nome}</b> · {fmt(a.preco)} Gold · {NOME_ESTADO[a.estado]}
                    <small>{a.estado === 'ativo' ? `Fica no ar até ${dataHora(a.expira)}. Se vender, você recebe ${fmt(a.liquido)} Gold.`
                      : a.estado === 'vendido' ? `Você recebeu ${fmt(a.liquido)} Gold.` : a.estado === 'vendendo' ? 'Alguém está comprando agora.' : 'O item está de volta na sua Coleção.'}</small>
                  </span>
                  {a.estado === 'ativo' && <button type="button" class="lj-btn" disabled={ocupado} onClick={() => void cancelar(a)} aria-label={`Cancelar anúncio de ${s.nome}`}>Cancelar</button>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p class="lj-nota">Na venda, {r.taxaPct}% do preço fica com o jogo; anunciar custa {r.taxaAnuncio} Gold. Cada anúncio fica no ar por {r.duracaoH} horas e, se ninguém comprar, o item volta para você. Até {r.maxAtivos} anúncios por vez e {r.comprasDia} compras por dia.</p>
      {conf && sc && (
        <Modal title="Confirmar compra" onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Cancelar</Button>
            <Button disabled={ocupado} onClick={() => void comprar(conf)}>{ocupado ? 'Comprando…' : `Comprar por ${fmt(conf.preco)} Gold`}</Button>
          </>}>
          <div class="lj-conf">
            <Amostra s={sc} size={120} />
            <p><b>{sc.nome}</b> · {NOME_RARIDADE[conf.raridade]} · de {conf.apelido}</p>
            <p>Custa {fmt(conf.preco)} Gold. Você tem {fmt(m.moedasGanhas)}; depois da compra: {fmt(Math.max(0, m.moedasGanhas - conf.preco))}.</p>
            {m.medias[conf.itemId] && <p class="lj-nota">Esse item foi vendido {m.medias[conf.itemId].vendas === 1 ? '1 vez' : `${m.medias[conf.itemId].vendas} vezes`} nos últimos 7 dias, por {fmt(m.medias[conf.itemId].media)} Gold em média.</p>}
            <p class="lj-nota">Itens comprados no mercado podem ser anunciados de novo {r.esperaH} horas depois.</p>
          </div>
        </Modal>
      )}
    </Card>
  );
}
