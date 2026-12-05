import { useEffect, useMemo, useState } from 'preact/hooks';
import { LICOES, NIVEL_NOME, TRILHAS, licaoPorId, type Licao, type Nivel } from '../../content/escola';
import { Card } from '../../ui';
import { filtrarLicoes, loadEscola } from './escola';
import { kv } from './logic';
import EscolaLesson, { Stars } from './EscolaLesson';
import './escola.css';
import './escolaCurriculo.css';
import { useLocation } from '../../app/router';
import Curriculo from './EscolaCurriculo';
import Metodo from './EscolaMetodo';

const NIVEIS: { id: Nivel | 'todos'; nome: string }[] = [
  { id: 'todos', nome: 'Todos' },
  { id: 'iniciante', nome: NIVEL_NOME.iniciante },
  { id: 'intermediario', nome: NIVEL_NOME.intermediario },
  { id: 'avancado', nome: NIVEL_NOME.avancado },
];

type Sub = 'biblioteca' | 'curriculo' | 'metodo';
const SUBS: { id: Sub; nome: string }[] = [{ id: 'biblioteca', nome: 'Biblioteca' }, { id: 'curriculo', nome: 'Currículo até mestre' }, { id: 'metodo', nome: 'Método' }];

export default function EscolaTab({ lessonId }: { lessonId?: string }) {
  const { query } = useLocation();
  const [sub, setSub] = useState<Sub>(() => (SUBS.find((s) => s.id === query.sub)?.id ?? 'biblioteca') as Sub);
  useEffect(() => { const q = SUBS.find((s) => s.id === query.sub)?.id; if (q) setSub(q); }, [query.sub, query.nivel, query.licao]);
  const [open, setOpen] = useState<Licao | null>(() => (lessonId ? licaoPorId(lessonId) ?? null : null));
  const [prog, setProg] = useState(() => loadEscola(kv()));
  const [nivel, setNivel] = useState<Nivel | 'todos'>('todos');
  const [busca, setBusca] = useState('');
  const lista = useMemo(() => filtrarLicoes(nivel, busca), [nivel, busca]);

  if (sub !== 'biblioteca') {
    return (
      <div class="escola">
        <div class="escola__subnav" role="group" aria-label="Seções da Escola">
          {SUBS.map((s) => <button key={s.id} type="button" class="chip" aria-pressed={sub === s.id} onClick={() => setSub(s.id)}>{s.nome}</button>)}
        </div>
        {sub === 'curriculo' ? <Curriculo key={`${query.nivel}-${query.licao}`} inicio={{ nivel: Number(query.nivel) || undefined, licao: query.licao }} /> : <Metodo />}
      </div>
    );
  }
  if (open) return <EscolaLesson key={open.id} licao={open} onExit={() => { setOpen(null); setProg(loadEscola(kv())); }} />;

  const feitas = LICOES.filter((l) => (prog[l.id] ?? 0) > 0).length;
  const estrelas = Object.values(prog).reduce((a, b) => a + b, 0);
  return (
    <div class="escola">
      <Card tone="accent">
        <div class="escola__hero">
          <div>
            <div class="module__title">Escola do Clever Hans</div>
            <div class="module__sub">Aberturas, gambitos, estratégia e fundamentos. Tudo offline, jogando contra o treinador.</div>
          </div>
          <div class="escola__score" aria-label={`${feitas} de ${LICOES.length} lições concluídas, ${estrelas} estrelas`}>
            <strong>{feitas}/{LICOES.length}</strong><span>lições</span>
            <span class="escola__stars-total">★ {estrelas}</span>
          </div>
        </div>
      </Card>
      <div class="escola__subnav" role="group" aria-label="Seções da Escola">
        {SUBS.map((s) => <button key={s.id} type="button" class="chip" aria-pressed={sub === s.id} onClick={() => setSub(s.id)}>{s.nome}</button>)}
      </div>
      <div class="escola__tools">
        <input class="escola__search" type="search" placeholder="Buscar lição (ex.: siciliana, centro)" aria-label="Buscar lição" value={busca} onInput={(e) => setBusca((e.target as HTMLInputElement).value)} />
        <div class="chips" role="group" aria-label="Filtrar por nível">
          {NIVEIS.map((n) => <button key={n.id} type="button" class="chip" aria-pressed={nivel === n.id} onClick={() => setNivel(n.id)}>{n.nome}</button>)}
        </div>
      </div>
      {lista.length === 0 && <p class="muted" role="status">Nenhuma lição encontrada. Tente outra busca.</p>}
      {TRILHAS.map((t) => {
        const itens = lista.filter((l) => l.trilha === t.id);
        if (!itens.length) return null;
        const ok = itens.filter((l) => (prog[l.id] ?? 0) > 0).length;
        return (
          <section key={t.id} class="escola__trilha" aria-labelledby={`tr-${t.id}`}>
            <div class="escola__trilha-head">
              <h2 id={`tr-${t.id}`} class="escola__trilha-nome">{t.nome}</h2>
              <span class="escola__trilha-sub">{t.sub} · {ok}/{itens.length}</span>
            </div>
            <ul class="escola__grid">
              {itens.map((l) => {
                const n = prog[l.id] ?? 0;
                return (
                  <li key={l.id}>
                    <button type="button" class={`escola__card${n ? ' escola__card--done' : ''}`} onClick={() => setOpen(l)}>
                      <span class="escola__card-top">
                        <span class={`escola__nivel escola__nivel--${l.nivel}`}>{NIVEL_NOME[l.nivel]}</span>
                        <span class="escola__lado" aria-label={l.lado === 'w' ? 'Você joga de brancas' : 'Você joga de pretas'}>{l.lado === 'w' ? '♔ Brancas' : '♚ Pretas'}</span>
                      </span>
                      <span class="escola__card-title">{n > 0 && <span class="escola__check" aria-hidden="true">✓</span>}{l.titulo}</span>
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
