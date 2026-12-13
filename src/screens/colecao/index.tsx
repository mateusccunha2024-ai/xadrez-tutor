// Coleção: baús, inventário e moedas. O sorteio é do servidor; aqui só mostramos.
// Público com menores: sem contagem regressiva, sem aviso de "baú esperando" e chances sempre à mostra.
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, Modal, Skeleton } from '../../ui';
import { useLocation } from '../../app/router';
import { ApiError, lerConta } from '../../online/api';
import { economia, temConta, type Carteira } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';
import { guardarPosse } from '../../online/posse';
import { getSettings } from '../../platform';
import { alternar, gravarEquipados, lerEquipados, liberadosPorInventario, acessorioPorId, type Equipados } from '../../platform/acessorios';
import { kv } from '../train/logic';
import {
  BAUS, GARANTIA_EPICO, LIMITE_GRATIS_DIA, MOEDAS_REPETIDO, NOME_RARIDADE, RARIDADES_SKIN, SKINS, TIPOS_BAU, VITORIAS_POR_BAU, DIAS_POR_BAU_REAL,
  type RaridadeSkin, type Skin, type TipoBau, type TipoSkin,
} from '../../../server/src/economia/skins';
import { usePosse } from '../loja/usePosse';
import CompraMoedas from '../loja/CompraMoedas';
import Abertura, { type Resultado } from './Abertura';
import Amostra from './Amostra';
import BauArte from './BauArte';
import '../loja/loja.css';
import './colecao.css';

type Aba = 'baus' | 'itens' | 'moedas';
const ABAS: [Aba, string][] = [['baus', 'Baús'], ['itens', 'Inventário'], ['moedas', 'Moedas']];
const TIPOS: [TipoSkin | '', string][] = [['', 'Tudo'], ['tabuleiro', 'Tabuleiros'], ['pecas', 'Peças'], ['hans', 'Hans'], ['fundo', 'Fundos']];
const pct = (decimos: number) => `${(decimos / 10).toLocaleString('pt-BR')}%`;

function Chances({ tipo, onClose }: { tipo: TipoBau; onClose: () => void }) {
  return (
    <Modal title={`Chances: ${BAUS[tipo].nome}`} onClose={onClose} actions={<Button onClick={onClose}>Entendi</Button>}>
      <table class="cl-chances">
        <thead><tr><th>Raridade</th><th>Chance</th><th>Repetido vira</th></tr></thead>
        <tbody>
          {RARIDADES_SKIN.map((r) => (
            <tr key={r} class={`cl-r-${r}`}><td><span class="cl-selo">{NOME_RARIDADE[r]}</span></td><td>{pct(BAUS[tipo].chances[r])}</td><td>{MOEDAS_REPETIDO[r]} moedas</td></tr>
          ))}
        </tbody>
      </table>
      <p class="cl-nota">Garantia: depois de {GARANTIA_EPICO} baús seguidos sem Épico ou melhor, o próximo traz um Épico, Mítico ou Lendário. Dentro da raridade, todos os itens têm a mesma chance.</p>
    </Modal>
  );
}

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
  const [chances, setChances] = useState<TipoBau | null>(null);
  const [abrindo, setAbrindo] = useState<{ bau: TipoBau; r: Resultado | null } | null>(null);
  const [tipo, setTipo] = useState<TipoSkin | ''>('');
  const [raridade, setRaridade] = useState<RaridadeSkin | ''>('');
  const [, redesenhar] = useState(0);

  const carregar = () => atualizarCarteira().then((c) => { setCarteira(c); setCarregando(false); });
  useEffect(() => { void carregar(); }, []);

  // prévia só para desenvolvimento: #/colecao?demo=lendario (não existe no app publicado)
  useEffect(() => {
    if (!import.meta.env.DEV || !query.demo) return;
    const s = SKINS.find((x) => x.r === query.demo && (!query.tipo || x.tipo === query.tipo));
    if (s) setAbrindo({ bau: s.r === 'lendario' ? 'real' : 'madeira', r: { item: s.id, raridade: s.r, repetido: !!query.rep, moedas: query.rep ? MOEDAS_REPETIDO[s.r] : 0 } });
  }, [query.demo, query.tipo]);

  const inventario = carteira?.inventario ?? posse.inventario;
  const baus = carteira?.baus;
  const ganhas = carteira?.moedasGanhas;
  const eq = lerEquipados(kv());

  async function agir(acao: 'abrir' | 'comprar', bau: TipoBau) {
    const token = lerConta()?.token;
    if (!token) return;
    setErro('');
    if (acao === 'abrir') setAbrindo({ bau, r: null });
    try {
      const j = await economia.bauSkin(token, acao, bau);
      guardarPosse({ moedas: j.saldo, inventario: j.inventario });
      setCarteira((c) => c && { ...c, moedas: j.saldo, inventario: j.inventario, baus: j.baus, moedasGanhas: j.moedasGanhas });
      if (acao === 'abrir' && j.item && j.raridade) setAbrindo({ bau, r: { item: j.item, raridade: j.raridade, repetido: !!j.repetido, moedas: j.moedas ?? 0, garantido: j.garantido } });
    } catch (e) {
      setAbrindo(null);
      setErro(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo.');
      void carregar(); // o servidor pode já ter aberto: o estado certo é o dele
    }
  }

  const tenho = SKINS.filter((s) => inventario.includes(s.id)).length;
  const lista = SKINS.filter((s) => (!tipo || s.tipo === tipo) && (!raridade || s.r === raridade))
    .sort((a, b) => Number(inventario.includes(b.id)) - Number(inventario.includes(a.id)));

  return (
    <div class="stack cl">
      <h1 class="screen-title">Coleção</h1>
      <div class="cl-abas" role="tablist" aria-label="Seções da coleção">
        {ABAS.map(([id, nome]) => <button key={id} type="button" role="tab" aria-selected={aba === id} class="chip" onClick={() => setAba(id)}>{nome}</button>)}
      </div>
      {erro && <p class="cl-erro" role="alert">{erro}</p>}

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
                    <BauArte tipo={t} />
                    <b class="cl-qtd">{baus ? `Você tem ${n}` : ''}</b>
                    <Button full disabled={!n || !!abrindo} onClick={() => void agir('abrir', t)}>Abrir</Button>
                    <Button full variant="secondary" disabled={!baus || (ganhas ?? 0) < BAUS[t].preco} onClick={() => void agir('comprar', t)}>Comprar por {BAUS[t].preco} moedas</Button>
                    <button type="button" class="chip" onClick={() => setChances(t)}>Chances</button>
                  </div>
                </Card>
              );
            })}
          </div>
          {baus && (
            <p class="cl-nota">Moedas ganhas jogando: <b>{ganhas}</b>. Baús grátis hoje: {baus.gratisHoje}/{LIMITE_GRATIS_DIA}. Próximo Épico garantido em até {Math.max(1, GARANTIA_EPICO + 1 - baus.semEpico)} baús.</p>
          )}
          <Card title="Como ganhar baús">
            <ul class="cl-como">
              <li>Abra o baú diário do Início: vem 1 Baú de Madeira. A cada {DIAS_POR_BAU_REAL} abertos (não precisa ser seguido), 1 Baú Real.</li>
              <li>Vença {VITORIAS_POR_BAU} partidas{baus ? ` (você está em ${baus.vitorias % VITORIAS_POR_BAU}/${VITORIAS_POR_BAU})` : ''}: 1 Baú de Madeira.</li>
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
          <p class="cl-nota">{tenho} de {SKINS.length} itens.</p>
          <div class="cl-filtros" role="group" aria-label="Filtrar por tipo">
            {TIPOS.map(([v, nome]) => <button key={v} type="button" class="chip" aria-pressed={tipo === v} onClick={() => setTipo(v)}>{nome}</button>)}
          </div>
          <div class="cl-filtros" role="group" aria-label="Filtrar por raridade">
            <button type="button" class="chip" aria-pressed={raridade === ''} onClick={() => setRaridade('')}>Todas</button>
            {RARIDADES_SKIN.map((r) => <button key={r} type="button" class={`chip cl-r-${r}`} aria-pressed={raridade === r} onClick={() => setRaridade(r)}><i class="cl-ponto" aria-hidden="true" />{NOME_RARIDADE[r]}</button>)}
          </div>
          <ul class="cl-grade">
            {lista.map((s) => {
              const meu = inventario.includes(s.id);
              const on = meu && emUso(s, eq);
              return (
                <li key={s.id} class={`cl-item cl-r-${s.r}${meu ? '' : ' cl-item--falta'}`}>
                  <button type="button" disabled={!meu} aria-pressed={on} onClick={() => { usar(s, inventario); redesenhar((x) => x + 1); }}>
                    <Amostra s={s} />
                    <span class="cl-item__nome">{s.nome}</span>
                    <span class="cl-selo">{NOME_RARIDADE[s.r]}</span>
                    <small>{on ? 'Em uso' : meu ? 'Toque para usar' : 'Nos baús'}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {aba === 'moedas' && (
        <>
          <Card title="Suas moedas">
            <p>Saldo: <b>{carteira?.moedas ?? posse.moedas ?? 0}</b>{ganhas !== undefined && <> · ganhas jogando: <b>{ganhas}</b></>}</p>
            <p class="cl-nota">Só moedas ganhas jogando abrem baús. Moedas compradas valem para os itens de preço fixo da Loja.</p>
            <Button variant="secondary" href="#/loja">Abrir a Loja</Button>
          </Card>
          <CompraMoedas pacotes={null} />
        </>
      )}

      {chances && <Chances tipo={chances} onClose={() => setChances(null)} />}
      {abrindo && <Abertura bau={abrindo.bau} resultado={abrindo.r} onClose={() => setAbrindo(null)} onUsar={(id) => { const s = SKINS.find((x) => x.id === id); if (s) usar(s, [...inventario, id]); redesenhar((x) => x + 1); }} />}
    </div>
  );
}
