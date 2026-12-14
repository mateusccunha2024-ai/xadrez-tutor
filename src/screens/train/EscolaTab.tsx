import { useEffect, useMemo, useState } from 'preact/hooks';
import { LICOES, NIVEL_NOME, TRILHAS, licaoPorId, type Licao, type Nivel } from '../../content/escola';
import { filtrarLicoes, loadDesafios, loadEscola, maestriaTrilha } from './escola';
import { SELO_NOME, textoMeta } from '../../progress/maestria';
import { lerFavoritas } from '../../progress/ciclos';
import { kv } from './logic';
import EscolaLesson, { Stars } from './EscolaLesson';
import { definirFoco } from './escolaFx';
import './escola.css';
import './escolaCurriculo.css';
import { useLocation } from '../../app/router';
import Curriculo from './EscolaCurriculo';
import Metodo from './EscolaMetodo';
import EscolaInicio from './EscolaInicio';
import Finais from './EscolaFinais';
import CalculoTodos from './EscolaCalculoLista';
import Album from './EscolaAlbum';
import EscolaProgresso from './EscolaProgresso';
import LessonsTab from './LessonsTab';
import AberturasTab from './AberturasTab';
import FinaisTab from './FinaisTab';
import { loadMetodo } from './escolaMetodoDados';
import '../../ui/hub.css';
import { Icone } from '../../ui';
import { PRIO, useVoltar } from '../../platform/voltar';

const NIVEIS: { id: Nivel | 'todos'; nome: string }[] = [
  { id: 'todos', nome: 'Todos' },
  { id: 'iniciante', nome: NIVEL_NOME.iniciante },
  { id: 'intermediario', nome: NIVEL_NOME.intermediario },
  { id: 'avancado', nome: NIVEL_NOME.avancado },
];

type Sub = 'inicio' | 'biblioteca' | 'curriculo' | 'metodo' | 'finais' | 'calculo' | 'album' | 'progresso' | 'licoes' | 'aberturas' | 'finaismotor';
type Grupo = 'caminho' | 'temas' | 'progresso';
/** 3 abas (docs/ESTRATEGIA-ESCOLA.md, etapa 2). Os ids antigos continuam valendo nos links. */
const SUBS: { id: Sub; nome: string; grupo: Grupo }[] = [
  { id: 'inicio', nome: 'Visão geral', grupo: 'caminho' }, { id: 'curriculo', nome: 'Faixas e lições', grupo: 'caminho' },
  { id: 'biblioteca', nome: 'Biblioteca', grupo: 'temas' }, { id: 'licoes', nome: 'Lições', grupo: 'temas' }, { id: 'aberturas', nome: 'Aberturas', grupo: 'temas' }, { id: 'finais', nome: 'Finais', grupo: 'temas' }, { id: 'finaismotor', nome: 'Finais x motor', grupo: 'temas' }, { id: 'calculo', nome: 'Cálculo', grupo: 'temas' }, { id: 'metodo', nome: 'Método', grupo: 'temas' },
  { id: 'progresso', nome: 'Resumo', grupo: 'progresso' }, { id: 'album', nome: 'Álbum', grupo: 'progresso' },
];
const GRUPOS: { id: Grupo; nome: string; inicial: Sub }[] = [{ id: 'caminho', nome: 'Caminho', inicial: 'inicio' }, { id: 'temas', nome: 'Temas', inicial: 'biblioteca' }, { id: 'progresso', nome: 'Meu progresso', inicial: 'progresso' }];
const grupoDe = (s: Sub): Grupo => SUBS.find((x) => x.id === s)?.grupo ?? 'caminho';

export default function EscolaTab({ lessonId, subInicial, licoesId }: { lessonId?: string; subInicial?: Sub; licoesId?: string }) {
  const { query } = useLocation();
  const [sub, setSub] = useState<Sub>(() => (SUBS.find((s) => s.id === query.sub)?.id ?? subInicial ?? (lessonId ? 'biblioteca' : 'inicio')) as Sub);
  const [trilha, setTrilha] = useState<string | null>(null);
  const [metodoSub, setMetodoSub] = useState<string | undefined>();
  useEffect(() => () => definirFoco(false), []); // rede de segurança: o modo foco nunca sobrevive à saída da Escola
  useEffect(() => { const q = SUBS.find((s) => s.id === query.sub)?.id; if (q) setSub(q); }, [query.sub, query.nivel, query.licao]);
  const [open, setOpen] = useState<Licao | null>(() => (lessonId ? licaoPorId(lessonId) ?? null : null));
  const [prog, setProg] = useState(() => loadEscola(kv()));
  const [nivel, setNivel] = useState<Nivel | 'todos'>('todos');
  const [busca, setBusca] = useState('');
  const [soFav, setSoFav] = useState(false);
  const lista = useMemo(() => { const fav = lerFavoritas(kv()); return filtrarLicoes(nivel, busca).filter((l) => (!trilha || l.trilha === trilha) && (!soFav || fav.includes(l.id))); }, [nivel, busca, trilha, soFav, open]);

  const ir = (s: Sub) => { setSub(s); setTrilha(null); setOpen(null); };
  const subnav = (
    <>
      <div class="escola__abas" role="group" aria-label="Escola">
        {GRUPOS.map((g) => <button key={g.id} type="button" class="chip" aria-pressed={grupoDe(sub) === g.id} onClick={() => ir(g.inicial)}>{g.nome}</button>)}
      </div>
      <div class="escola__subnav" role="group" aria-label="Seções">
        {SUBS.filter((x) => x.grupo === grupoDe(sub)).map((x) => <button key={x.id} type="button" class="chip" aria-pressed={sub === x.id} onClick={() => ir(x.id)}>{x.nome}</button>)}
      </div>
    </>
  );
  if (sub === 'inicio') {
    const contagem: Record<string, { ok: number; total: number; selo: string; meta: string }> = {};
    for (const t of TRILHAS) { const m = maestriaTrilha(prog, t.id, LICOES, loadDesafios(kv())); contagem[t.id] = { ok: m.feitas, total: m.total, selo: m.selo, meta: textoMeta(m) }; }
    return (
      <div class="escola">
        {subnav}
        <EscolaInicio
          estado={loadMetodo(kv())}
          feitas={LICOES.filter((l) => (prog[l.id] ?? 0) > 0).length}
          total={LICOES.length}
          estrelas={Object.values(prog).reduce((a, b) => a + b, 0)}
          contagem={contagem}
          onBiblioteca={(t) => { setTrilha(t ?? null); setSub('biblioteca'); }}
          onMetodo={(s) => { setMetodoSub(s); setSub('metodo'); }}
          onFinais={() => setSub('finais')}
          onCalculo={() => setSub('calculo')}
          onCurriculo={() => setSub('curriculo')}
          onAlbum={() => setSub('album')}
        />
      </div>
    );
  }
  if (sub !== 'biblioteca') {
    return (
      <div class="escola">
        {subnav}
        {sub === 'curriculo' ? <Curriculo key={`${query.nivel}-${query.licao}`} inicio={{ nivel: Number(query.nivel) || undefined, licao: query.licao, prova: query.prova === '1' }} /> : sub === 'finais' ? <Finais /> : sub === 'calculo' ? <CalculoTodos /> : sub === 'album' ? <Album /> : sub === 'progresso' ? <EscolaProgresso /> : sub === 'licoes' ? <LessonsTab key={licoesId ?? ''} lessonId={licoesId} /> : sub === 'aberturas' ? <AberturasTab /> : sub === 'finaismotor' ? <FinaisTab /> : <Metodo key={metodoSub ?? ''} inicial={metodoSub} />}
      </div>
    );
  }
  useVoltar(open && (() => { setOpen(null); setProg(loadEscola(kv())); }), PRIO.tela);
  if (open) return <EscolaLesson key={open.id} licao={open} onExit={() => { setOpen(null); setProg(loadEscola(kv())); }} onAbrir={(l) => { setProg(loadEscola(kv())); setOpen(l); }} />;

  return (
    <div class="escola">
      {subnav}
      <h2 class="hub-sec__h">Biblioteca{trilha ? ` · ${TRILHAS.find((t) => t.id === trilha)?.nome ?? ''}` : ''}</h2>
      <div class="escola__tools">
        <input class="escola__search" type="search" placeholder="Buscar lição (ex.: siciliana, centro)" aria-label="Buscar lição" value={busca} onInput={(e) => setBusca((e.target as HTMLInputElement).value)} />
        <div class="chips" role="group" aria-label="Filtrar por nível">
          {NIVEIS.map((n) => <button key={n.id} type="button" class="chip" aria-pressed={nivel === n.id} onClick={() => setNivel(n.id)}>{n.nome}</button>)}
          <button type="button" class="chip" aria-pressed={soFav} onClick={() => setSoFav((v) => !v)}>★ Favoritas</button>
        </div>
      </div>
      {lista.length === 0 && <p class="muted" role="status">Nenhuma lição encontrada. Tente outra busca.</p>}
      {TRILHAS.map((t) => {
        const itens = lista.filter((l) => l.trilha === t.id);
        if (!itens.length) return null;
        const ok = itens.filter((l) => (prog[l.id] ?? 0) > 0).length;
        const m = maestriaTrilha(prog, t.id, LICOES, loadDesafios(kv()));
        return (
          <section key={t.id} class="escola__trilha" aria-labelledby={`tr-${t.id}`}>
            <div class="escola__trilha-head">
              <h2 id={`tr-${t.id}`} class="escola__trilha-nome">{t.nome}{m.selo !== 'nenhum' && <span class={`selo selo--${m.selo}`}><Icone de="medal" size={14} class="ico-inline" /> {SELO_NOME[m.selo]}</span>}</h2>
              <span class="escola__trilha-sub">{t.sub} · {ok}/{itens.length}</span>
            </div>
            {!busca && nivel === 'todos' && (
              <div class="escola__maestria">
                <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.pct} aria-label={`Rumo ao próximo selo de ${t.nome}: ${m.pct}%`}><i style={{ width: `${m.pct}%` }} /></div>
                <span class="escola__trilha-sub">{textoMeta(m)}</span>
              </div>
            )}
            <ul class="escola__grid">
              {itens.map((l) => {
                const n = prog[l.id] ?? 0;
                return (
                  <li key={l.id}>
                    <button type="button" class={`escola__card${n ? ' escola__card--done' : ''}`} onClick={() => setOpen(l)}>
                      <span class="escola__card-top">
                        <span class={`escola__nivel escola__nivel--${l.nivel}`}>{NIVEL_NOME[l.nivel]}</span>
                        <span class="escola__lado" aria-label={l.lado === 'w' ? 'Você joga de brancas' : 'Você joga de pretas'}>{l.lado === 'w' ? <><Icone de="king" size={14} class="ico-inline" /> Brancas</> : <><Icone de="king" size={14} class="ico-inline ico-solid" /> Pretas</>}</span>
                      </span>
                      <span class="escola__card-title">{n > 0 && <span class="escola__check" aria-hidden="true"><Icone de="check" size={16} class="ico-inline" /></span>}{l.titulo}</span>
                      <span class="escola__card-sum">{l.resumo}</span>
                      <Stars n={n} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
