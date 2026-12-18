// Aba Lances do Leilão: leilões de 24 horas em que o maior lance leva o item. O Gold do lance fica guardado; se alguém
// cobrir, ele volta na hora (e chega um aviso). Mostra a hora em que termina, nunca um relógio correndo.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Icone, Modal, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, type LoteSrv, type MercadoSrv } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import { SetaTendencia } from './HistoricoPreco';
import { NOME_SITUACAO, erroLance, meusLances, quandoTermina, textoMeuLance, textoMeuLote } from './lances';

const fmt = (n: number) => n.toLocaleString('pt-BR');

export default function Lances({ m, avisar, recarregar, irVender }: { m: MercadoSrv; avisar: (t: string) => void; recarregar: () => void; irVender: () => void }) {
  const [alvo, setAlvo] = useState<LoteSrv | null>(null);
  const [valor, setValor] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [pulou, setPulou] = useState<string | null>(null);
  const gatilho = useRef<HTMLElement | null>(null);
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);
  useEffect(() => {
    if (!pulou) return;
    const t = setTimeout(() => setPulou(null), 1200);
    return () => clearTimeout(t);
  }, [pulou]);

  const now = Date.now();
  const abrir = (l: LoteSrv, el: HTMLElement) => { gatilho.current = el; setAlvo(l); setValor(String(l.minimo)); };

  const darLance = async () => {
    const token = lerConta()?.token;
    const s = alvo ? skinPorId(alvo.itemId) : undefined;
    if (!token || !alvo || !s || ocupado || erroLance(valor, alvo.minimo, m.moedasGanhas)) return;
    const n = Number(valor);
    setOcupado(true);
    try {
      const r = await economia.darLance(token, alvo.id, n);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas });
      if (!vivo.current) return;
      setAlvo(null);
      setPulou(alvo.id);
      somCompra();
      dispararConfete({ origem: gatilho.current ?? undefined, quantidade: 14 });
      avisar(`Seu lance de ${fmt(n)} Gold em ${s.nome} está ganhando. O leilão termina ${quandoTermina(r.lote?.fim ?? alvo.fim, Date.now())}; se alguém cobrir, seu Gold volta e você recebe um aviso.`);
      recarregar();
    } catch (e) {
      if (!vivo.current) return;
      // o leilão mudou (outro lance, terminou): fecha e mostra a lista nova, com o mínimo certo
      setAlvo(null);
      avisar(e instanceof ApiError && e.codigo ? `${e.message} Nada foi cobrado.` : 'Não deu para dar o lance agora. Nada foi cobrado; tente de novo daqui a pouco.');
      recarregar();
    } finally {
      if (vivo.current) setOcupado(false);
    }
  };

  const cancelar = async (l: LoteSrv) => {
    const token = lerConta()?.token;
    const s = skinPorId(l.itemId);
    if (!token || !s || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.cancelarLote(token, l.id);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (vivo.current) avisar(`Leilão de ${s.nome} cancelado. O item voltou para a sua Coleção.`);
    } catch (e) {
      if (vivo.current) avisar(e instanceof ApiError && e.codigo ? e.message : 'Não deu para cancelar agora. Tente de novo daqui a pouco.');
    } finally {
      if (vivo.current) { setOcupado(false); recarregar(); }
    }
  };

  const cartao = (l: LoteSrv) => {
    const s = skinPorId(l.itemId);
    if (!s) return null;
    const media = m.medias[l.itemId];
    const ganhando = l.situacao === 'ganhando';
    const falta = Math.max(0, l.minimo - m.moedasGanhas);
    return (
      <li key={l.id} class={`lj-item lj-lote cl-r-${l.raridade}${pulou === l.id ? ' lj-lote--pulou' : ''}${l.situacao ? ` lj-lote--${l.situacao}` : ''}`}>
        {l.situacao && <span class="lj-lote__selo">{NOME_SITUACAO[l.situacao]}</span>}
        <span class="lj-palco"><Amostra s={s} size={s.tipo === 'hans' ? 84 : 76} /></span>
        <span class="lj-item__nome">{s.nome}</span>
        <span class="cl-selo">{NOME_RARIDADE[l.raridade]}</span>
        <span class="lj-item__preco lj-lote__valor"><Icone de="star-fill" size={14} class="ico-inline" /> {fmt(l.lance ?? l.inicial)} Gold</span>
        <span class="lj-mc__de">{l.lance === null ? 'Lance inicial, ninguém deu lance' : l.qtdLances === 1 ? '1 lance' : `${l.qtdLances} lances`} · de {l.apelido}</span>
        <span class="lj-mc__de">Termina {quandoTermina(l.fim, now)}</span>
        {media && <span class="lj-mc__media">Média da semana: {fmt(media.media)} <SetaTendencia m={media} /></span>}
        {ganhando ? <button type="button" class="lj-btn" disabled>Você está na frente</button>
          : !m.podeUsar ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: Leilão ainda não liberado para você`}>Dar lance</button>
            : falta > 0 ? <button type="button" class="lj-btn" disabled aria-label={`${s.nome}: faltam ${falta} Gold para o lance mínimo`}>Faltam {fmt(falta)}</button>
              : <button type="button" class="lj-btn lj-btn--comprar" aria-label={`Dar lance em ${s.nome}, mínimo ${l.minimo} Gold`} onClick={(e) => abrir(l, e.currentTarget as HTMLElement)}>Dar lance</button>}
      </li>
    );
  };

  const linha = (l: LoteSrv, texto: string, extra?: preact.ComponentChildren) => {
    const s = skinPorId(l.itemId);
    if (!s) return null;
    return (
      <li key={l.id} class={`lj-mc__meu${l.situacao ? ` lj-lote--${l.situacao}` : ''}`}>
        <Amostra s={s} size={40} />
        <span class="lj-mc__meu-txt">
          <b>{s.nome}</b>{l.situacao && <> · <span class="lj-lote__tag">{NOME_SITUACAO[l.situacao]}</span></>}
          <small>{texto}</small>
        </span>
        {extra}
      </li>
    );
  };

  const meus = meusLances(m);
  const sa = alvo ? skinPorId(alvo.itemId) : undefined;
  const problema = alvo ? erroLance(valor, alvo.minimo, m.moedasGanhas) : null;

  return (
    <div class="lj-lances">
      <p class="lj-nota">Cada leilão fica aberto por 24 horas e o maior lance leva o item. Seu Gold fica guardado enquanto você está na frente; se alguém cobrir, ele volta na hora. Um lance nos últimos 5 minutos empurra o fim em 5 minutos, para todos terem a chance de responder.</p>
      {meus.length > 0 && (
        <section class="lj-mc__meus" aria-label="Seus lances">
          <h3 class="lj-mc__titulo">Seus lances</h3>
          <ul>{meus.map((l) => linha(l, textoMeuLance(l, now), l.situacao === 'coberto' && m.podeUsar
            ? <button type="button" class="lj-btn lj-btn--comprar" onClick={(e) => abrir(l, e.currentTarget as HTMLElement)} aria-label={`Dar outro lance em ${skinPorId(l.itemId)?.nome ?? 'item'}`}>Dar lance</button> : undefined))}</ul>
        </section>
      )}
      <h3 class="lj-mc__titulo">Leilões abertos</h3>
      {m.lotes.length
        ? <ul class="lj-grade" aria-label="Leilões abertos">{m.lotes.map(cartao)}</ul>
        : <p class="lj-nota">Nenhum leilão aberto agora. Você pode começar um: em <button type="button" class="jx-link lj-link" onClick={irVender}>Vender</button>, escolha um item e "Leilão com lances".</p>}
      {m.meusLotes.length > 0 && (
        <section class="lj-mc__meus" aria-label="Seus leilões">
          <h3 class="lj-mc__titulo">Seus leilões</h3>
          <ul>{m.meusLotes.map((l) => linha(l, textoMeuLote(l, now), l.estado === 'ativo' && l.qtdLances === 0
            ? <button type="button" class="lj-btn" disabled={ocupado} onClick={() => void cancelar(l)} aria-label={`Cancelar o leilão de ${skinPorId(l.itemId)?.nome ?? 'item'}`}>Cancelar</button> : undefined))}</ul>
          <p class="lj-nota">Depois do primeiro lance, o leilão não pode mais ser cancelado: quem deu o lance está contando com o item.</p>
        </section>
      )}
      {alvo && sa && (
        <Modal title="Dar lance" onClose={() => { if (!ocupado) setAlvo(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setAlvo(null)}>Voltar</Button>
            <Button disabled={ocupado || !!problema} onClick={() => void darLance()}>{ocupado ? 'Dando o lance…' : problema ? 'Dar lance' : `Dar lance de ${fmt(Number(valor))} Gold`}</Button>
          </>}>
          <div class="lj-conf">
            <Amostra s={sa} size={110} />
            <p><b>{sa.nome}</b> · {NOME_RARIDADE[alvo.raridade]} · de {alvo.apelido}</p>
            <p>{alvo.lance === null ? `Ninguém deu lance ainda. O lance inicial é ${fmt(alvo.inicial)} Gold.` : `O lance atual é ${fmt(alvo.lance)} Gold. O próximo precisa ser de pelo menos ${fmt(alvo.minimo)}.`}</p>
            <label class="lj-mc__preco">
              <span>Seu lance em Gold</span>
              <input type="number" inputMode="numeric" min={alvo.minimo} step={1} value={valor} onInput={(e) => setValor((e.currentTarget as HTMLInputElement).value)} aria-invalid={!!problema} />
            </label>
            {problema ? <p class="lj-msg">{problema}</p> : <p>Você tem {fmt(m.moedasGanhas)} Gold para lances; {fmt(Number(valor))} ficam guardados até o leilão terminar {quandoTermina(alvo.fim, now)} ou alguém cobrir.</p>}
            <p class="lj-nota">Se você ganhar, o item vai para a sua Coleção quando o leilão terminar e pode ser vendido de novo {m.regras.esperaH} horas depois.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
