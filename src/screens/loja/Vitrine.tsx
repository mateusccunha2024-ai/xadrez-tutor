// Vitrine da rodada: 6 itens da coleção com preço fixo, trocados às 00h e às 12h (Brasília) e iguais para todo mundo.
// Público com menores: sem contagem regressiva correndo; só o horário da próxima troca, e os itens voltam em outras rodadas.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, Icone, Modal, Skeleton, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarVitrine, temConta, type OfertaVitrine, type VitrineSrv } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { textoDepois, textoPagamento, type Saldos } from './pagamento';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import '../colecao/colecao.css';
import { descontoPct, relampagoAtiva, textoAte } from './relampago';

const hora = (iso: string) => {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
};

export default function Vitrine({ saldos, inventario, avisar }: { saldos: Saldos | null; inventario: string[]; avisar: (t: string) => void }) {
  const saldo = saldos ? saldos.gold + saldos.fragmentos : null;
  const [v, setV] = useState<VitrineSrv | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [erro, setErro] = useState(false);
  const [conf, setConf] = useState<OfertaVitrine | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const gatilho = useRef<HTMLElement | null>(null);
  const vivo = useRef(true);

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true); setErro(false);
    try {
      const r = normalizarVitrine(await economia.vitrine(token));
      if (!vivo.current) return;
      if (r) setV(r); else setErro(true);
    } catch (e) {
      // vitrine desligada pela administração: some sem alarde
      if (vivo.current) { if (e instanceof ApiError && e.codigo === 'vitrine_fechada') setV(null); else setErro(true); }
    }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { vivo.current = true; void carregar(); return () => { vivo.current = false; }; }, []);
  // a oferta relâmpago troca na hora cheia: recarrega sozinho quando ela acaba
  useEffect(() => {
    if (!v?.relampago) return;
    const falta = Date.parse(v.relampago.fimEm) - Date.now();
    if (!(falta > 0) || falta > 2 * 3600_000) return;
    const t = setTimeout(() => { if (vivo.current) void carregar(); }, falta + 1500);
    return () => clearTimeout(t);
  }, [v?.relampago?.fimEm]);

  const comprar = async (o: OfertaVitrine) => {
    const token = lerConta()?.token;
    const s = skinPorId(o.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.comprarVitrine(token, o.vaga, o.itemId);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (!vivo.current) return;
      setConf(null);
      avisar(o.presente ? `${s.nome} é seu, de presente. Ele está na sua Coleção.` : `Comprado: ${s.nome} por ${r.preco.toLocaleString('pt-BR')}. Ele está na sua Coleção.`);
      somCompra();
      dispararConfete({ origem: gatilho.current ?? undefined, quantidade: 22 });
    } catch (e) {
      if (!vivo.current) return;
      setConf(null);
      const cod = e instanceof ApiError ? e.codigo : undefined;
      if (cod === 'vitrine_mudou') { avisar(o.vaga === v?.relampago?.vaga ? 'A oferta relâmpago acabou de trocar. Nada foi cobrado; veja a nova.' : 'A vitrine acabou de mudar. Nada foi cobrado; veja as ofertas novas.'); void carregar(); }
      else if (cod === 'saldo_insuficiente') avisar('Você não tem Gold e Fragmentos suficientes. Nada foi cobrado.');
      else if (cod === 'ja_tem') avisar(`${s.nome} já era seu. Nada foi cobrado.`);
      else avisar('Não deu para comprar agora. Nada foi cobrado; tente de novo daqui a pouco.');
    } finally { if (vivo.current) setOcupado(false); }
  };

  if (!temConta()) return null;
  if (carregando && !v) return <Skeleton height="120px" label="Carregando a vitrine" />;
  if (erro && !v) return null; // o aviso de conexão da Loja já aparece logo acima
  if (!v || (!v.ofertas.length && !v.relampago)) return null;

  const cartao = (o: OfertaVitrine) => {
    const s = skinPorId(o.itemId);
    if (!s) return null;
    const tem = inventario.includes(o.itemId);
    const falta = Math.max(0, o.preco - (saldo ?? 0));
    return (
      <li key={o.vaga} class={`lj-item lj-vitrine__item cl-r-${o.raridade}${tem ? ' lj-item--meu' : ''}`}>
        {o.presente && <span class="lj-vitrine__fita">Presente</span>}
        <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
        <span class="lj-item__nome">{s.nome}</span>
        <span class="cl-selo">{NOME_RARIDADE[o.raridade]}</span>
        {tem ? <span class="lj-item__preco">Seu</span>
          : o.presente ? <span class="lj-item__preco">Grátis</span>
            : <span class="lj-item__preco"><Icone de="star-fill" size={14} class="ico-inline" /> {o.preco.toLocaleString('pt-BR')}</span>}
        {tem ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: já é seu`}>Na Coleção</button>
          : o.presente ? <button type="button" class="lj-btn lj-btn--comprar" disabled={ocupado} aria-label={`Pegar ${s.nome} de presente`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; void comprar(o); }}>Pegar</button>
            : falta > 0 ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: faltam ${falta}`}>Faltam {falta.toLocaleString('pt-BR')}</button>
              : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Comprar ${s.nome} por ${o.preco}, em Gold ou Fragmentos`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setConf(o); }}>Comprar</button>}
      </li>
    );
  };

  const rel = v.relampago && relampagoAtiva(v.relampago, Date.now()) ? v.relampago : null;
  const cartaoRelampago = () => {
    if (!rel) return null;
    const s = skinPorId(rel.itemId);
    if (!s) return null;
    const tem = inventario.includes(rel.itemId);
    const falta = Math.max(0, rel.preco - (saldo ?? 0));
    return (
      <div class={`lj-relampago cl-r-${rel.raridade}${tem ? ' lj-item--meu' : ''}`} role="group" aria-label={`Oferta relâmpago: ${s.nome}, ${descontoPct(rel)}% mais barato, ${textoAte(rel.fimEm)}`}>
        <span class="lj-relampago__raio" aria-hidden="true"><Icone de="bolt" size={18} /></span>
        <span class="lj-relampago__tit">Oferta relâmpago <span class="lj-relampago__off">-{descontoPct(rel)}%</span></span>
        <span class="lj-palco lj-relampago__palco"><Amostra s={s} size={s.tipo === 'hans' ? 92 : 84} /></span>
        <span class="lj-relampago__txt">
          <span class="lj-item__nome">{s.nome}</span>
          <span class="cl-selo">{NOME_RARIDADE[rel.raridade]}</span>
          <span class="lj-relampago__precos"><s>{rel.precoCheio.toLocaleString('pt-BR')}</s> <b><Icone de="star-fill" size={14} class="ico-inline" /> {rel.preco.toLocaleString('pt-BR')}</b></span>
          <span class="lj-relampago__ate"><Icone de="clock" size={14} class="ico-inline" /> {textoAte(rel.fimEm)}</span>
        </span>
        {tem ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: já é seu`}>Na Coleção</button>
          : falta > 0 ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: faltam ${falta}`}>Faltam {falta.toLocaleString('pt-BR')}</button>
            : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Comprar ${s.nome} por ${rel.preco}, em Gold ou Fragmentos`} onClick={(e) => { gatilho.current = e.currentTarget as HTMLElement; setConf(rel); }}>Comprar</button>}
      </div>
    );
  };

  const sc = conf ? skinPorId(conf.itemId) : undefined;
  return (
    <Card title="Vitrine da rodada">
      <p class="lj-nota">Seis itens da Coleção com preço fixo, pagos com Gold ou Fragmentos. A vitrine muda às 00h e às 12h; a próxima chega às {hora(v.proximaEm)}. Os itens voltam em outras rodadas.</p>
      {cartaoRelampago()}
      {rel && <p class="lj-nota">A oferta relâmpago muda a cada hora cheia, com 40% de desconto num item épico, mítico ou lendário.</p>}
      {v.ofertas.length > 0 && <ul class="lj-grade" aria-label="Vitrine da rodada">{v.ofertas.map(cartao)}</ul>}
      <p class="lj-nota">O presente e os itens comprados com Fragmentos ficam presos à sua conta: não podem ser desmanchados.</p>
      {conf && sc && (
        <Modal title="Confirmar compra" onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Cancelar</Button>
            <Button disabled={ocupado} onClick={() => void comprar(conf)}>{ocupado ? 'Comprando…' : `Comprar por ${conf.preco.toLocaleString('pt-BR')}`}</Button>
          </>}>
          <div class="lj-conf">
            <Amostra s={sc} size={120} />
            <p><b>{sc.nome}</b> · {NOME_RARIDADE[conf.raridade]}</p>
            <p>Custa {conf.preco.toLocaleString('pt-BR')}. {saldos && textoPagamento(conf.preco, saldos)}</p>
            {saldos && <p class="lj-nota">{textoDepois(conf.preco, saldos)}</p>}
            {saldos && saldos.fragmentos > 0 && <p class="lj-nota">Como a compra usa Fragmentos, o item fica preso à sua conta.</p>}
          </div>
        </Modal>
      )}
    </Card>
  );
}
