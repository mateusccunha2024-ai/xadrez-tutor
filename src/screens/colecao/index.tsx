// Coleção: baús, inventário e moedas. O sorteio é do servidor; aqui só mostramos.
// Público com menores: sem contagem regressiva, sem aviso de "baú esperando" e chances sempre à mostra.
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, COR_ITEM, Modal, RecompensaPalco, Skeleton, chuvaDeMoedas, reservarGold, type GanhoGold, type PremioFx } from '../../ui';
import { useLocation } from '../../app/router';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarCopias, temConta, type Carteira } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';
import { guardarPosse } from '../../online/posse';
import { getSettings } from '../../platform';
import { alternar, gravarEquipados, lerEquipados, liberadosPorInventario, acessorioPorId, type Equipados } from '../../platform/acessorios';
import { kv } from '../train/logic';
import {
  BAUS, EXCLUSIVOS, GARANTIA_EPICO, LIMITE_GRATIS_DIA, MOEDAS_REPETIDO, NOME_RARIDADE, RARIDADES_SKIN, SKINS, TIPOS_BAU, VITORIAS_POR_BAU, DIAS_POR_BAU_REAL,
  type RaridadeSkin, type Skin, type TipoBau, type TipoSkin,
} from '../../../server/src/economia/skins';
import { COLECOES } from '../../../server/src/economia/historia';
import { BOTS_PADRAO, INICIO_FAIXA } from '../../../server/src/economia/bots';
import { somCompra, somMoedas } from '../../platform/sound';
import { usePosse } from '../loja/usePosse';
import CompraMoedas from '../loja/CompraMoedas';
import VenderMercado from '../loja/VenderMercado';
import Abertura from './Abertura';
import { opcoesAbrir, type Resultado } from './aberturaLote';
import Amostra from './Amostra';
import { BAU_FORJA, COPIAS_FORJA, podeForjar, raridadeAcima } from './forja';
import { BRILHO, atrasoBrilho, itensNovos, lerVistosColecao, marcarVistosColecao } from './brilho';
import BauArte from './BauArte';
import Conjuntos from './Conjuntos';
import { prontosDe } from './conjuntos';
import '../loja/loja.css';
import './colecao.css';

type Aba = 'baus' | 'itens' | 'moedas';
const ABAS: [Aba, string][] = [['baus', 'Baús'], ['itens', 'Inventário'], ['moedas', 'Carteira']];
const TIPOS: [TipoSkin | '', string][] = [
  ['', 'Todos os itens'],
  ['hans', 'Acessórios do Clever Hans'],
  ['tabuleiro', 'Tabuleiros'],
  ['fundo', 'Planos de fundo'],
  ['pecas', 'Peças de jogo'],
];
const ICONE_TIPO: Record<TipoSkin | '', string> = { '': '▦', hans: '♘', tabuleiro: '▩', fundo: '▧', pecas: '♟' };
const PLURAL: Record<RaridadeSkin, string> = { comum: 'Comuns', raro: 'Raros', epico: 'Épicos', mitico: 'Míticos', lendario: 'Lendários' };
const NOME_TIPO: Record<TipoSkin, string> = { tabuleiro: 'Tabuleiro', pecas: 'Peças de jogo', hans: 'Acessório do Clever Hans', fundo: 'Plano de fundo' };
const SLOT_NOME: Record<string, string> = { cabeca: 'Cabeça', rosto: 'Rosto', pescoco: 'Pescoço', moldura: 'Moldura', efeito: 'Efeito' };
const POR_PAGINA = 60;
const nomeColecao = (id?: string) => COLECOES.find((c) => c.id === id)?.nome;
const pct = (decimos: number) => `${(decimos / 10).toLocaleString('pt-BR')}%`;

function descricaoTipo(s: Skin): string {
  if (s.tipo !== 'hans') return NOME_TIPO[s.tipo];
  const a = acessorioPorId(s.ref);
  return a ? `Clever Hans · ${SLOT_NOME[a.slot] ?? 'Especial'}` : 'Clever Hans';
}

function Chances({ tipo, onClose }: { tipo: TipoBau; onClose: () => void }) {
  return (
    <Modal title={`Chances: ${BAUS[tipo].nome}`} onClose={onClose} actions={<Button onClick={onClose}>Entendi</Button>}>
      <table class="cl-chances">
        <thead><tr><th>Raridade</th><th>Chance</th><th>Repetido vira</th></tr></thead>
        <tbody>
          {RARIDADES_SKIN.map((r) => (
            <tr key={r} class={`cl-r-${r}`}><td><span class="cl-selo">{NOME_RARIDADE[r]}</span></td><td>{pct(BAUS[tipo].chances[r])}</td><td>{MOEDAS_REPETIDO[r]} Gold</td></tr>
          ))}
        </tbody>
      </table>
      <p class="cl-nota">Garantia: depois de {GARANTIA_EPICO} baús seguidos sem Épico ou melhor, o próximo traz um Épico, Mítico ou Lendário. Dentro da raridade, todos os itens têm a mesma chance.</p>
    </Modal>
  );
}

/** Ficha do item: o que é, de onde vem e a história dele. `extras` = cópias além da que está na coleção. */
function Ficha({ s, meu, preso, uso, extras, onClose, onDesmanchar, onVender, onForjar }: {
  s: Skin; meu: boolean; preso: boolean; uso: boolean; extras: number; onClose: () => void; onDesmanchar: (qtd: number) => Promise<void>; onVender: () => void; onForjar: () => Promise<void>;
}) {
  const fontes = TIPOS_BAU.filter((t) => BAUS[t].chances[s.r] > 0);
  const [confirmar, setConfirmar] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const valor = MOEDAS_REPETIDO[s.r];
  // com cópias extras, só elas saem (o item continua na coleção); sem extras, o próprio item sai, se não estiver preso nem em uso
  const podeItem = meu && extras === 0 && !preso && !uso;
  const desmanchar = async (qtd: number) => { setOcupado(true); try { await onDesmanchar(qtd); } finally { setOcupado(false); } };
  const [forja, setForja] = useState(false);
  const acima = raridadeAcima(s.r);
  const forjar = meu && podeForjar(s.r, extras, preso, uso);
  if (forja && acima) {
    // a cópia da coleção só entra se faltar extra; aí o item sai da coleção
    const saiDaColecao = extras < COPIAS_FORJA;
    return (
      <Modal title="Forjar?" onClose={() => { if (!ocupado) setForja(false); }}
        actions={<>
          <Button variant="ghost" disabled={ocupado} onClick={() => setForja(false)}>Cancelar</Button>
          <Button disabled={ocupado} onClick={() => { setOcupado(true); void onForjar().finally(() => setOcupado(false)); }}>{ocupado ? 'Forjando…' : `Forjar 1 item ${NOME_RARIDADE[acima]}`}</Button>
        </>}>
        <p>{COPIAS_FORJA} cópias de <b>{s.nome}</b> viram 1 item <b>{NOME_RARIDADE[acima]}</b> sorteado, de preferência um que você ainda não tem.</p>
        {saiDaColecao ? <p class="cl-nota">A cópia da sua coleção também entra, então {s.nome} sai da Coleção.</p> : <p class="cl-nota">{s.nome} continua na sua Coleção.</p>}
      </Modal>
    );
  }
  if (confirmar) {
    const moedas = valor * confirmar;
    return (
      <Modal title={extras ? 'Desmanchar cópias?' : 'Desmanchar item?'} onClose={() => { if (!ocupado) setConfirmar(0); }}
        actions={<>
          <Button variant="ghost" disabled={ocupado} onClick={() => setConfirmar(0)}>Cancelar</Button>
          <Button disabled={ocupado} onClick={() => void desmanchar(confirmar)}>{ocupado ? 'Desmanchando…' : `Desmanchar por ${moedas} Gold`}</Button>
        </>}>
        {extras
          ? <p>{confirmar === 1 ? 'Uma cópia extra' : `${confirmar} cópias extras`} de <b>{s.nome}</b> {confirmar === 1 ? 'vira' : 'viram'} {moedas} Gold. O item continua na sua Coleção.</p>
          : <p><b>{s.nome}</b> sai da sua Coleção e vira {moedas} Gold. Para ter o item de novo, só por baú ou vitrine.</p>}
      </Modal>
    );
  }
  return (
    <Modal title={s.nome} onClose={onClose} actions={<>
      {meu && extras > 0 && <Button variant="ghost" onClick={() => setConfirmar(1)}>Desmanchar 1 cópia ({valor} Gold)</Button>}
      {meu && extras > 1 && <Button variant="ghost" onClick={() => setConfirmar(extras)}>Desmanchar as {extras} cópias ({valor * extras} Gold)</Button>}
      {podeItem && <Button variant="ghost" onClick={() => setConfirmar(1)}>Desmanchar ({valor} Gold)</Button>}
      {meu && (extras > 0 || podeItem) && <Button variant="ghost" onClick={onVender}>Vender no Leilão</Button>}
      {forjar && acima && <Button variant="secondary" onClick={() => setForja(true)}>Forjar {COPIAS_FORJA} → 1 {NOME_RARIDADE[acima]}</Button>}
      <Button onClick={onClose}>Fechar</Button>
    </>}>
      <div class={`cl-item cl-item--detalhe cl-r-${s.r}${meu ? '' : ' cl-item--falta'} cl-detalhe`}>
        <span class="cl-item__arte"><Amostra s={s} size={s.tipo === 'hans' ? 152 : 132} />{!meu && <Cadeado />}</span>
        <span class="cl-selo">{NOME_RARIDADE[s.r]}</span>
        <p class="cl-detalhe__tipo">{descricaoTipo(s)}{s.col && <> · {nomeColecao(s.col)}</>}</p>
        <p>Sai em: <b>{fontes.map((t) => BAUS[t].nome).join(' ou ')}</b></p>
        {meu && extras > 0 && <p>Você tem <b>{extras + 1} cópias</b>: uma na coleção e {extras === 1 ? '1 extra' : `${extras} extras`}, que vieram de baús repetidos.</p>}
        {s.saiba && <div class="cl-saiba"><b>Saiba mais</b><p>{s.saiba}</p></div>}
        {meu && acima && !forjar && extras > 0 && <p class="cl-nota">Com {COPIAS_FORJA} cópias livres você forja 1 item {NOME_RARIDADE[acima]}.</p>}
        {meu && preso && <p class="cl-nota">A cópia da sua coleção está presa à conta (presente, item dado pela equipe ou compra com Fragmentos) e não pode ser desmanchada.{extras > 0 && ' As cópias extras podem.'}</p>}
        {meu && !preso && uso && extras === 0 && <p class="cl-nota">Tire o item de uso para poder desmanchá-lo.</p>}
      </div>
    </Modal>
  );
}

const Cadeado = () => (
  <svg class="cl-cadeado" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M7 10V8a5 5 0 0 1 10 0v2" fill="none" stroke="currentColor" stroke-width="2.4" />
    <rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor" />
  </svg>
);

/** Coloca o item em uso (ou tira, no caso do Hans). */
function usar(s: Skin, inventario: string[]) {
  if (s.tipo === 'tabuleiro') getSettings().update({ tabuleiro: s.ref });
  else if (s.tipo === 'pecas') getSettings().update({ pecas: s.ref });
  else if (s.tipo === 'fundo') getSettings().update({ papel: s.ref });
  else gravarEquipados(kv(), alternar(lerEquipados(kv()), s.ref, liberadosPorInventario(inventario)));
}
function emUso(s: Skin, eq: Equipados): boolean {
  const c = getSettings().get();
  if (s.tipo === 'tabuleiro') return c.tabuleiro === s.ref;
  if (s.tipo === 'pecas') return c.pecas === s.ref;
  if (s.tipo === 'fundo') return c.papel === s.ref;
  const a = acessorioPorId(s.ref);
  return !!a && eq[a.slot] === s.ref;
}

export default function Colecao() {
  const { query } = useLocation();
  const posse = usePosse(false);
  const [aba, setAba] = useState<Aba>((query.aba as Aba) || 'baus');
  const [carteira, setCarteira] = useState<Carteira | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [chances, setChances] = useState<TipoBau | null>(null);
  const [abrindo, setAbrindo] = useState<{ bau: TipoBau; qtd: number; rs: Resultado[] | null; titulo?: string } | null>(null);
  const [tipo, setTipo] = useState<TipoSkin | ''>('');
  const [raridade, setRaridade] = useState<RaridadeSkin | ''>('');
  const [ficha, setFicha] = useState<Skin | null>(null);
  const [vender, setVender] = useState<Skin | null>(null);
  const [colecao, setColecao] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [pegando, setPegando] = useState(false);
  const [festaConj, setFestaConj] = useState<{ col: string; ate: number; premios: PremioFx[]; ganho: GanhoGold } | null>(null);
  const [, redesenhar] = useState(0);

  const carregar = () => atualizarCarteira().then((c) => { setCarteira(c); setCarregando(false); });
  useEffect(() => { void carregar(); }, []);

  // prévia só para desenvolvimento: #/colecao?demo=lendario (não existe no app publicado)
  useEffect(() => {
    if (!import.meta.env.DEV || !query.demo) return;
    const s = SKINS.find((x) => x.r === query.demo && (!query.tipo || x.tipo === query.tipo));
    if (!s) return;
    const um = (x: Skin, rep = !!query.rep): Resultado => ({ item: x.id, raridade: x.r, repetido: rep, moedas: rep ? MOEDAS_REPETIDO[x.r] : 0 });
    const qtd = Math.max(1, Math.min(99, Number(query.qtd) || 1)); // #/colecao?demo=epico&qtd=10
    const resto = Array.from({ length: qtd - 1 }, (_, i) => um(SKINS[(i * 7) % SKINS.length], i % 3 === 0));
    setAbrindo({ bau: s.r === 'lendario' ? 'real' : 'madeira', qtd, rs: [...resto, um(s)] });
  }, [query.demo, query.tipo, query.qtd]);

  const inventario = carteira?.inventario ?? posse.inventario;
  // Itens que entraram desde a última visita ganham o selo "Novo!" até a próxima vez que a tela abrir.
  const [vistosAntes] = useState(() => lerVistosColecao(lerConta()?.id));
  const novos = itensNovos(inventario, vistosAntes);
  useEffect(() => { marcarVistosColecao(lerConta()?.id, inventario); }, [inventario.join(',')]);

  const copias = carteira?.copias ?? {};
  const extrasDe = (id: string) => copias[id] ?? 0;

  const desmanchar = async (s: Skin, qtd: number) => {
    const token = lerConta()?.token;
    if (!token) return;
    const eramExtras = extrasDe(s.id) >= qtd;
    try {
      const r = await economia.desmanchar(token, s.id, qtd);
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      setCarteira((c) => (c ? { ...c, moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario, vinculados: r.vinculados, copias: normalizarCopias(r.copias) } : c));
      setFicha(null);
      setErro('');
      somMoedas(Math.min(6, 2 + qtd));
      setAviso(!eramExtras ? `${s.nome} foi desmanchado e virou ${r.moedas} Gold.`
        : qtd === 1 ? `Uma cópia extra de ${s.nome} virou ${r.moedas} Gold. O item continua na sua Coleção.`
          : `${qtd} cópias extras de ${s.nome} viraram ${r.moedas} Gold. O item continua na sua Coleção.`);
    } catch (e) {
      setFicha(null);
      setErro(e instanceof ApiError && e.codigo === 'item_preso' ? 'Esse item está preso à sua conta e não pode ser desmanchado.' : 'Não deu para desmanchar agora. Nada mudou; tente de novo daqui a pouco.');
      void carregar();
    }
  };
  const forjar = async (s: Skin) => {
    const token = lerConta()?.token;
    if (!token) return;
    const acima = raridadeAcima(s.r);
    if (!acima) return;
    setFicha(null);
    setErro('');
    setAviso('');
    setAbrindo({ bau: BAU_FORJA[acima], qtd: 1, rs: null, titulo: 'Forja' });
    try {
      const r = await economia.forjar(token, s.id);
      guardarPosse({ inventario: r.inventario });
      setCarteira((c) => (c ? { ...c, inventario: r.inventario, vinculados: r.vinculados, copias: normalizarCopias(r.copias) } : c));
      setAbrindo({ bau: BAU_FORJA[r.raridade], qtd: 1, titulo: 'Forja', rs: [{ item: r.item, raridade: r.raridade, repetido: !r.novo, moedas: 0, copia: !r.novo }] });
    } catch (e) {
      setAbrindo(null);
      const c = e instanceof ApiError ? e.codigo : '';
      setErro(c === 'item_preso' ? 'Esse item não pode ir para a forja.' : c === 'copias_insuficientes' ? `Faltam cópias livres: a forja pede ${COPIAS_FORJA}.` : c === 'copias_cheias' || c === 'inventario_cheio' ? 'Não coube o item novo na sua Coleção. Nada mudou.' : 'Não deu para forjar agora. Nada mudou; tente de novo daqui a pouco.');
      void carregar();
    }
  };
  const feitosDe = (col: string) => carteira?.conjuntos?.[col] ?? 0;
  /** Pega os prêmios da coleção em ordem, do próximo até `ate`. Para no primeiro erro; o que já saiu fica. */
  const pegarConjunto = async (col: string, ate: number) => {
    const token = lerConta()?.token;
    if (!token || pegando) return;
    setPegando(true);
    setErro('');
    setAviso('');
    let gold = 0;
    let item: string | null = null;
    let ultimo = -1;
    try {
      for (let m = feitosDe(col); m <= ate; m++) {
        const r = await economia.conjunto(token, col, m);
        gold += r.gold;
        item = r.item ?? item;
        ultimo = m;
        guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
        setCarteira((c) => (c ? { ...c, moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario, vinculados: r.vinculados, conjuntos: normalizarCopias(r.conjuntos), ...(r.copias ? { copias: normalizarCopias(r.copias) } : {}) } : c));
      }
    } catch (e) {
      const c = e instanceof ApiError ? e.codigo : '';
      setErro(c === 'inventario_cheio' ? 'Sua Coleção está cheia: desmanche um item para caber a moldura. Nada mudou.'
        : c === 'colecao_incompleta' ? 'Ainda faltam itens para esse prêmio.' : 'Não deu para pegar o prêmio agora. Nada mudou; tente de novo daqui a pouco.');
      void carregar();
    } finally {
      setPegando(false);
    }
    if (ultimo < 0) return;
    const ex = item ? EXCLUSIVOS.find((x) => x.id === item) : undefined;
    const premios: PremioFx[] = [{ tipo: 'gold', qtd: gold, texto: 'Gold' }];
    if (ex) premios.push({ tipo: 'item', texto: ex.nome, cor: COR_ITEM[ex.r], nota: 'Exclusiva' });
    setFestaConj({ col, ate: ultimo, premios, ganho: reservarGold(gold) });
  };
  const fecharFestaConj = () => {
    if (!festaConj) return;
    chuvaDeMoedas({ de: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, ganho: festaConj.ganho });
    setFestaConj(null);
  };
  const baus = carteira?.baus;
  const ganhas = carteira?.moedasGanhas;
  const eq = lerEquipados(kv());

  async function agir(acao: 'abrir' | 'comprar', bau: TipoBau, qtd = 1) {
    const token = lerConta()?.token;
    if (!token) return;
    setErro('');
    setAviso('');
    if (acao === 'abrir') setAbrindo({ bau, qtd, rs: null });
    try {
      const j = await economia.bauSkin(token, acao, bau, acao === 'abrir' ? qtd : undefined);
      guardarPosse({ moedas: j.saldo, moedasGanhas: j.moedasGanhas, inventario: j.inventario });
      setCarteira((c) => c && { ...c, moedas: j.saldo, inventario: j.inventario, baus: j.baus, moedasGanhas: j.moedasGanhas, ...(j.copias ? { copias: normalizarCopias(j.copias) } : {}) });
      if (acao === 'comprar') { somCompra(); setAviso(`${BAUS[bau].nome} comprado. Toque nele para abrir.`); }
      if (acao === 'abrir') {
        const rs: Resultado[] = j.aberturas?.length
          ? j.aberturas.map((x) => ({ item: x.item, raridade: x.raridade, repetido: !!x.repetido, moedas: x.moedas ?? 0, garantido: x.garantido, copia: !!x.copia }))
          : j.item && j.raridade ? [{ item: j.item, raridade: j.raridade, repetido: !!j.repetido, moedas: j.moedas ?? 0, garantido: j.garantido, copia: !!j.copia }] : [];
        if (rs.length) setAbrindo({ bau, qtd, rs }); else { setAbrindo(null); void carregar(); }
      }
    } catch (e) {
      setAbrindo(null);
      setErro(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo.');
      void carregar();
    }
  }

  const tenho = SKINS.filter((s) => inventario.includes(s.id)).length;
  const daColecao = SKINS.filter((s) => !colecao || (s.col ?? 'originais') === colecao);
  const doTipo = daColecao.filter((s) => !tipo || s.tipo === tipo);
  const contar = (l: Skin[]) => `${l.filter((s) => inventario.includes(s.id)).length}/${l.length}`;
  const lista = doTipo.filter((s) => !raridade || s.r === raridade)
    .sort((a, b) => Number(inventario.includes(b.id)) - Number(inventario.includes(a.id)));

  return (
    <div class="stack cl">
      <h1 class="screen-title">Coleção</h1>
      <div class="cl-abas" role="tablist" aria-label="Seções da coleção">
        {ABAS.map(([id, nome]) => <button key={id} type="button" role="tab" aria-selected={aba === id} class="chip" onClick={() => setAba(id)}>{nome}</button>)}
      </div>
      {erro && <p class="cl-erro" role="alert">{erro}</p>}
      {aviso && <p class="cl-nota" role="status">{aviso}</p>}

      {aba === 'baus' && (
        <>
          {!temConta() && <Card title="Entre na sua conta"><p>Os baús ficam guardados na sua conta. Crie ou entre em uma no <a href="#/profile">Perfil</a>.</p></Card>}
          {carregando && <Skeleton height="120px" label="Carregando seus baús" />}
          {temConta() && !carregando && !baus && <p class="cl-erro" role="alert">Não deu para carregar seus baús. <button type="button" class="chip" onClick={() => { setCarregando(true); void carregar(); }}>Tentar de novo</button></p>}
          <div class="cl-baus">
            {TIPOS_BAU.map((t) => {
              const n = baus?.[t] ?? 0;
              return (
                <Card key={t} title={BAUS[t].nome}>
                  <div class="cl-bauitem">
                    <button type="button" class="cl-bau-toque" data-tem={n > 0} disabled={!!abrindo}
                      aria-label={n ? `Abrir ${BAUS[t].nome}. Você tem ${n}.` : `Ver as chances do ${BAUS[t].nome}. Você não tem nenhum.`}
                      onClick={() => (n ? void agir('abrir', t) : setChances(t))}>
                      <BauArte tipo={t} size={112} />
                      {baus && <span class="cl-bau-toque__qtd" data-zero={!n} aria-hidden="true">×{n}</span>}
                    </button>
                    <b class="cl-qtd">{baus ? `Você tem ${n}` : ''}</b>
                    {n > 0 ? (
                      <div class="cl-abrir-qtd" role="group" aria-label={`Quantos ${BAUS[t].nome} abrir`}>
                        {opcoesAbrir(n).map((o) => (
                          <Button key={o.qtd} full variant={o.qtd === 1 ? 'primary' : 'secondary'} disabled={!!abrindo} onClick={() => void agir('abrir', t, o.qtd)}>{o.rotulo}</Button>
                        ))}
                      </div>
                    ) : <Button full disabled>Abrir</Button>}
                    <Button full variant="secondary" disabled={!baus || (ganhas ?? 0) < BAUS[t].preco} onClick={() => void agir('comprar', t)}>Comprar por {BAUS[t].preco} Gold</Button>
                    <button type="button" class="chip" onClick={() => setChances(t)}>Chances</button>
                  </div>
                </Card>
              );
            })}
          </div>
          {baus && (
            <p class="cl-nota">Seu Gold: <b>{ganhas}</b>. Baús grátis hoje: {baus.gratisHoje}/{LIMITE_GRATIS_DIA}. Próximo Épico garantido em até {Math.max(1, GARANTIA_EPICO + 1 - baus.semEpico)} baús.</p>
          )}
          <Card title="Como ganhar baús">
            <ul class="cl-como">
              <li>Abra o baú diário do Início: vem 1 Baú de Madeira. A cada {DIAS_POR_BAU_REAL} abertos (não precisa ser seguido), 1 Baú Real.</li>
              <li>Vença {VITORIAS_POR_BAU} partidas{baus ? ` (você está em ${baus.vitorias % VITORIAS_POR_BAU}/${VITORIAS_POR_BAU})` : ''}: 1 Baú de Madeira.</li>
              <li>Vença bots: cada vitória dá Gold (mais contra bots mais fortes, até {BOTS_PADRAO.porDia} vitórias por dia). A primeira vitória do dia contra um bot Avançado (rating {INICIO_FAIXA.avancado}+) dá 1 {BAUS.prata.nome}; contra um Mestre ({INICIO_FAIXA.mestre}+), 1 {BAUS.real.nome}.</li>
              <li>Complete todas as missões do dia: 1 Baú de Madeira.</li>
              <li>Cada missão da semana: 1 Baú Real.</li>
              <li>Pontue na Liga: no começo da semana seguinte chega um baú.</li>
              <li>Dias sem jogar não tiram nada. Baús nunca são vendidos por dinheiro.</li>
            </ul>
          </Card>
        </>
      )}

      {aba === 'itens' && (
        <>
          <div class="cl-total cl-total--premium">
            <div class="cl-total__copy">
              <span>Seu inventário</span>
              <small>Itens conquistados, desbloqueados e em uso.</small>
            </div>
            <b>{tenho}<small> / {SKINS.length}</small></b>
            <progress max={SKINS.length} value={tenho} aria-label="Itens liberados" />
          </div>

          <div class="cl-bloco-filtros">
            <div class="cl-filtros__titulo">
              <b>Escolha uma categoria</b>
              <small>{tipo ? TIPOS.find(([v]) => v === tipo)?.[1] : 'Visualize e equipe seus itens'}</small>
            </div>
            <div class="cl-filtros cl-filtros--tipos" role="group" aria-label="Filtrar por tipo">
              {TIPOS.map(([v, nome]) => {
                const itensCategoria = daColecao.filter((s) => !v || s.tipo === v);
                const contaCategoria = contar(itensCategoria);
                return (
                  <button key={v} type="button" class="cl-filtro" data-ativo={tipo === v} aria-pressed={tipo === v}
                    onClick={() => { setTipo(v); setLimite(POR_PAGINA); }}>
                    <span class="cl-filtro__icone" aria-hidden="true">{ICONE_TIPO[v]}</span>
                    <span class="cl-filtro__texto">{nome}</span>
                    <small>{contaCategoria}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div class="cl-bloco-filtros">
            <div class="cl-filtros__titulo"><b>Filtrar por coleção</b></div>
            <div class="cl-filtros cl-filtros--colecoes" role="group" aria-label="Filtrar por coleção">
              {[['', 'Todas'], ['originais', 'Originais'], ...COLECOES.map((c) => [c.id, c.nome])].map(([v, nome]) => (
                <button key={v} type="button" class="chip" aria-pressed={colecao === v}
                  onClick={() => { setColecao(v); setLimite(POR_PAGINA); }}>
                  {nome}{v && <small>{contar(SKINS.filter((s) => (s.col ?? 'originais') === v))}</small>}
                  {v && v !== 'originais' && prontosDe(v, inventario, feitosDe(v)) > 0 && <i class="cl-conj__pronto" aria-label="Prêmio pronto" />}
                </button>
              ))}
            </div>
          </div>

          {colecao && colecao !== 'originais' && temConta() && (() => {
            const ex = EXCLUSIVOS.find((x) => x.col === colecao);
            return (
              <Conjuntos col={colecao} inventario={inventario} feitos={feitosDe(colecao)} ocupado={pegando}
                emUso={!!ex && inventario.includes(ex.id) && emUso(ex, eq)}
                onPegar={(ate) => void pegarConjunto(colecao, ate)}
                onUsar={() => { if (ex) { usar(ex, inventario); redesenhar((x) => x + 1); } }} />
            );
          })()}

          <div class="cl-bloco-filtros">
            <div class="cl-filtros__titulo"><b>Raridade</b><small>As cores indicam o nível do item.</small></div>
            <div class="cl-filtros cl-filtros--raridade" role="group" aria-label="Filtrar por raridade">
              <button type="button" class="chip" aria-pressed={raridade === ''} onClick={() => { setRaridade(''); setLimite(POR_PAGINA); }}>
                Todas <small>{contar(doTipo)}</small>
              </button>
              {RARIDADES_SKIN.map((r) => (
                <button key={r} type="button" class={`chip cl-chip-raridade cl-r-${r}`} aria-pressed={raridade === r}
                  onClick={() => { setRaridade(r); setLimite(POR_PAGINA); }}>
                  <i class="cl-ponto" aria-hidden="true" />{PLURAL[r]} <small>{contar(doTipo.filter((s) => s.r === r))}</small>
                </button>
              ))}
            </div>
          </div>

          <div class="cl-grade-topo">
            <b>{TIPOS.find(([v]) => v === tipo)?.[1] ?? 'Todos os itens'}</b>
            <span>{lista.length} {lista.length === 1 ? 'item' : 'itens'}</span>
          </div>
          {lista.length ? (
            <ul class="cl-grade">
              {lista.slice(0, limite).map((s, i) => {
                const meu = inventario.includes(s.id);
                const brilho = meu ? BRILHO[s.r] : 0;
                const novo = meu && novos.has(s.id);
                const on = meu && emUso(s, eq);
                const extras = meu ? extrasDe(s.id) : 0;
                return (
                  <li key={s.id} class={`cl-item cl-item--${s.tipo}${meu ? ' cl-item--meu' : ' cl-item--falta'}${on ? ' cl-item--uso' : ''} cl-r-${s.r}${brilho ? ` cl-brilho cl-brilho--${brilho}` : ''}${novo ? ' cl-item--novo' : ''}`}
                    style={brilho ? { '--brilho-atraso': `${atrasoBrilho(i)}s` } : undefined}>
                    <button type="button" aria-pressed={meu ? on : undefined}
                      aria-label={`${novo ? 'Novo: ' : ''}${s.nome}, ${descricaoTipo(s)}, ${NOME_RARIDADE[s.r]}, ${on ? 'em uso' : meu ? 'disponível para equipar' : 'bloqueado'}${extras ? `, ${extras + 1} cópias` : ''}`}
                      onClick={() => { if (!meu) { setFicha(s); return; } usar(s, inventario); redesenhar((x) => x + 1); }}>
                      <span class="cl-item__arte">
                        <Amostra s={s} size={s.tipo === 'hans' ? 96 : 82} />
                        {!meu && <Cadeado />}
                        {on && <span class="cl-item__check" aria-hidden="true">✓</span>}
                        {brilho === 3 && <span class="cl-item__faiscas" aria-hidden="true"><i /><i /><i /></span>}
                        {novo && <span class="cl-item__novo" aria-hidden="true">Novo!</span>}
                        {extras > 0 && <span class={`cl-item__copias${podeForjar(s.r, extras, (carteira?.vinculados ?? []).includes(s.id), on) ? ' cl-item__copias--forja' : ''}`} aria-hidden="true">×{extras + 1}</span>}
                      </span>
                      <span class="cl-item__nome">{s.nome}</span>
                      <span class="cl-item__sub">{descricaoTipo(s)}</span>
                      <span class="cl-item__rodape">
                        <span class="cl-selo">{NOME_RARIDADE[s.r]}</span>
                        <small class={`cl-item__status${on ? ' cl-item__status--uso' : meu ? ' cl-item__status--meu' : ''}`}>
                          {on ? 'Em uso' : meu ? 'Possuído' : 'Bloqueado'}
                        </small>
                      </span>
                    </button>
                    {(s.saiba || meu) && <button type="button" class="cl-mais" onClick={() => setFicha(s)} aria-label={`Detalhes: ${s.nome}`}>Detalhes do item</button>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div class="cl-vazio"><b>Nenhum item nesta combinação.</b><span>Troque a coleção, categoria ou raridade para ver outros itens.</span></div>
          )}
          {lista.length > limite && <Button variant="secondary" full onClick={() => setLimite(limite + POR_PAGINA)}>Mostrar mais ({lista.length - limite})</Button>}
        </>
      )}

      {aba === 'moedas' && (
        <>
          <Card title="Sua carteira">
            {(() => {
              const total = carteira?.moedas ?? posse.moedas ?? 0;
              const gold = Math.min(total, ganhas ?? total);
              return <p>Gold: <b>{gold.toLocaleString('pt-BR')}</b> · Fragmentos: <b>{(total - gold).toLocaleString('pt-BR')}</b></p>;
            })()}
            <p class="cl-nota">Gold você ganha jogando: abre baús, compra na Loja e no Leilão, e pode ser enviado a outros jogadores. Fragmentos são comprados na Play e compram tudo da Loja do jogo, mas ficam só com você.</p>
            <Button variant="secondary" href="#/loja">Abrir a Loja</Button>
          </Card>
          <CompraMoedas pacotes={null} />
        </>
      )}

      {ficha && <Ficha s={ficha} meu={inventario.includes(ficha.id)} preso={(carteira?.vinculados ?? []).includes(ficha.id)} uso={inventario.includes(ficha.id) && emUso(ficha, lerEquipados(kv()))}
        extras={inventario.includes(ficha.id) ? extrasDe(ficha.id) : 0} onClose={() => setFicha(null)} onDesmanchar={(qtd) => desmanchar(ficha, qtd)}
        onVender={() => { setVender(ficha); setFicha(null); }} onForjar={() => forjar(ficha)} />}
      {vender && <VenderMercado s={vender} onClose={() => setVender(null)} onAnunciado={(r, texto) => {
        guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
        setCarteira((c) => (c ? { ...c, moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario, vinculados: r.vinculados, copias: normalizarCopias(r.copias) } : c));
        setVender(null);
        setErro('');
        setAviso(texto);
      }} />}
      {chances && <Chances tipo={chances} onClose={() => setChances(null)} />}
      {festaConj && (
        <RecompensaPalco
          titulo={festaConj.premios.length > 1 ? 'Coleção completa!' : 'Prêmio da coleção!'}
          selo={COLECOES.find((c) => c.id === festaConj.col)?.nome ?? 'Coleção'}
          detalhe={festaConj.premios.length > 1 ? 'A Moldura de Mestre é sua.' : 'Continue juntando para ganhar a moldura.'}
          icone="trophy"
          cor={festaConj.premios.length > 1 ? COR_ITEM.lendario : COR_ITEM.epico}
          forca={festaConj.premios.length > 1 ? 4 : 2}
          premios={festaConj.premios}
          onFechar={fecharFestaConj}
        />
      )}
      {abrindo && <Abertura bau={abrindo.bau} qtd={abrindo.qtd} resultados={abrindo.rs} titulo={abrindo.titulo} onClose={() => setAbrindo(null)} onUsar={(id) => { const s = SKINS.find((x) => x.id === id); if (s) usar(s, [...inventario, id]); redesenhar((x) => x + 1); }} />}
    </div>
  );
}
