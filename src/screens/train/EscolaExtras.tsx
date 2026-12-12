// Ciclos de retenção 2–11: cartões pequenos da Escola. A lógica fica em src/progress/ciclos.ts.
import { useEffect, useState } from 'preact/hooks';
import { getProgress } from '../../services';
import { LICOES, TRILHAS, type Licao } from '../../content/escola';
import { loadDesafios, loadEscola, maestriaTrilha } from './escola';
import { textoMeta } from '../../progress/maestria';
import { kv, loadLessonsDone } from './logic';
import * as Cam from '../../progress/caminho';
import { TRAIL } from '../../content/lessons';
import { loadMetodo } from './escolaMetodoDados';
import { contarEvento } from '../../platform/metricas';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { registrarAcao } from '../../progress/jornadaServico';
import * as C from '../../progress/ciclos';

/** Ciclo 2: lances aprendidos e marco de lições. */
export function Conquistas() {
  const prog = loadEscola(kv());
  const feitas = Object.keys(prog).length;
  const m = C.marcoLicoes(feitas);
  return (
    <p class="extras__linha" role="status">
      Você já conhece <strong>{C.lancesAprendidos(LICOES, prog)}</strong> lances das lições.
      {m.proximo ? ` Próximo marco: ${m.proximo} lições (faltam ${m.faltam}).` : ' Todos os marcos de lições alcançados!'}
    </p>
  );
}

/** Ciclo 3: meta semanal de estrelas, escolhida pelo aluno. */
export function MetaSemana() {
  const [e, setE] = useState(() => C.lerSemana(kv(), new Date()));
  const pct = Math.min(100, Math.round((e.ganhas / e.meta) * 100));
  return (
    <section class="card" aria-labelledby="ex-sem">
      <h2 id="ex-sem" class="hub-sec__h">Meta da semana</h2>
      <p>{e.ganhas >= e.meta ? `Meta batida: ${e.ganhas} estrelas nesta semana!` : `${e.ganhas} de ${e.meta} estrelas nesta semana.`}</p>
      <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Meta da semana"><i style={{ width: `${pct}%` }} /></div>
      <div class="extras__chips" role="group" aria-label="Escolher a meta da semana">
        {C.METAS_SEMANA.map((m) => <button key={m} type="button" class="chip" aria-pressed={e.meta === m} onClick={() => setE(C.escolherMetaSemana(kv(), new Date(), m))}>{m} estrelas</button>)}
      </div>
    </section>
  );
}

/** Ciclo 4: escolher a ideia que leva da lição (fim da prática). */
export function LevarIdeia({ licao }: { licao: Licao }) {
  const [escolhida, setEscolhida] = useState(() => C.lerCaderno(kv()).find((a) => a.id === licao.id)?.ideia ?? '');
  return (
    <div class="extras__levar">
      <p class="extras__linha"><strong>Qual ideia você leva desta lição?</strong> Ela vai para o seu caderno.</p>
      <div class="extras__chips" role="group" aria-label="Ideia para o caderno">
        {licao.ideias.map((i) => <button key={i} type="button" class="chip" aria-pressed={escolhida === i} onClick={() => { C.anotar(kv(), { id: licao.id, titulo: licao.titulo, ideia: i, dia: new Date().toISOString().slice(0, 10) }); setEscolhida(i); }}>{i}</button>)}
      </div>
    </div>
  );
}

/** Ciclo 4: as últimas anotações do caderno. */
export function Caderno() {
  const l = C.lerCaderno(kv()).slice(0, 5);
  if (!l.length) return null;
  return (
    <section class="card" aria-labelledby="ex-cad">
      <h2 id="ex-cad" class="hub-sec__h">Meu caderno</h2>
      <ul class="extras__lista">{l.map((a) => <li key={a.id}><strong>{a.titulo}:</strong> {a.ideia}</li>)}</ul>
    </section>
  );
}

/** Ciclo 5: botão de favoritar dentro da lição. */
export function BotaoFavorita({ id }: { id: string }) {
  const [fav, setFav] = useState(() => C.lerFavoritas(kv()).includes(id));
  return <button type="button" class="chip" aria-pressed={fav} onClick={() => setFav(C.alternarFavorita(kv(), id).includes(id))}>{fav ? '★ Favorita' : '☆ Favoritar'}</button>;
}

/** Ciclo 6: calendário das últimas 12 semanas. */
export function Calendario() {
  const [g, setG] = useState<C.DiaGrade[] | null>(null);
  useEffect(() => { let vivo = true; getProgress().habitDays().then((h) => vivo && setG(C.gradeDias(h.days, new Date()))).catch(() => {}); return () => { vivo = false; }; }, []);
  if (!g) return null;
  const n = g.filter((d) => d.nivel > 0).length;
  return (
    <section class="card" aria-labelledby="ex-cal">
      <h2 id="ex-cal" class="hub-sec__h">Meus dias de estudo</h2>
      <div class="cal" role="img" aria-label={`${n} dias com estudo nas últimas 12 semanas`}>{g.map((d) => <i key={d.dia} class={`cal__d cal__d--${d.nivel}`} title={d.dia} />)}</div>
      <p class="extras__linha">{n} dias com estudo nas últimas 12 semanas.</p>
    </section>
  );
}

/** Ciclo 7a: atalho para a lição mais curta ainda não feita. */
export function Rapidinha() {
  const l = C.licaoRapida(LICOES, loadEscola(kv()));
  if (!l) return null;
  return <a class="escola__link" href={`#/train?aba=escola&sub=biblioteca&id=${encodeURIComponent(l.id)}`}>Sem muito tempo? Rapidinha: {l.titulo} ({l.lance.length} lances) →</a>;
}

/** Ciclo 7b: o estilo que aparece pelo que o aluno estudou. */
export function Estilo() {
  const e = C.estiloDoAluno(LICOES, loadEscola(kv()));
  if (!e) return null;
  return <p class="extras__linha">Seu estilo: <strong>{e}</strong>. {C.ESTILO_TEXTO[e]}</p>;
}

const hojeDia = (): string => new Date().toISOString().slice(0, 10);

/** Ciclo 8: flash de abertura (5 por dia). */
export function FlashAbertura() {
  const [resta, setResta] = useState(() => C.flashRestantes(kv(), hojeDia()));
  const [f, setF] = useState<C.Flash | null>(null);
  const [resp, setResp] = useState('');
  const novo = () => { setResp(''); setF(C.gerarFlash(LICOES, loadEscola(kv()), Math.random)); };
  if (!C.gerarFlash(LICOES, loadEscola(kv()), () => 0)) return null;
  const responder = (san: string) => {
    if (!f || resp) return;
    setResp(san);
    setResta(C.contarFlash(kv(), hojeDia()));
    registrarAcao('revisao', san === f.certo);
  };
  return (
    <section class="card" aria-labelledby="ex-flash">
      <h2 id="ex-flash" class="hub-sec__h">Flash de abertura</h2>
      {!f ? (
        resta > 0 ? <><p class="extras__linha">Lembra das linhas que estudou? {resta} de {C.FLASH_POR_DIA} flashes hoje.</p><button type="button" class="btn btn--primary" onClick={novo}>Começar</button></>
          : <p class="extras__linha">Flashes de hoje feitos. Amanhã tem mais.</p>
      ) : (
        <>
          <p class="extras__linha">{f.titulo}: qual é o lance da linha?</p>
          <div class="extras__tab"><TabuleiroEscola fen={f.fen} orientation={f.lado === 'w' ? 'white' : 'black'} dicas={false} /></div>
          <div class="extras__chips" role="group" aria-label="Opções de lance">
            {f.opcoes.map((o) => <button key={o} type="button" class={`chip${resp && o === f.certo ? ' chip--ok' : ''}`} aria-pressed={resp === o} disabled={!!resp} onClick={() => responder(o)}>{o}</button>)}
          </div>
          {resp && <p role="status" class="extras__linha">{resp === f.certo ? 'Isso! Você lembrou.' : `Era ${f.certo}. Vale rever a lição.`}</p>}
          {resp && (resta > 0 ? <button type="button" class="btn btn--secondary" onClick={novo}>Próximo ({resta})</button> : <p class="extras__linha">Flashes de hoje feitos.</p>)}
        </>
      )}
    </section>
  );
}

/** Ciclo 9: uma pergunta por dia sobre a ideia de uma lição já feita. */
export function LembraIdeia() {
  const [q] = useState(() => (C.quizFeitoHoje(kv(), hojeDia()) ? null : C.gerarQuiz(LICOES, loadEscola(kv()), Math.random)));
  const [resp, setResp] = useState('');
  if (!q) return null;
  const responder = (o: string) => { if (resp) return; setResp(o); C.marcarQuiz(kv(), hojeDia()); registrarAcao('revisao', o === q.certa); };
  return (
    <section class="card" aria-labelledby="ex-quiz">
      <h2 id="ex-quiz" class="hub-sec__h">Lembra a ideia?</h2>
      <p class="extras__linha">Qual destas ideias é da lição <strong>{q.titulo}</strong>?</p>
      <div class="extras__opcoes" role="group" aria-label="Opções">
        {q.opcoes.map((o) => <button key={o} type="button" class={`chip${resp && o === q.certa ? ' chip--ok' : ''}`} aria-pressed={resp === o} disabled={!!resp} onClick={() => responder(o)}>{o}</button>)}
      </div>
      {resp && <p role="status" class="extras__linha">{resp === q.certa ? 'Isso! Ideia guardada.' : 'Quase. A certa está marcada; amanhã tem outra.'}</p>}
    </section>
  );
}

/** Ciclo 10a: o aluno escolhe uma trilha foco para a semana. */
export function FocoSemana() {
  const [foco, setFoco] = useState(() => C.lerFoco(kv(), new Date()));
  const t = TRILHAS.find((x) => x.id === foco);
  return (
    <section class="card" aria-labelledby="ex-foco">
      <h2 id="ex-foco" class="hub-sec__h">Foco da semana</h2>
      {t ? <p class="extras__linha"><strong>{t.nome}</strong>: {textoMeta(maestriaTrilha(loadEscola(kv()), t.id, LICOES, loadDesafios(kv())))}. <a class="escola__link" href="#/train?aba=escola&sub=biblioteca">Abrir a Biblioteca →</a></p>
        : <p class="extras__linha">Escolha uma trilha para focar nesta semana. Dá para trocar quando quiser.</p>}
      <div class="extras__chips" role="group" aria-label="Trilha foco da semana">
        {TRILHAS.map((x) => <button key={x.id} type="button" class="chip" aria-pressed={foco === x.id} onClick={() => { C.escolherFoco(kv(), new Date(), x.id); setFoco(x.id); }}>{x.nome}</button>)}
      </div>
    </section>
  );
}

/** Ciclo 10b: o aluno diz por que estuda; o app lembra com carinho. */
export function MeuMotivo() {
  const [m, setM] = useState(() => C.lerMotivo(kv()));
  const [editar, setEditar] = useState(false);
  if (m && !editar) return <p class="extras__linha">Seu motivo: <strong>{m}</strong>. Cada lição te deixa mais perto. <button type="button" class="escola__link" onClick={() => setEditar(true)}>trocar</button></p>;
  return (
    <div>
      <p class="extras__linha">Por que você estuda xadrez?</p>
      <div class="extras__chips" role="group" aria-label="Meu motivo">
        {C.MOTIVOS.map((x) => <button key={x} type="button" class="chip" aria-pressed={m === x} onClick={() => { C.escolherMotivo(kv(), x); setM(x); setEditar(false); }}>{x}</button>)}
      </div>
    </div>
  );
}

/** Ciclo 11a: resumo da semana passada. */
export function ResumoSemana() {
  const agora = new Date();
  const r = C.resumoSemanaPassada(C.lerSemana(kv(), agora), C.lerCaderno(kv()), agora);
  if (!r) return null;
  return <p class="extras__linha">Semana passada: <strong>{r.estrelas}</strong> estrela(s) e <strong>{r.ideias}</strong> ideia(s) no caderno. Bom trabalho!</p>;
}

/** Ciclo 11c: lição feita há mais de 14 dias, boa hora de revisar. */
export function HoraRevisar() {
  const l = C.paraRevisar(LICOES, loadEscola(kv()), C.lerJSON<Record<string, number>>(kv(), C.DATAS_KEY, {}), Date.now());
  if (!l.length) return null;
  return <a class="escola__link" href={`#/train?aba=escola&sub=biblioteca&id=${encodeURIComponent(l[0].id)}`}>Hora de revisar: {l[0].titulo}{l.length > 1 ? ` (+${l.length - 1})` : ''} →</a>;
}

/** Estratégia da Escola, etapa 6: sessão de 10 minutos com fim claro. */
export function Sessao10({ revisoes }: { revisoes: number }) {
  const dia = hojeDia();
  const [feitos, setFeitos] = useState(() => Cam.lerSessao(kv(), dia));
  const passo = Cam.proximoPasso(loadMetodo(kv()), loadLessonsDone(kv()));
  const itens: { id: Cam.PassoSessao; t: string; s: string; href: string }[] = [
    { id: 'revisao', t: 'Revisão', s: revisoes > 0 ? `${revisoes} posição(ões) para rever` : 'Lembre uma ideia já estudada', href: revisoes > 0 ? '#/train?aba=escola&sub=metodo' : '#/train?aba=escola&sub=progresso' },
    { id: 'licao', t: 'Lição nova', s: passo.titulo, href: passo.href },
    { id: 'desafio', t: 'Desafio', s: 'Um puzzle do seu nível', href: '#/train?aba=puzzles' },
  ];
  const marcar = (id: Cam.PassoSessao) => { const r = Cam.marcarSessao(kv(), dia, id); setFeitos(r.feitos); if (r.completou) contarEvento('sessao10'); };
  const n = feitos.length;
  return (
    <section class="card sessao10" aria-labelledby="ex-s10">
      <h2 id="ex-s10" class="hub-sec__h">Sessão de 10 minutos · {n} de 3</h2>
      {n >= 3 ? <p class="extras__linha" role="status">Sessão completa! Bom trabalho. Se quiser, descanse e volte amanhã.</p> : (
        <ol class="sessao10__lista">
          {itens.map((it) => (
            <li key={it.id}>
              <a class={`sessao10__item${feitos.includes(it.id) ? ' sessao10__item--ok' : ''}`} href={it.href} onClick={() => marcar(it.id)}>
                <span aria-hidden="true">{feitos.includes(it.id) ? '✓' : '○'}</span> <b>{it.t}</b> <small>{it.s}</small>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const ROTULO_TEMA: Record<Cam.EstadoTema, string> = { novo: 'novo', aprendido: 'aprendido', firme: 'firme' };
/** Estratégia da Escola, etapa 7: mapa dos temas (módulos de Lições) com novo, aprendido e firme. */
export function MapaTemas() {
  const feitas = loadLessonsDone(kv());
  const reg = Cam.lerTemas(kv());
  const agora = Date.now();
  return (
    <div>
      <p class="extras__linha">Firme = você revisou o tema dias depois de aprender. Se ficar muito tempo sem ver, ele volta para "aprendido": vale revisar.</p>
      <ul class="mapa-temas">
        {TRAIL.map((m) => {
          const completo = m.lessons.every((l) => feitas.includes(l.id));
          const e = Cam.estadoTema(completo, reg[m.id], agora);
          const prox = m.lessons.find((l) => !feitas.includes(l.id)) ?? m.lessons[0];
          return (
            <li key={m.id}>
              <a class={`mapa-temas__t mapa-temas__t--${e.estado}`} href={`#/train?aba=licoes&id=${encodeURIComponent(prox.id)}`} onClick={() => { if (e.revisar) contarEvento('revisar_tema'); }}>
                <b>{m.title}</b><small>{ROTULO_TEMA[e.estado]}{e.revisar ? ' · vale revisar' : ''}</small>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Estratégia da Escola, etapa 9: o aluno escolhe um objetivo e vê os módulos mais úteis para ele. */
export function Objetivo() {
  const [o, setO] = useState(() => Cam.lerObjetivo(kv()));
  const rec = o ? Cam.recomendados(o, loadLessonsDone(kv())) : [];
  return (
    <section class="card" aria-labelledby="ex-obj">
      <h2 id="ex-obj" class="hub-sec__h">Seu objetivo</h2>
      <div class="extras__chips" role="group" aria-label="Seu objetivo">
        {Cam.OBJETIVOS.map((x) => <button key={x.id} type="button" class="chip" aria-pressed={o === x.id} onClick={() => { Cam.escolherObjetivo(kv(), x.id); setO(x.id); contarEvento('objetivo'); }}>{x.nome}</button>)}
      </div>
      {o ? (
        <ul class="extras__lista">
          {rec.map((r) => <li key={r.modulo}><a class="escola__link" href={`#/train?aba=licoes&id=${encodeURIComponent(r.licao)}`}>Recomendado: {r.titulo} →</a></li>)}
        </ul>
      ) : <p class="extras__linha">Escolha um objetivo para ver os módulos mais úteis. Dá para trocar quando quiser, e nada fica escondido.</p>}
    </section>
  );
}
