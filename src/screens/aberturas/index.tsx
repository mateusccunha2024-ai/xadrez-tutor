import { useEffect, useMemo, useState } from 'preact/hooks';
import { Board, Button } from '../../ui';
import { useLocation } from '../../app/router';
import { carregarAberturas, filhosDa, linhaAlvo, noDe, nomeNoCaminho, type Familia, type Indice, type Linha } from '../../content/aberturas/arvore';
import { familiaEm, gravarIdioma, lerIdioma, nomeEm, varianteEm, type Idioma } from '../../content/aberturas/traducao';
import { formatSans } from '../train/aberturas';
import { kv } from '../train/logic';
import Sessao, { posicao, type Modo } from './Sessao';
import { aprendida, lerProgresso, vencidas, type Progresso } from './treino';
import '../train/train.css';
import './aberturas.css';

const PAGINA = 30;
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const contar = (f: Familia, p: Progresso) => f.linhas.reduce((n, l) => n + (aprendida(p, l.id) ? 1 : 0), 0);
const abrir = (nome?: string) => { location.hash = nome ? `#/aberturas?f=${encodeURIComponent(nome)}` : '#/aberturas'; };

export default function Aberturas() {
  const { query } = useLocation();
  const [ind, setInd] = useState<Indice | null>(null);
  const [erro, setErro] = useState(false);
  const [fila, setFila] = useState<Linha[]>([]);
  const [idioma, setIdioma] = useState<Idioma>(() => lerIdioma(kv()));
  const botoes = (
    <div class="chips ab-idioma" role="group" aria-label="Idioma dos nomes">
      {(['pt', 'en'] as const).map((v) => <button key={v} type="button" class="chip" aria-pressed={idioma === v} onClick={() => { gravarIdioma(kv(), v); setIdioma(v); }}>{v.toUpperCase()}</button>)}
    </div>
  );
  useEffect(() => { carregarAberturas().then(setInd).catch(() => setErro(true)); }, []);

  if (erro) return <p role="alert">Não deu para carregar as aberturas. <Button onClick={() => location.reload()}>Tentar de novo</Button></p>;
  if (!ind) return <div class="xt-carregando" aria-busy="true" aria-label="Carregando" />;

  if (fila.length) {
    const linha = fila[0];
    const familia = ind.familias.get(linha.familia)!;
    return (
      <div class="screen stack">
        <h1 class="screen-title">Revisão <small>({fila.length})</small></h1>
        <Sessao key={linha.id} idioma={idioma} ind={ind} familia={familia} linha={linha} modo="perfeito" cor={familia.cor} onSair={() => setFila(fila.slice(1))} />
      </div>
    );
  }
  const familia = query.f ? ind.familias.get(query.f) : undefined;
  return (
    <div class="screen stack">
      {botoes}
      {familia ? <Pagina key={familia.nome} ind={ind} f={familia} idioma={idioma} /> : <Lista ind={ind} onRevisar={setFila} idioma={idioma} />}
    </div>
  );
}

function Lista({ ind, onRevisar, idioma }: { ind: Indice; onRevisar: (l: Linha[]) => void; idioma: Idioma }) {
  const [busca, setBusca] = useState('');
  const [cor, setCor] = useState<'' | 'w' | 'b'>('');
  const [eco, setEco] = useState('');
  const [mostra, setMostra] = useState(PAGINA);
  const prog = useMemo(() => lerProgresso(kv()), []);
  const todas = useMemo(() => [...ind.familias.values()]
    .map((f) => ({ f, texto: semAcento([f.nome, f.pt, ...f.ecos, ...f.linhas.flatMap((l) => [l.nome, nomeEm(l.nome, 'pt')])].join('|')) }))
    .sort((a, b) => b.f.linhas.length - a.f.linhas.length), [ind]);
  const q = semAcento(busca.trim());
  const lista = todas.filter(({ f, texto }) => (!q || texto.includes(q)) && (!cor || f.cor === cor) && (!eco || f.ecos.some((e) => e[0] === eco)));
  const devidas = useMemo(() => vencidas(prog, Date.now()).map((id) => ind.linhas.get(id)).filter((l): l is Linha => !!l), [ind, prog]);
  const feitas = Object.keys(prog).filter((id) => aprendida(prog, id) && ind.linhas.has(id)).length;
  const filtrar = (fn: () => void) => { fn(); setMostra(PAGINA); };

  return (
    <>
      <h1 class="screen-title">Aberturas</h1>
      <p class="muted">{ind.familias.size} famílias · {ind.linhas.size} variantes · você aprendeu {feitas}</p>
      {devidas.length > 0 && <Button onClick={() => onRevisar(devidas.slice(0, 20))}>Revisar agora ({devidas.length})</Button>}
      <input class="ab-busca" type="search" placeholder="Buscar nome ou código (ex.: Najdorf, B90)" aria-label="Buscar abertura" value={busca} onInput={(e) => filtrar(() => setBusca((e.target as HTMLInputElement).value))} />
      <div class="chips" role="group" aria-label="Cor">
        {([['', 'Todas'], ['w', 'Brancas'], ['b', 'Pretas']] as const).map(([v, t]) => <button key={v} type="button" class="chip" aria-pressed={cor === v} onClick={() => filtrar(() => setCor(v))}>{t}</button>)}
      </div>
      <div class="chips" role="group" aria-label="Código ECO">
        {['', 'A', 'B', 'C', 'D', 'E'].map((v) => <button key={v} type="button" class="chip" aria-pressed={eco === v} onClick={() => filtrar(() => setEco(v))}>{v || 'Todo ECO'}</button>)}
      </div>
      <label class="ab-campo">Família
        <select value="" onChange={(e) => abrir((e.target as HTMLSelectElement).value)}>
          <option value="">Escolher…</option>
          {todas.map(({ f }) => f).sort((a, b) => familiaEm(a.nome, idioma).localeCompare(familiaEm(b.nome, idioma))).map((f) => <option key={f.nome} value={f.nome}>{familiaEm(f.nome, idioma)}</option>)}
        </select>
      </label>
      {!lista.length && <p class="muted" role="status">Nenhuma abertura encontrada.</p>}
      <ul class="ab-cartoes">
        {lista.slice(0, mostra).map(({ f }) => {
          const n = contar(f, prog);
          return (
            <li key={f.nome}>
              <button type="button" class="ab-cartao" onClick={() => abrir(f.nome)}>
                <b>{familiaEm(f.nome, idioma)}</b>
                <small>{idioma === 'pt' && f.pt !== f.nome ? `${f.nome} · ` : ''}{f.cor === 'w' ? 'Brancas' : 'Pretas'} · {f.ecos.length > 1 ? `${f.ecos[0]}–${f.ecos[f.ecos.length - 1]}` : f.ecos[0]}</small>
                <progress max={f.linhas.length} value={n} aria-hidden="true" />
                <small>aprendidas {n}/{f.linhas.length}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {lista.length > mostra && <Button variant="secondary" onClick={() => setMostra(mostra + PAGINA)}>Mostrar mais ({lista.length - mostra})</Button>}
    </>
  );
}

function Pagina({ ind, f, idioma }: { ind: Indice; f: Familia; idioma: Idioma }) {
  const [sans, setSans] = useState<string[]>(f.base.sans);
  const [cor, setCor] = useState(f.cor);
  const [modo, setModo] = useState<Modo | null>(null);
  const [busca, setBusca] = useState('');
  const [mostra, setMostra] = useState(PAGINA);
  const prog = useMemo(() => lerProgresso(kv()), [modo]);
  const { fen, ultimo } = useMemo(() => posicao(sans), [sans]);
  const linha = useMemo(() => linhaAlvo(ind, f, sans), [ind, f, sans]);
  const no = noDe(ind, sans);
  const prox = no ? filhosDa(no, f.nome) : [];
  const q = semAcento(busca.trim());
  const lista = f.linhas.filter((l) => !q || semAcento(`${l.nome} ${nomeEm(l.nome, 'pt')} ${l.eco}`).includes(q));

  if (modo) return <><h1 class="screen-title">{familiaEm(f.nome, idioma)}</h1><Sessao idioma={idioma} ind={ind} familia={f} linha={linha} modo={modo} cor={cor} onSair={() => setModo(null)} /></>;

  return (
    <>
      <button type="button" class="ab-voltar" onClick={() => abrir()}>← Todas as aberturas</button>
      <h1 class="screen-title">{familiaEm(f.nome, idioma)}</h1>
      <p class="muted">aprendidas {contar(f, prog)}/{f.linhas.length}</p>
      <div class="ab-colunas">
        <div class="stack">
          <Board fen={fen} orientation={cor === 'w' ? 'white' : 'black'} lastMove={ultimo} />
          <p class="muted ab-lances">{formatSans(sans) || 'Posição inicial'}</p>
          <div class="actions">
            <Button variant="secondary" disabled={!sans.length} onClick={() => setSans(sans.slice(0, -1))}>Voltar lance</Button>
            <Button variant="ghost" onClick={() => setSans(f.base.sans)}>Início da abertura</Button>
          </div>
          {prox.length > 0 && (
            <ul class="ab-prox" aria-label="Próximos lances">
              {prox.map((p, i) => (
                <li key={p.san}>
                  <button type="button" class="ab-item" onClick={() => setSans([...sans, p.san])}>
                    <b>{p.san}</b>
                    <span>{varianteEm(nomeNoCaminho(ind, [...sans, p.san])?.nome ?? '', idioma)}</span>
                    <small>{i === 0 ? 'principal · ' : ''}{p.n}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div class="stack">
          <div class="ab-alvo">
            <b>{nomeEm(linha.nome, idioma)}</b>
            <small>{linha.eco} · {formatSans(linha.sans)}</small>
          </div>
          <div class="chips" role="group" aria-label="Meu lado">
            <button type="button" class="chip" aria-pressed={cor === 'w'} onClick={() => setCor('w')}>Jogo de brancas</button>
            <button type="button" class="chip" aria-pressed={cor === 'b'} onClick={() => setCor('b')}>Jogo de pretas</button>
          </div>
          <div class="actions ab-modos">
            <Button onClick={() => { scrollTo(0, 0); setModo('aprender'); }}>Aprender</Button>
            <Button onClick={() => { scrollTo(0, 0); setModo('perfeito'); }}>Bot perfeito</Button>
            <Button variant="secondary" onClick={() => { scrollTo(0, 0); setModo('variado'); }}>Bot variado</Button>
          </div>
          <input class="ab-busca" type="search" placeholder="Buscar variante" aria-label="Buscar variante" value={busca} onInput={(e) => { setBusca((e.target as HTMLInputElement).value); setMostra(PAGINA); }} />
          <ul class="ab-prox" aria-label="Variantes">
            {lista.slice(0, mostra).map((l) => (
              <li key={l.id}>
                <button type="button" class="ab-item ab-item--linha" aria-current={l.id === linha.id ? 'true' : undefined} onClick={() => { setSans(l.sans); scrollTo(0, 0); }}>
                  <span>{varianteEm(l.nome, idioma) || familiaEm(l.nome, idioma)}</span>
                  <small>{l.eco}{aprendida(prog, l.id) ? ' · ✓ aprendida' : ''}</small>
                </button>
              </li>
            ))}
          </ul>
          {lista.length > mostra && <Button variant="secondary" onClick={() => setMostra(mostra + PAGINA)}>Mostrar mais ({lista.length - mostra})</Button>}
        </div>
      </div>
    </>
  );
}
