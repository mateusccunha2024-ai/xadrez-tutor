// Leilão: o mercado entre jogadores, numa tela própria (#/leilao), no jeito dos leilões de servidor.
// Quatro abas: Comprar (busca, raridade e ordem, o mais barato primeiro), Lances (leilões de 24h, o maior lance leva), Vender (os itens que dá para vender, sem
// sair da tela) e Pedidos (pedidos de compra). O servidor guarda o item enquanto o anúncio está no ar; só Gold.
// Sem contagem regressiva e sem "últimas unidades": o público tem menores, e nada aqui apressa a compra.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, COR_ITEM, Icone, Modal, RecompensaPalco, Skeleton, chuvaDeMoedas, dispararConfete, reservarGold, type GanhoGold } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarMercado, temConta, type AnuncioSrv, type MercadoSrv, type MeuAnuncioSrv, type RaridadeSkinSrv } from '../../online/economia';
import { guardarPosse, saldosLocais } from '../../online/posse';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, RARIDADES_SKIN, skinPorId, type Skin } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import HistoricoPreco, { SetaTendencia } from './HistoricoPreco';
import GerenciarAnuncio from './GerenciarAnuncio';
import PedidosCompra from './PedidosCompra';
import Lances from './Lances';
import VenderMercado from './VenderMercado';
import { detalheDaVenda, goldDasVendas, lerVistas, marcarVistas, melhorRaridade, premiosDaVenda, vendasNovas } from './vendidos';
import { filtrarAnuncios, passosAnunciar, textoRequisitos, type OrdemLeilao } from './leilaoTextos';
import '../colecao/colecao.css';

export { passosAnunciar, textoRequisitos } from './leilaoTextos';

export type AbaLeilao = 'comprar' | 'lances' | 'vender' | 'pedidos';
const ABAS: { id: AbaLeilao; nome: string }[] = [
  { id: 'comprar', nome: 'Comprar' },
  { id: 'lances', nome: 'Lances' },
  { id: 'vender', nome: 'Vender' },
  { id: 'pedidos', nome: 'Pedidos' },
];

const NOME_ESTADO: Record<MeuAnuncioSrv['estado'], string> = {
  ativo: 'À venda', vendendo: 'Sendo vendido', vendido: 'Vendido', expirado: 'Voltou para você', cancelado: 'Cancelado',
};
const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};
const fmt = (n: number) => n.toLocaleString('pt-BR');

export default function Mercado({ avisar, abaInicial = 'comprar' }: { avisar: (t: string) => void; abaInicial?: AbaLeilao }) {
  const [m, setM] = useState<MercadoSrv | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [aba, setAba] = useState<AbaLeilao>(abaInicial);
  const [filtro, setFiltro] = useState<RaridadeSkinSrv | 'todas'>('todas');
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<OrdemLeilao>('barato');
  const [conf, setConf] = useState<AnuncioSrv | null>(null);
  const [gerir, setGerir] = useState<MeuAnuncioSrv | null>(null);
  const [vender, setVender] = useState<Skin | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const gatilho = useRef<HTMLElement | null>(null);
  const vivo = useRef(true);
  const [festa, setFesta] = useState<{ vendas: MeuAnuncioSrv[]; ganho: GanhoGold } | null>(null);

  /** Anúncios vendidos desde a última visita: comemora uma vez e o Gold voa até o saldo. */
  const comemorarVendas = (r: MercadoSrv) => {
    const vistas = lerVistas();
    const vendas = vendasNovas(r.meus, vistas ?? new Set(), Date.now());
    if (!vendas.length) return;
    marcarVistas(vistas, vendas.map((a) => a.id));
    // Só segura no saldo o que este aparelho ainda não tinha visto entrar.
    const antes = saldosLocais()?.gold ?? r.moedasGanhas;
    const ganho = reservarGold(Math.min(goldDasVendas(vendas), Math.max(0, r.moedasGanhas - antes)));
    guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas });
    setFesta({ vendas, ganho });
  };

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const r = normalizarMercado(await economia.mercado(token));
      if (vivo.current) { setM(r); if (r) comemorarVendas(r); }
    } catch {
      if (vivo.current) setM(null);
    }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { vivo.current = true; void carregar(); return () => { vivo.current = false; }; }, []);
  useEffect(() => { setAba(abaInicial); }, [abaInicial]);

  const comprar = async (a: AnuncioSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(a.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.comprarAnuncio(token, a.id, a.preco);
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

  if (!temConta()) return <p class="lj-nota lj-nota--aviso">Entre na sua conta para usar o Leilão. <a href="#/profile">Ir para o Perfil</a>.</p>;
  if (carregando && !m) return <Skeleton height="160px" label="Carregando o Leilão" />;
  if (!m) return <p class="lj-nota lj-nota--aviso" role="alert">Não deu para abrir o Leilão agora. <button type="button" class="jx-link lj-link" onClick={() => void carregar()}>Tentar de novo</button>.</p>;
  if (!m.aberto) return <p class="lj-nota">O Leilão está fechado agora. Volte mais tarde.</p>;

  const r = m.regras;
  // os seus anúncios no ar aparecem junto com os dos outros (marcados), para você ver como estão na vitrine
  const meusNoAr = m.meus.filter((a) => a.estado === 'ativo');
  const lista = filtrarAnuncios([...m.anuncios, ...meusNoAr], { busca, raridade: filtro, ordem });
  const meuPorId = new Map(meusNoAr.map((a) => [a.id, a]));
  const meusItens = Object.entries(m.vendiveis).map(([id, n]) => ({ s: skinPorId(id), n })).filter((x): x is { s: Skin; n: number } => !!x.s)
    .sort((x, y) => RARIDADES_SKIN.indexOf(y.s.r) - RARIDADES_SKIN.indexOf(x.s.r) || x.s.nome.localeCompare(y.s.nome, 'pt-BR'));
  const ativos = m.meus.filter((a) => a.estado === 'ativo').length;

  const cartao = (a: AnuncioSrv) => {
    const s = skinPorId(a.itemId);
    if (!s) return null;
    const meu = meuPorId.get(a.id);
    if (meu) {
      return (
        <li key={a.id} class={`lj-item lj-item--meu cl-r-${a.raridade}`}>
          <span class="lj-mc__seu">Seu anúncio</span>
          <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
          <span class="lj-item__nome">{s.nome}</span>
          <span class="cl-selo">{NOME_RARIDADE[a.raridade]}</span>
          <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> {fmt(a.preco)} Gold</span>
          <span class="lj-mc__de">Você recebe {fmt(meu.liquido)}</span>
          <button type="button" class="lj-btn" aria-label={`Seu anúncio de ${s.nome}: mudar preço ou cancelar`} onClick={() => setGerir(meu)}>Mudar ou cancelar</button>
        </li>
      );
    }
    const falta = Math.max(0, a.preco - m.moedasGanhas);
    const media = m.medias[a.itemId];
    return (
      <li key={a.id} class={`lj-item cl-r-${a.raridade}`}>
        <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
        <span class="lj-item__nome">{s.nome}</span>
        <span class="cl-selo">{NOME_RARIDADE[a.raridade]}</span>
        <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> {fmt(a.preco)} Gold</span>
        <span class="lj-mc__de">de {a.apelido}</span>
        {media && <span class="lj-mc__media">Média da semana: {fmt(media.media)} <SetaTendencia m={media} /></span>}
        {!m.podeUsar ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: Leilão ainda não liberado para você`}>Comprar</button>
          : falta > 0 ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: faltam ${falta} Gold`}>Faltam {fmt(falta)}</button>
            : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Comprar ${s.nome} de ${a.apelido} por ${a.preco} Gold`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setConf(a); }}>Comprar</button>}
      </li>
    );
  };

  const sc = conf ? skinPorId(conf.itemId) : undefined;
  const fecharFesta = () => {
    if (!festa) return;
    const centro = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    chuvaDeMoedas({ de: centro, ganho: festa.ganho.qtd > 0 ? festa.ganho : undefined, qtd: goldDasVendas(festa.vendas) });
    setFesta(null);
  };

  return (
    <div class="lj-leilao">
      {festa && (
        <RecompensaPalco
          titulo="Vendido no Leilão!"
          selo="Leilão"
          detalhe={detalheDaVenda(festa.vendas)}
          icone="handshake"
          carimbo="Vendido"
          cor={COR_ITEM[melhorRaridade(festa.vendas)]}
          forca={Math.min(4, RARIDADES_SKIN.indexOf(melhorRaridade(festa.vendas)))}
          premios={premiosDaVenda(festa.vendas)}
          onFechar={fecharFesta}
        />
      )}
      {!m.podeUsar && <p class="lj-msg" role="status">{m.mensagem ?? 'O Leilão ainda não está liberado para você.'} {textoRequisitos(m)}</p>}
      <div class="lj-mc__abas" role="tablist" aria-label="Partes do Leilão">
        {ABAS.map((x) => (
          <button key={x.id} type="button" role="tab" id={`lj-aba-${x.id}`} aria-selected={aba === x.id} aria-controls={`lj-painel-${x.id}`}
            class={`lj-mc__aba${aba === x.id ? ' lj-mc__aba--on' : ''}`} onClick={() => setAba(x.id)}>
            {x.nome}
            {x.id === 'vender' && ativos > 0 && <span class="lj-mc__conta" aria-label={`${ativos} à venda`}>{ativos}</span>}
            {x.id === 'lances' && m.lotes.length > 0 && <span class="lj-mc__conta" aria-label={`${m.lotes.length} leilões abertos`}>{m.lotes.length}</span>}
            {x.id === 'pedidos' && m.pedidos.length > 0 && <span class="lj-mc__conta" aria-label={`${m.pedidos.length} pedidos abertos`}>{m.pedidos.length}</span>}
          </button>
        ))}
      </div>

      {aba === 'comprar' && (
        <section id="lj-painel-comprar" role="tabpanel" aria-labelledby="lj-aba-comprar">
          <div class="lj-mc__busca">
            <label class="lj-mc__preco">
              <span class="sr-only">Buscar item pelo nome</span>
              <input type="search" placeholder="Buscar item pelo nome" value={busca} onInput={(e) => setBusca((e.currentTarget as HTMLInputElement).value)} />
            </label>
            <label class="lj-mc__preco lj-mc__ordem">
              <span class="sr-only">Ordenar</span>
              <select value={ordem} onChange={(e) => setOrdem((e.currentTarget as HTMLSelectElement).value as OrdemLeilao)}>
                <option value="barato">Mais barato primeiro</option>
                <option value="caro">Mais caro primeiro</option>
                <option value="novos">Mais novos primeiro</option>
              </select>
            </label>
          </div>
          <div class="lj-mc__filtros" role="group" aria-label="Filtrar por raridade">
            {(['todas', ...RARIDADES_SKIN] as const).map((x) => (
              <button key={x} type="button" class={`lj-mc__chip${filtro === x ? ' lj-mc__chip--on' : ''}`} aria-pressed={filtro === x} onClick={() => setFiltro(x)}>
                {x === 'todas' ? 'Todas' : NOME_RARIDADE[x]}
              </button>
            ))}
          </div>
          {lista.length
            ? <ul class="lj-grade" aria-label="Itens à venda">{lista.map(cartao)}</ul>
            : (
              <p class="lj-nota">
                {m.anuncios.length || meusNoAr.length ? 'Nenhum item encontrado com essa busca.' : 'Nenhum item à venda agora.'}{' '}
                Você pode pedir o item que quer: <button type="button" class="jx-link lj-link" onClick={() => setAba('pedidos')}>fazer um pedido de compra</button>.
              </p>
            )}
        </section>
      )}

      {aba === 'vender' && (
        <section id="lj-painel-vender" role="tabpanel" aria-labelledby="lj-aba-vender">
          <details class="lj-passos" open={m.meus.length === 0}>
            <summary>Como vender um item</summary>
            <ol>{passosAnunciar(r).map((p) => <li key={p}>{p}</li>)}</ol>
          </details>
          <h3 class="lj-mc__titulo">Seus itens que dá para vender</h3>
          {meusItens.length
            ? (
              <ul class="lj-grade" aria-label="Seus itens que dá para vender">
                {meusItens.map(({ s, n }) => (
                  <li key={s.id} class={`lj-item cl-r-${s.r}`}>
                    <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
                    <span class="lj-item__nome">{s.nome}</span>
                    <span class="cl-selo">{NOME_RARIDADE[s.r]}</span>
                    <span class="lj-mc__de">{n === 1 ? '1 cópia livre' : `${n} cópias livres`}</span>
                    {m.medias[s.id] && <span class="lj-mc__media">Média da semana: {fmt(m.medias[s.id].media)} <SetaTendencia m={m.medias[s.id]} /></span>}
                    <button type="button" class="lj-btn lj-btn--comprar" disabled={!m.podeUsar} aria-label={`Vender ${s.nome}`} onClick={() => setVender(s)}>Vender</button>
                  </li>
                ))}
              </ul>
            )
            : <p class="lj-nota">Nenhum item seu pode ir ao Leilão agora. Itens novos chegam pelos baús.</p>}
          <p class="lj-nota">Itens presos à conta (presentes e itens comprados com Fragmentos) não aparecem aqui. Itens comprados no Leilão esperam {r.esperaH} horas para ser vendidos de novo.</p>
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
                        <small>{a.estado === 'ativo' ? `À venda até ${dataHora(a.expira)}. Se vender, você recebe ${fmt(a.liquido)} Gold.`
                          : a.estado === 'vendido' ? `Você recebeu ${fmt(a.liquido)} Gold.` : a.estado === 'vendendo' ? 'Alguém está comprando agora.' : 'O item está de volta na sua Coleção.'}</small>
                      </span>
                      {a.estado === 'ativo' && <button type="button" class="lj-btn" onClick={() => setGerir(a)} aria-label={`Seu anúncio de ${s.nome}: mudar preço ou cancelar`}>Mudar ou cancelar</button>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </section>
      )}

      {aba === 'lances' && (
        <section id="lj-painel-lances" role="tabpanel" aria-labelledby="lj-aba-lances">
          <Lances m={m} avisar={avisar} recarregar={() => void carregar()} irVender={() => setAba('vender')} />
        </section>
      )}

      {aba === 'pedidos' && (
        <section id="lj-painel-pedidos" role="tabpanel" aria-labelledby="lj-aba-pedidos">
          <PedidosCompra m={m} avisar={avisar} recarregar={() => void carregar()} verAnuncio={(a) => { setAba('comprar'); setConf(a); }} />
        </section>
      )}

      <p class="lj-nota">Na venda, {r.taxaPct}% do preço fica com o jogo; anunciar ou pedir custa {r.taxaAnuncio} Gold. Anúncios e pedidos ficam abertos por {r.duracaoH} horas. Até {r.maxAtivos} anúncios e {r.maxAtivos} pedidos por vez, e {r.comprasDia} compras por dia.</p>

      {vender && <VenderMercado s={vender} onClose={() => setVender(null)} onAnunciado={(res, texto) => {
        guardarPosse({ moedas: res.saldo, moedasGanhas: res.moedasGanhas, inventario: res.inventario });
        setVender(null);
        avisar(texto);
        void carregar();
      }} />}
      {gerir && <GerenciarAnuncio a={gerir} regras={r} media={m.medias[gerir.itemId]} onClose={() => setGerir(null)} onFeito={(res, texto) => {
        if (res) guardarPosse({ moedas: res.saldo, moedasGanhas: res.moedasGanhas, inventario: res.inventario });
        setGerir(null);
        avisar(texto);
        void carregar();
      }} />}
      {conf && sc && (
        <Modal title="Confirmar compra" onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Cancelar</Button>
            <Button disabled={ocupado || !m.podeUsar || m.moedasGanhas < conf.preco} onClick={() => void comprar(conf)}>{ocupado ? 'Comprando…' : `Comprar por ${fmt(conf.preco)} Gold`}</Button>
          </>}>
          <div class="lj-conf">
            <Amostra s={sc} size={120} />
            <p><b>{sc.nome}</b> · {NOME_RARIDADE[conf.raridade]} · de {conf.apelido}</p>
            <p>Custa {fmt(conf.preco)} Gold. Você tem {fmt(m.moedasGanhas)}; depois da compra: {fmt(Math.max(0, m.moedasGanhas - conf.preco))}.</p>
            {m.medias[conf.itemId] && <HistoricoPreco m={m.medias[conf.itemId]} preco={conf.preco} />}
            <p class="lj-nota">Itens comprados no Leilão podem ser vendidos de novo {r.esperaH} horas depois.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
