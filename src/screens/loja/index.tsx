// Loja: duas moedas. Gold é ganho jogando e é a única que circula entre jogadores; Fragmentos são comprados na Play e
// valem só na Loja do jogo. Itens da Loja aceitam as duas (Fragmentos primeiro). Preço fixo e visível, confirmação
// antes de comprar. A posse vem do servidor (inventário); sem conta a Loja é só para ver.
// Ordem: Loja do jogo (vitrine e seções fixas), Comprar Fragmentos e a seção única Entre jogadores (link para o Leilão, trocas, envio).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Button, Card, Icone, IconLeilao, Modal, Mascot, Skeleton, dispararConfete } from '../../ui';
import { boardCss } from '../../ui/boards';
import { boardImage, getTheme } from '../../ui/themes';
import { earnedPrizes } from '../../ui/collection';
import { getSettings } from '../../platform/settings';
import { alternar, gravarEquipados, lerEquipados, liberadosPorInventario, type Equipados, type Slot, ACESSORIOS_LOJA } from '../../platform/acessorios';
import { getProgress } from '../../services';
import { loadSnapshot } from '../../platform';
import { kv } from '../train/logic';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarLoja, temConta, type LojaSrv } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { atualizarCarteira } from '../../online/carteiraSync';
import { lerEquipado, salvarEquipado } from '../../progress/titulos';
import { SeloTitulo, sincronizarTitulo } from '../profile/Titulos';
import { ContadorMoedas, useSaldos } from './ContadorMoedas';
import { textoDepois, textoPagamento } from './pagamento';
import CompraMoedas from './CompraMoedas';
import Vitrine from './Vitrine';
import Trocas from './Trocas';
import Envio from './Envio';
import { SECOES, catalogoLocal, estadoItem, montarVitrine, possuido, textoCompra, type ItemVenda } from './catalogo';
import { usePosse } from './usePosse';
import './loja.css';

const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

function Previa({ item }: { item: ItemVenda }) {
  switch (item.secao) {
    case 'temas': {
      const t = getTheme(item.ref);
      return (
        <span class="lj-prev lj-prev--tema" aria-hidden="true" style={{ background: t.palette.bg, borderColor: t.palette.border }}>
          <span style={{ background: t.palette.accent }} />
          <span style={{ background: `linear-gradient(135deg, ${t.palette['board-light']} 50%, ${t.palette['board-dark']} 50%)` }} />
        </span>
      );
    }
    case 'tabuleiros': return <span class="lj-prev lj-prev--tab" aria-hidden="true" style={{ '--lj-tab': boardCss(item.ref) ?? boardImage('#f0d9b5', '#b58863'), backgroundImage: boardCss(item.ref) ?? boardImage('#f0d9b5', '#b58863') }} />;
    case 'pecas': return <span class="lj-prev lj-prev--pecas" aria-hidden="true">{['wK', 'wQ', 'bN', 'bP'].map((f) => <img key={f} src={`${base}pieces/${item.ref}/${f}.svg`} alt="" width="38" height="38" loading="lazy" />)}</span>;
    case 'acessorios': {
      const a = ACESSORIOS_LOJA.find((x) => x.id === item.ref);
      return <span class="lj-prev lj-prev--acc" aria-hidden="true"><Mascot expression="feliz" size={64} acessorios={a ? ({ [a.slot]: a.id } as Equipados) : {}} decorative /></span>;
    }
    case 'titulos': return <span class="lj-prev lj-prev--tit"><SeloTitulo id={item.ref} /></span>;
  }
}

export default function Loja() {
  const logado = temConta();
  const { inventario } = usePosse();
  const saldos = useSaldos(false);
  const saldo = saldos ? saldos.gold + saldos.fragmentos : null;
  const [loja, setLoja] = useState<LojaSrv | null>(null);
  const [carregando, setCarregando] = useState(logado);
  const [erro, setErro] = useState(false);
  const [earned, setEarned] = useState<string[]>([]);
  const [conf, setConf] = useState<ItemVenda | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsgRaw] = useState('');
  const [, tick] = useState(0);
  const nMsg = useRef(0);
  const gatilho = useRef<HTMLElement | null>(null);
  const vivo = useRef(true);
  const setMsg = (t: string) => setMsgRaw(t + (nMsg.current++ % 2 ? '​' : '')); // texto igual de novo ainda é anunciado

  const store = getSettings();
  useEffect(() => store.subscribe(() => tick((n) => n + 1)), []);
  useEffect(() => {
    vivo.current = true;
    void (async () => {
      try { const p = getProgress(); const snap = await loadSnapshot(p); if (vivo.current) setEarned(earnedPrizes(snap.games)); } catch { /* sem prêmios: só o que é comprado */ }
    })();
    return () => { vivo.current = false; };
  }, []);
  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true); setErro(false);
    try {
      const [l] = await Promise.all([economia.loja(token).then(normalizarLoja), atualizarCarteira()]);
      if (!vivo.current) return;
      if (l) setLoja(l); else setErro(true);
    } catch { if (vivo.current) setErro(true); }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { void carregar(); }, []);

  const vitrine = useMemo(() => montarVitrine(catalogoLocal(), loja ? loja.itens : null, inventario), [loja, inventario.join('|')]);
  const ctx = { inventario, earned };
  const s = store.get();
  const eqAcc = lerEquipados(kv());
  const eqTit = lerEquipado();

  const equipado = (i: ItemVenda): boolean => {
    switch (i.secao) {
      case 'temas': return s.tema === i.ref;
      case 'tabuleiros': return s.tabuleiro === i.ref;
      case 'pecas': return s.pecas === i.ref;
      case 'acessorios': { const a = ACESSORIOS_LOJA.find((x) => x.id === i.ref); return !!a && eqAcc[a.slot as Slot] === a.id; }
      case 'titulos': return eqTit === i.ref;
    }
  };
  const equipar = (i: ItemVenda) => {
    switch (i.secao) {
      case 'temas': store.update({ tema: getTheme(i.ref).id, destaque: getTheme(i.ref).id }); break;
      case 'tabuleiros': store.update({ tabuleiro: i.ref }); break;
      case 'pecas': store.update({ pecas: i.ref }); break;
      case 'acessorios': { const n = alternar(eqAcc, i.ref, liberadosPorInventario(inventario)); gravarEquipados(kv(), n); break; }
      case 'titulos': { const novo = eqTit === i.ref ? null : i.ref; salvarEquipado(novo); sincronizarTitulo(novo); break; }
    }
    setMsg(equipado(i) ? `${i.nome} desequipado.` : `${i.nome} equipado.`);
    tick((n) => n + 1);
  };

  const comprar = async () => {
    const item = conf;
    const token = lerConta()?.token;
    if (!item || !token || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.comprarItem(token, item.id);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (!vivo.current) return;
      setConf(null);
      setMsg(textoCompra(item.nome, r.preco, r.jaTinha));
      if (!r.jaTinha) dispararConfete({ origem: gatilho.current ?? undefined, quantidade: 22 });
    } catch (e) {
      if (!vivo.current) return;
      const st = e instanceof ApiError ? e.status : 0;
      setConf(null);
      setMsg(st === 402 ? 'Você não tem Gold e Fragmentos suficientes. Nada foi cobrado.' : st === 404 ? 'Esse item não está mais à venda.' : 'Não deu para comprar agora. Nada foi cobrado; tente de novo daqui a pouco.');
      void atualizarCarteira();
    } finally { if (vivo.current) setOcupado(false); }
  };

  const irPara = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };

  const cartao = (i: ItemVenda) => {
    const tem = possuido(i, ctx);
    const est = estadoItem({ possuido: tem, logado, saldo, preco: i.preco });
    const on = tem && equipado(i);
    return (
      <li key={i.id} class={`lj-item${tem ? ' lj-item--meu' : ''}`}>
        <span class={`lj-palco lj-palco--${i.secao}`}><Previa item={i} /></span>
        <span class="lj-item__nome">{i.nome}</span>
        {est.t === 'possuido' ? <span class="lj-item__preco">{on ? 'Em uso' : 'Seu'}</span> : <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> {i.preco.toLocaleString('pt-BR')}</span>}
        {est.t === 'possuido' && <button type="button" class="lj-btn" aria-pressed={on} aria-label={`${on ? 'Desequipar' : 'Equipar'} ${i.nome}`} onClick={() => equipar(i)}>{on ? 'Equipado' : 'Equipar'}</button>}
        {est.t === 'comprar' && <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Comprar ${i.nome} por ${i.preco}, em Gold ou Fragmentos`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setConf(i); }}>Comprar</button>}
        {est.t === 'sem-saldo' && <button type="button" class="lj-btn" disabled aria-label={`${i.nome}: faltam ${est.faltam}`}>Faltam {est.faltam.toLocaleString('pt-BR')}</button>}
        {est.t === 'sem-conta' && <button type="button" class="lj-btn" disabled aria-label={`${i.nome}: entre na conta para comprar`}>Só ver</button>}
      </li>
    );
  };

  return (
    <div class="stack lj">
      <div class="lj-topo">
        <h1 class="screen-title">Loja</h1>
        <ContadorMoedas semLink />
      </div>
      {!logado && <p class="lj-nota lj-nota--aviso">Entre na conta para comprar. <a href="#/profile">Ir para o Perfil</a>. Por enquanto você pode olhar tudo; os preços abaixo são de referência.</p>}
      {logado && erro && <p class="lj-nota lj-nota--aviso" role="alert">Não consegui falar com o servidor. Você vê o que já é seu; <button type="button" class="jx-link lj-link" onClick={() => void carregar()}>tentar de novo</button>.</p>}
      {logado && loja?.evento && <p class="jx-evento">Evento: {loja.evento.nome}</p>}
      <nav class="lj-atalhos" aria-label="Partes da Loja">
        <button type="button" class="lj-mc__chip" onClick={() => irPara('lj-jogo')}>Loja do jogo</button>
        <button type="button" class="lj-mc__chip" onClick={() => irPara('lj-moedas-t')}>Comprar Fragmentos</button>
        {logado && <button type="button" class="lj-mc__chip" onClick={() => irPara('lj-entre')}>Entre jogadores</button>}
      </nav>
      <details class="lj-passos lj-moedas-info">
        <summary>Gold e Fragmentos: qual é a diferença?</summary>
        <ul>
          <li><b>Gold</b> você ganha jogando: missões, baú diário, vitórias e desmanche. Compra tudo da Loja, abre baús e é a moeda entre jogadores (Leilão, trocas e envio).</li>
          <li><b>Fragmentos</b> são comprados na Google Play. Compram tudo da Loja do jogo, mas ficam só com você: não vão para outros jogadores e não abrem baús.</li>
          <li>Numa compra da Loja, os Fragmentos são usados primeiro e o Gold completa o que faltar. Você vê antes de confirmar.</li>
        </ul>
      </details>
      {carregando && <Skeleton height="120px" label="Carregando a Loja" />}
      <section class="lj-sec" aria-labelledby="lj-jogo">
        <h2 id="lj-jogo" class="hub-sec__h" tabIndex={-1}>Loja do jogo</h2>
        <p class="lj-nota">Vale Gold e Fragmentos.</p>
        {logado && <Vitrine saldos={saldos} inventario={inventario} avisar={setMsg} />}
        {SECOES.map((sec) => {
          const itens = vitrine.filter((i) => i.secao === sec.id);
          if (!itens.length) return null;
          return (
            <Card key={sec.id} title={sec.nome}>
              <ul class="lj-grade" aria-label={sec.nome}>{itens.map(cartao)}</ul>
            </Card>
          );
        })}
        <p class="lj-nota">Nas seções fixas, preço fixo, sem sorteio e sem pressa: o que está aqui continua aqui. Comprou, é seu.</p>
      </section>
      <CompraMoedas pacotes={loja?.pacotes ?? null} />
      {logado && (
        <section class="lj-sec lj-entre" aria-labelledby="lj-entre">
          <h2 id="lj-entre" class="hub-sec__h" tabIndex={-1}>Entre jogadores</h2>
          <p class="lj-nota">Tudo o que passa de um jogador para outro é só com Gold: comprar e vender no Leilão, trocar itens com amigos e enviar Gold. Fragmentos não circulam entre contas.</p>
          <a class="lj-leilao-link" href="#/leilao">
            <IconLeilao />
            <span><b>Leilão</b><small>Compre e venda itens com outros jogadores, ou peça um item pelo preço que você quer pagar.</small></span>
            <span aria-hidden="true">›</span>
          </a>
          <Trocas avisar={setMsg} />
          <Envio avisar={setMsg} />
        </section>
      )}
      <div class="sr-only" role="status" aria-live="polite">{msg}</div>
      {msg && <p class="lj-msg" aria-hidden="true">{msg}</p>}
      {conf && (
        <Modal title="Confirmar compra" onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Cancelar</Button>
            <Button disabled={ocupado} onClick={() => void comprar()}>{ocupado ? 'Comprando…' : `Comprar por ${conf.preco.toLocaleString('pt-BR')}`}</Button>
          </>}>
          <div class="lj-conf">
            <Previa item={conf} />
            <p><b>{conf.nome}</b></p>
            <p>Custa {conf.preco.toLocaleString('pt-BR')}. {saldos && textoPagamento(conf.preco, saldos)}</p>
            {saldos && <p class="lj-nota">{textoDepois(conf.preco, saldos)}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
