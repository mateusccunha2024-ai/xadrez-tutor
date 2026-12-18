// Abertura de baús (um ou vários): só MOSTRA o que o servidor já sorteou. Sem "quase saiu" e sem pressa para comprar.
// Um toque em Abrir e tudo segue sozinho, numa animação própria: o baú cai e quica, treme cada vez mais forte com um
// brilho na cor do melhor item, estoura (clarão, tampa voando, faíscas) e os itens saem um por um, do mais comum ao
// mais raro. Tocar no palco adianta; Pular vai direto ao resumo.
// Com "menos animação" ligado (ou o sistema pedindo menos movimento), vai direto ao resultado.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { BAUS, MOEDAS_REPETIDO, NOME_RARIDADE, RARIDADES_SKIN, skinPorId, type RaridadeSkin, type TipoBau } from '../../../server/src/economia/skins';
import { somBauAbre, somBauToque } from '../../platform/sound';
import Amostra from './Amostra';
import BauArte from './BauArte';
import { melhorRaridade, ordemRevelar, resumirLote, tempoCarga, tempoItem, textoResumo, type Resultado } from './aberturaLote';

export type { Resultado } from './aberturaLote';

const PARTICULAS: Record<RaridadeSkin, number> = { comum: 10, raro: 14, epico: 20, mitico: 26, lendario: 34 };
const ESTOURO_MS = 650;
const raro = (r: RaridadeSkin) => RARIDADES_SKIN.indexOf(r) >= 2;

function menosAnimacao(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.documentElement.classList.contains('sem-animacao')) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type Fase = 'chegando' | 'carga' | 'estouro' | 'revela' | 'resumo';

function Faiscas({ n, raio = 110 }: { n: number; raio?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} class="cl-abre__p" aria-hidden="true"
          style={{ '--a': `${(360 / n) * i + (i % 2) * 7}deg`, '--d': `${raio + (i % 3) * 30}px`, '--t': `${(i % 4) * 0.05}s` }} />
      ))}
    </>
  );
}

function linhaStatus(x: Resultado): string {
  if (!x.repetido) return 'Item novo na sua coleção.';
  if (x.copia) return `Você já tinha: a cópia extra ficou guardada. Dá para desmanchar por ${MOEDAS_REPETIDO[x.raridade]} moedas.`;
  return `Você já tinha: virou ${x.moedas || MOEDAS_REPETIDO[x.raridade]} moedas.`;
}

/** `resultados` null = ainda esperando o servidor. `qtd` = quantos baús foram pedidos (para o texto enquanto espera). */
export default function Abertura({ bau, resultados, qtd = 1, onClose, onUsar, titulo: tituloFixo }: {
  bau: TipoBau; resultados: Resultado[] | null; qtd?: number; onClose: () => void; onUsar: (item: string) => void;
  /** Título no lugar do nome do baú (ex.: "Forja"). */
  titulo?: string;
}) {
  const [fase, setFase] = useState<Fase>('chegando');
  const [idx, setIdx] = useState(0);
  const [toques, setToques] = useState(0);
  const palco = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const lista = useMemo(() => (resultados ? ordemRevelar(resultados) : []), [resultados]);
  const melhor = lista.length ? melhorRaridade(lista) : 'comum';
  const n = lista.length;

  const limpar = () => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; };
  const depois = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
  useEffect(() => { palco.current?.focus(); return limpar; }, []);

  const estourar = () => {
    limpar();
    setFase('estouro');
    somBauAbre(melhor);
    depois(ESTOURO_MS, () => { setIdx(0); setFase('revela'); });
  };

  // o resultado chegou: carga (tremidas cada vez mais fortes) e estouro, sem precisar de outro toque
  useEffect(() => {
    if (!resultados || fase !== 'chegando') return;
    if (!resultados.length) { onClose(); return; }
    if (menosAnimacao()) { setFase('resumo'); somBauAbre(melhorRaridade(resultados)); return; }
    setFase('carga');
    const total = tempoCarga(melhor);
    [0, 0.4, 0.75].forEach((p, i) => depois(total * p, () => somBauToque(i + 1)));
    depois(total, estourar);
  }, [resultados]);

  // revelando: cada item fica um tempo e passa para o próximo; o último leva ao resumo
  useEffect(() => {
    if (fase !== 'revela' || !n) return;
    const x = lista[idx];
    if (idx > 0) { if (raro(x.raridade)) somBauAbre(x.raridade); else somBauToque(1); }
    if (n === 1) return; // um baú só: fica no item, com os botões
    limpar();
    depois(tempoItem(x.raridade, n), () => (idx + 1 < n ? setIdx(idx + 1) : setFase('resumo')));
  }, [fase, idx]);

  const tocar = () => {
    if (fase === 'chegando') { setToques((t) => t + 1); somBauToque(toques + 1); return; } // ainda chegando: o baú só balança
    if (fase === 'carga') { estourar(); return; }
    if (fase === 'revela' && n > 1) { limpar(); if (idx + 1 < n) setIdx(idx + 1); else setFase('resumo'); }
  };
  const pular = () => { limpar(); setFase('resumo'); };

  const atual = fase === 'revela' || (fase === 'resumo' && n === 1) ? lista[Math.min(idx, n - 1)] : null;
  const sAtual = atual ? skinPorId(atual.item) : undefined;
  const resumo = n ? resumirLote(lista) : null;
  const nome = BAUS[bau]?.nome ?? 'Baú';
  const titulo = tituloFixo ?? (qtd > 1 || n > 1 ? `${nome} × ${n || qtd}` : nome);
  const mostrarGrade = fase === 'resumo' && n > 1;

  return (
    <Modal title={titulo} onClose={() => { limpar(); onClose(); }}>
      <div class={`cl-abre cl-abre--${fase} cl-r-${melhor}${atual ? ' cl-abre--aberto' : ''}`} style={{ '--carga': `${tempoCarga(melhor)}ms` }}>
        {!mostrarGrade && (
          <button ref={palco} type="button" class="cl-abre__palco" data-toque={toques} disabled={fase === 'resumo' || (fase === 'revela' && n === 1)}
            aria-label={atual && sAtual ? `${NOME_RARIDADE[atual.raridade]}: ${sAtual.nome}` : resultados ? 'Abrindo o baú. Toque para adiantar.' : 'Preparando o baú'}
            onClick={tocar}>
            <span class="cl-abre__brilho" aria-hidden="true" />
            {fase === 'estouro' && <span class="cl-abre__onda" aria-hidden="true" />}
            {fase === 'estouro' && <span class="cl-abre__faiscas" aria-hidden="true"><Faiscas n={PARTICULAS[melhor]} /></span>}
            <span class="cl-abre__bau"><BauArte tipo={bau} size={170} /></span>
            {atual && sAtual && (
              <span key={idx} class={`cl-abre__carta cl-r-${atual.raridade}`}>
                {raro(atual.raridade) && <span class="cl-abre__raios" aria-hidden="true" />}
                {raro(atual.raridade) && <span class="cl-abre__faiscas" aria-hidden="true"><Faiscas n={PARTICULAS[atual.raridade]} raio={90} /></span>}
                <span class="cl-abre__item"><Amostra s={sAtual} size={112} /></span>
                <span class="cl-selo">{NOME_RARIDADE[atual.raridade]}</span>
              </span>
            )}
            {fase === 'estouro' && <span class="cl-abre__clarao" aria-hidden="true" />}
            {n > 1 && fase === 'revela' && <span class="cl-abre__conta" aria-hidden="true">{idx + 1} de {n}</span>}
            {(fase === 'chegando' || fase === 'carga') && <span class="cl-abre__dica" aria-hidden="true">{resultados ? 'Abrindo…' : 'Preparando…'}</span>}
          </button>
        )}

        {mostrarGrade && resumo && (
          <ul class="cl-lote" aria-label="Itens que saíram">
            {[...lista].reverse().map((x, i) => {
              const s = skinPorId(x.item);
              if (!s) return null;
              return (
                <li key={`${x.item}-${i}`} class={`cl-lote__item cl-r-${x.raridade}`} style={{ '--i': Math.min(i, 20) }}>
                  <Amostra s={s} size={60} />
                  <span class="cl-lote__nome">{s.nome}</span>
                  <span class="cl-lote__tag">{!x.repetido ? 'Novo' : x.copia ? 'Cópia' : `+${x.moedas || MOEDAS_REPETIDO[x.raridade]}`}</span>
                </li>
              );
            })}
          </ul>
        )}

        <div aria-live="polite" class="cl-abre__texto">
          {atual && sAtual ? (
            <>
              <b>{sAtual.nome}</b>
              <span>{linhaStatus(atual)}</span>
              {atual.garantido && <span class="cl-nota">Este veio pela garantia de Épico.</span>}
            </>
          ) : mostrarGrade && resumo ? (
            <b>{textoResumo(resumo)}</b>
          ) : <span>{resultados ? 'Abrindo…' : qtd > 1 ? `Preparando ${qtd} baús…` : 'Preparando o baú…'}</span>}
        </div>

        <div class="cl-abre__botoes">
          {n > 1 && (fase === 'carga' || fase === 'estouro' || fase === 'revela') && <Button variant="secondary" onClick={pular}>Pular</Button>}
          {n === 1 && atual && sAtual && !atual.repetido && <Button onClick={() => { onUsar(sAtual.id); onClose(); }}>Usar agora</Button>}
          {(fase === 'resumo' || (n === 1 && fase === 'revela')) && (
            <Button variant={n === 1 && atual && !atual.repetido ? 'secondary' : 'primary'} onClick={onClose}>Fechar</Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
