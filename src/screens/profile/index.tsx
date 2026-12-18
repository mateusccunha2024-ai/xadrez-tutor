import { abrirGuia } from '../../tutorial/Host';
import { GUIAS_CENTRAL } from '../../tutorial/logica';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { NomeIcone } from '../../ui';
import { CARTOES_INICIO, mudarTela, type Tela } from '../../platform/tela';
import { lerFundo, salvarFundo, tirarFundo } from '../../platform/fundo';
import { DEFAULT_THEME, getTheme } from '../../ui/themes';
import { APP_VERSION_CODE, APP_VERSION_NAME, checkForUpdates, type Manifest } from '../../platform/update';
import { procurarVersaoWeb, textoVersaoWeb } from '../../platform/atualizacaoWeb';
import { UpdateDialog } from '../../app/UpdateNotice';
import { openExternal } from '../../platform/inappbrowser';
import { voiceSupported } from '../../platform/voice';
import { resetPuzzles } from '../../services';
import { COACH_NAME } from '../../coach';
import { themeName } from '../../content/puzzles';
import { getProgress } from '../../services';
import { Button, Card, Icone, Modal, Mascot, Skeleton, Toast, IconChesscom, IconSettings } from '../../ui';
import HistoricoMoedas from './HistoricoMoedas';
import { useLocation } from '../../app/router';
import { ConfigPanel } from './Config';
import { aplicarLembrete, ultimoErro } from '../../platform/reminder';
import { inteligenteLigado, lerHist, salvarInteligente, sugerirHorario, textoSugestao, horarioAjustado } from '../../platform/horarioInteligente';
import { avisosFechadoPreferido, prefsAvisosNativo, salvarAvisosFechado, sincronizarAvisos, sistemaDisponivel, testarAvisoNativo, testarLembreteNativo } from '../../platform/sistema';
import { alternar as alternarNotif, CATEGORIAS_NOTIF, lerNotifOff, salvarNotifOff, type CategoriaNotif } from '../../platform/notifPrefs';
import { abrirAjustesNotificacao, ativarPush, FCM_CONFIGURADO, lerEstado, notificacoesAtivas, pedirNotificacoes, pushNativo, type NotifEstado } from '../../platform/push';
import { pushServidor } from '../../app/PushPrompt';
import { api, baseUrl, lerConta } from '../../online/api';
import {
  buy, chartPoints, describeUnavailable, getAvailability, getSettings, loadSnapshot, manage, METAS, nivelNome, ratingSeries, restore,
  currentPlan, type Availability, type MetaMin, type Snapshot,
} from '../../platform';
import { importBackup, saveBackupFile } from '../../platform/backup';
import { FONTE, LAYOUT } from '../../platform/settings';
import EditarPerfil from './EditarPerfil';
import BarraNav from './BarraNav';
import PickerFigurinhas from '../../figurinhas/Picker';
import { chatDesconhecidos, salvarChatDesconhecidos } from '../../online/prefsChat';
import { Avatar } from '../social/ui';
import { lerAvatarLocal } from '../../social/avatar';
import { ligado as metricasLigadas, definirLigado as definirMetricas } from '../../platform/metricas';
import Achievements from './Achievements';
import Titulos from './Titulos';
import ContaCard from './ContaCard';
import { CartaoRatings } from '../rankings/Ratings';
import Acessorios from './Acessorios';
import Stats from './Stats';
import MapaErros from './MapaErros';
import { textoPendentes, totalPendentes, usePendentesSociais } from '../../social/pendentes';
import '../../ui/hub.css';
import './profile.css';

interface Data { snap: Snapshot; fracos: string[] }
type Aviso = { msg: string; tone: 'ok' | 'warn' | 'error' } | null;

async function load(): Promise<Data> {
  const p = getProgress();
  const [snap, fracos] = await Promise.all([loadSnapshot(p), p.weakestThemes(4)]);
  return { snap, fracos };
}

export default function Profile() {
  const [data, setData] = useState<Data | null>(null);
  const [erro, setErro] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const loc = useLocation();
  const reload = () => load().then(setData).catch(() => setErro(true));
  const [editar, setEditar] = useState(false);
  const [avatarLocal, setAvatarLocal] = useState(lerAvatarLocal);

  useEffect(() => { void reload(); }, []);

  if (erro) return <div class="pf-note" role="alert">Não consegui ler seu progresso. Tente recarregar o app.</div>;
  if (!data) return <div class="stack" aria-busy="true"><Skeleton height="84px" label="Carregando perfil" /><Skeleton height="120px" /><Skeleton height="160px" /></div>;

  const { snap, fracos } = data;
  const p = snap.profile;
  return (
    <div class="stack">
      <h1 class="screen-title">Perfil</h1>
      <div class="pf-head">
        <button type="button" class="pf-avbtn" aria-label="Editar perfil: nome e foto" onClick={() => setEditar(true)}>
          {avatarLocal ? <Avatar nome={p.nome} tam={72} avatar={avatarLocal} /> : <Mascot expression="feliz" size={72} decorative />}
          <span class="pf-avbtn__lapis" aria-hidden="true"><Icone de="edit" size={14} /></span>
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div class="pf-name">{p.nome}</div>
          <div class="pf-sub">Rating estimado <b style={{ color: 'var(--text)' }}>{p.ratingEstimado}</b> · {nivelNome(p.ratingEstimado)}</div>
        </div>
        {editar && (
          <EditarPerfil titulo="Editar perfil" rotuloNome="Nome" nome={p.nome} maxNome={24} dicaNome="Aparece no seu perfil e nas mensagens do professor."
            salvarNome={async (n) => { try { await getProgress().setNome(n); void reload(); return ''; } catch { return 'Não deu para salvar o nome.'; } }}
            onClose={() => { setEditar(false); setAvatarLocal(lerAvatarLocal()); }} />
        )}
        <a class="pf-gear" href="#/profile?cfg=menu" aria-label="Configurações"><IconSettings width={26} height={26} /></a>
      </div>

      <Atalhos />

      <div class="pf-stats">
        <Stat v={p.partidas} k="partidas" />
        <Stat v={snap.streak} k={snap.streak === 1 ? 'dia seguido' : 'dias seguidos'} />
        <Stat v={p.nivelInicial} k="nível inicial" />
      </div>

      <CartaoRatings />
      <ContaCard />
      <HistoricoMoedas />
      <Titulos snap={snap} />
      <Achievements snap={snap} />
      <Acessorios snap={snap} />

      <Card title="Temas para melhorar">
        {fracos.length ? (
          <div class="pf-tags">
            {fracos.map((t) => <a key={t} class="pf-tag" href={`#/train?aba=puzzles&tema=${encodeURIComponent(t)}`}>{themeName(t)}</a>)}
          </div>
        ) : <p class="pf-muted">Ainda não tenho dados. Resolva alguns puzzles e eu mostro onde você mais erra.</p>}
      </Card>

      <Card title="Seu rating">
        <RatingChart snap={snap} />
      </Card>

      <Stats snap={snap} />
      <MapaErros />

      {loc.query.cfg !== undefined && (
        <ConfigPanel secao={loc.query.cfg} onClose={() => location.replace('#/profile')}>
          {(sec) => sec === 'tabuleiro' ? <Card title="Tabuleiro e peças"><a class="pf-lojalink" href="#/aparencia">Escolher tabuleiro e peças em Aparência</a></Card>
            : sec === 'ajuda' ? <ComoFunciona />
            : sec === 'premium' ? <PremiumCard setAviso={setAviso} />
            : sec === 'backup' ? <Backup setAviso={setAviso} onImported={reload} />
            : sec === 'atualizacao' ? <Updates />
            : sec === 'conta' ? <ContaCard />
            : <Settings onChange={reload} secao={sec} />}
        </ConfigPanel>
      )}

      {aviso && <Toast message={aviso.msg} tone={aviso.tone} onClose={() => setAviso(null)} autoCloseMs={6000} />}
    </div>
  );
}

/** Amigos e Chess.com saíram da barra inferior: atalhos grandes no topo do Perfil. */
function Atalhos() {
  const pend = usePendentesSociais();
  const txt = textoPendentes(pend);
  return (
    <nav aria-label="Atalhos">
      <ul class="hub-grid pf-atalhos">
        <li>
          <a class="tile pf-atalho" href="#/amigos" aria-label={txt ? `Amigos: ${txt}` : undefined}>
            <span class="tile__ico pf-atalho__ico" aria-hidden="true"><Icone de="people" size={22} />{totalPendentes(pend) > 0 && <span class="pf-atalho__dot" />}</span>
            <span class="tile__t">Amigos</span>
            <span class={txt ? 'tile__s pf-atalho__novo' : 'tile__s'}>{txt || 'Conversas, desafios e pedidos'}</span>
          </a>
        </li>
        <li>
          <a class="tile pf-atalho" href="#/chesscom">
            <span class="tile__ico" aria-hidden="true"><IconChesscom width={22} height={22} /></span>
            <span class="tile__t">Chess.com</span>
            <span class="tile__s">Importe e analise suas partidas</span>
          </a>
        </li>
        <li>
          <a class="tile pf-atalho" href="#/aparencia">
            <span class="tile__ico" aria-hidden="true"><Icone de="knight" size={22} /></span>
            <span class="tile__t">Aparência</span>
            <span class="tile__s">Cores, estilo, tabuleiro e peças</span>
          </a>
        </li>
      </ul>
    </nav>
  );
}

function Stat({ v, k }: { v: number; k: string }) {
  return <div class="pf-stat"><div class="pf-stat__v">{v}</div><div class="pf-stat__k">{k}</div></div>;
}

/* ---------------- gráfico ---------------- */
function RatingChart({ snap }: { snap: Snapshot }) {
  const series = ratingSeries(snap.profile.nivelInicial, snap.games, snap.profile.criadoEm);
  if (series.length < 2) {
    return <p class="pf-muted">O gráfico aparece depois da sua primeira partida valendo rating. Você começa em {snap.profile.nivelInicial}.</p>;
  }
  const W = 320, H = 130;
  const pts = chartPoints(series, W, H, 12);
  const rs = series.map((s) => s.rating);
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ');
  const last = series[series.length - 1].rating;
  return (
    <svg class="pf-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rating de ${series[0].rating} para ${last} em ${series.length - 1} partidas. Mínimo ${Math.min(...rs)}, máximo ${Math.max(...rs)}.`}>
      <line class="pf-chart__grid" x1="0" x2={W} y1={H - 1} y2={H - 1} />
      <path class="pf-chart__line" d={d} />
      {pts.length <= 40 && pts.map((q, i) => <circle key={i} class="pf-chart__dot" cx={q.x} cy={q.y} r="3" />)}
      <text class="pf-chart__txt" x="4" y="12">{Math.max(...rs)}</text>
      <text class="pf-chart__txt" x="4" y={H - 6}>{Math.min(...rs)}</text>
    </svg>
  );
}

/* ---------------- Premium ---------------- */
function PremiumCard({ setAviso }: { setAviso: (a: Aviso) => void }) {
  const [av, setAv] = useState<Availability | null>(null);
  const [plano, setPlano] = useState<'free' | 'premium' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let vivo = true;
    getAvailability().then((a) => { if (vivo) setAv(a); });
    currentPlan().then((pl) => { if (vivo) setPlano(pl); });
    return () => { vivo = false; };
  }, []);

  async function run(fn: typeof buy) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setAviso({ msg: r.message, tone: r.ok ? (r.premium === false ? 'warn' : 'ok') : 'warn' });
    if (r.premium) setPlano('premium');
  }

  return (
    <Card title="Premium" tone="accent">
      <div class="stack" style={{ gap: 'var(--s-3)' }}>
        {plano === 'premium' && <span class="pf-badge">ATIVO</span>}
        <ul class="pf-list">
          <li>Professor com IA: o {COACH_NAME} explica seus lances com mais profundidade</li>
          <li>Voz do professor em português</li>
          <li>Análise de partidas sem limite</li>
          <li>Compartilhável com a família (até 6 pessoas)</li>
        </ul>
        {!av && <Skeleton height="44px" />}
        {av?.kind === 'ready' && plano !== 'premium' && (
          <>
            <div class="pf-price">{av.priceString}<span class="pf-muted"> / mês</span></div>
            <Button size="lg" full disabled={busy} onClick={() => run(buy)}>Assinar Premium</Button>
          </>
        )}
        {av?.kind === 'ready' && plano === 'premium' && <Button variant="secondary" full onClick={() => manage()}>Gerenciar assinatura</Button>}
        {av && av.kind !== 'ready' && <div class="pf-note" role="status">{describeUnavailable(av)}</div>}
        {av && (av.kind === 'ready') && plano !== 'premium' && <Button variant="ghost" disabled={busy} onClick={() => run(restore)}>Restaurar compra</Button>}
      </div>
    </Card>
  );
}

/* ---------------- configurações ---------------- */
function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div class="pf-row">
      <span aria-hidden="true">{label}</span>
      <button type="button" role="switch" class="pf-switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
    </div>
  );
}

function Lembrete({ valor, onChange }: { valor: { ativo: boolean; hora: number; minuto: number }; onChange: (l: { ativo: boolean; hora: number; minuto: number }) => void }) {
  const [aviso, setAviso] = useState('');
  const [inteligente, setInteligente] = useState(() => inteligenteLigado(localStorage));
  const sugestao = sugerirHorario(lerHist(localStorage));
  const pad = (n: number) => String(n).padStart(2, '0');
  function alternarInteligente(v: boolean) {
    setInteligente(v); salvarInteligente(localStorage, v);
    const novo = v ? horarioAjustado(valor, sugestao) : null;
    if (novo) { const l = { ativo: true, ...novo }; onChange(l); void aplicarLembrete(l); setAviso(`Horário ajustado para ${pad(novo.hora)}:${pad(novo.minuto)}, pelos horários em que você costuma treinar.`); }
    else if (v) setAviso(sugestao ? 'Seu horário já combina com o seu hábito. Ele muda sozinho se o hábito mudar.' : 'Ainda estou aprendendo seu horário. Use o app alguns dias e eu ajusto.');
  }
  async function alternar(v: boolean) {
    setAviso('');
    if (!v) { onChange({ ...valor, ativo: false }); void aplicarLembrete({ ...valor, ativo: false }); return; }
    const r = await aplicarLembrete({ ...valor, ativo: true });
    if (r === 'ativo') { onChange({ ...valor, ativo: true }); setAviso(`Pronto! O Clever Hans te lembra todo dia às ${pad(valor.hora)}:${pad(valor.minuto)}.`); return; }
    onChange({ ...valor, ativo: false });
    if (r === 'negado') {
      setAviso('Ligue as notificações do Metchess na tela do Android e volte: o lembrete liga sozinho.');
      // voltou dos ajustes: tenta de novo uma vez
      const vis = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', vis); void alternar(true); };
      document.addEventListener('visibilitychange', vis);
    } else setAviso(`Não deu para ligar o lembrete neste aparelho.${ultimoErro ? ` (${ultimoErro})` : ''}`);
  }
  function hora(e: Event) {
    const [h, m] = (e.target as HTMLInputElement).value.split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) return;
    const l = { ativo: true, hora: h, minuto: m };
    if (inteligente) { setInteligente(false); salvarInteligente(localStorage, false); } // horário escolhido à mão vale mais
    onChange(l); void aplicarLembrete(l);
  }
  return (
    <>
      <Switch label="Lembrete diário" checked={valor.ativo} onChange={alternar} />
      {valor.ativo && (
        <label class="pf-row">
          <span>Horário do lembrete</span>
          <input type="time" value={`${pad(valor.hora)}:${pad(valor.minuto)}`} onChange={hora} style={{ minHeight: '44px' }} />
        </label>
      )}
      {valor.ativo && (
        <>
          <Switch label="Horário inteligente" checked={inteligente} onChange={alternarInteligente} />
          <div class="pf-note">
            O app anota só neste aparelho a que horas você abre o Metchess. Com o horário inteligente ligado, o lembrete passa a chegar um pouquinho antes do seu horário de costume.
            {sugestao ? ` Pelo seu uso, o horário ideal seria ${textoSugestao(sugestao)}.` : ' Ainda sem dados suficientes: use o app por alguns dias.'}
          </div>
        </>
      )}
      {valor.ativo && sistemaDisponivel() && (
        <Button variant="ghost" size="sm" onClick={async () => setAviso((await testarLembreteNativo()) ? 'Lembrete de teste enviado: confira a barra de notificações.' : 'As notificações do app estão desligadas. Ative em "Notificações do app" acima.')}>Testar agora</Button>
      )}
      {aviso && <div class="pf-note" role="status">{aviso}</div>}
    </>
  );
}

function Notificacoes() {
  const [e, setE] = useState(lerEstado);
  const [aviso, setAviso] = useState('');
  const [perm, setPerm] = useState<NotifEstado | null>(null);
  const [fechado, setFechado] = useState(avisosFechadoPreferido);
  const [off, setOff] = useState<CategoriaNotif[]>(lerNotifOff);
  const [testando, setTestando] = useState(false);
  useEffect(() => {
    const ler = () => { if (!document.hidden) { void notificacoesAtivas().then(setPerm); setE(lerEstado()); } };
    ler();
    document.addEventListener('visibilitychange', ler);
    return () => document.removeEventListener('visibilitychange', ler);
  }, []);
  if (!pushNativo()) return <div class="pf-note">As notificações funcionam no app Android.</div>;
  async function ativarPermissao() {
    setAviso('');
    const r = await pedirNotificacoes();
    setPerm(await notificacoesAtivas());
    if (r !== 'sim') { setAviso('Ligue as notificações do Metchess na tela do Android e volte para o app.'); return; }
    if (FCM_CONFIGURADO && lerConta()) { await ativarPush(pushServidor); setE(lerEstado()); }
    void sincronizarAvisos(lerConta(), baseUrl());
  }
  function mudarCategoria(id: CategoriaNotif, v: boolean) {
    const novo = salvarNotifOff(alternarNotif(off, id, v));
    setOff(novo);
    void prefsAvisosNativo(novo);
    const c = lerConta();
    if (c) void api.prefsPush(c.token, novo).catch(() => setAviso('Sem conexão: a mudança vale neste aparelho e vai ao servidor na próxima vez.'));
  }
  async function testar() {
    setAviso(''); setTestando(true);
    try {
      const c = lerConta();
      if (FCM_CONFIGURADO && lerEstado().ativo && c) {
        const r = await api.testarPush(c.token);
        if (r.enviado) { setAviso('Enviado pelo servidor. Deve aparecer em alguns segundos (barra, pop-up e tela de bloqueio).'); return; }
      }
      const ok = await testarAvisoNativo();
      setAviso(ok ? 'Notificação de teste mostrada. Se não apareceu em pop-up, toque em "Ajustes do Android".' : 'O Android bloqueou a notificação. Toque em "Ativar" ou em "Ajustes do Android".');
    } catch { setAviso('Não consegui testar agora. Confira a internet.'); }
    finally { setTestando(false); }
  }
  async function religar() {
    setAviso('');
    if (!lerConta()) { setAviso('Crie sua conta em Jogar online primeiro: os avisos de amigos vêm dela.'); return; }
    const r = await ativarPush(pushServidor);
    setE(lerEstado());
    void sincronizarAvisos(FCM_CONFIGURADO && lerEstado().ativo ? null : lerConta(), baseUrl());
    setAviso(r === 'ativo' ? 'Pronto: avisos instantâneos ligados.'
      : r === 'negado' ? 'O Android negou a permissão. Toque em "Ajustes do Android" e ligue as notificações.'
      : r === 'servidor' ? 'Não consegui falar com o servidor agora. Confira a internet e tente de novo.'
      : 'O Firebase não respondeu neste aparelho. O serviço reserva continua avisando (a cada 5 min).');
  }
  const tudoLigado = off.length === 0;
  return (
    <>
      <div class="pf-row">
        <span>Permissão do Android: <strong>{perm === 'sim' ? 'ligada' : perm ? 'desligada' : '…'}</strong></span>
        {perm && perm !== 'sim' && <Button size="sm" onClick={() => void ativarPermissao()}>Ativar</Button>}
      </div>
      <div class="pf-note">
        Entrega: <strong>{FCM_CONFIGURADO && e.ativo ? 'instantânea (Firebase)' : fechado ? 'pelo serviço do app (a cada 5 min)' : 'desligada com o app fechado'}</strong>
        {!lerConta() && '. Crie sua conta em Jogar online para receber avisos de amigos.'}
      </div>
      <h3 class="pf-sub">O que notificar</h3>
      <Switch label="Tudo" checked={tudoLigado} onChange={(v) => { const novo = v ? [] : CATEGORIAS_NOTIF.map((c) => c.id); setOff(salvarNotifOff(novo)); void prefsAvisosNativo(novo); const c = lerConta(); if (c) void api.prefsPush(c.token, novo).catch(() => {}); }} />
      {CATEGORIAS_NOTIF.map((c) => (
        <div key={c.id}>
          <Switch label={c.nome} checked={!off.includes(c.id)} onChange={(v) => mudarCategoria(c.id, v)} />
          <div class="pf-note">{c.desc}</div>
        </div>
      ))}
      <h3 class="pf-sub">Como aparece</h3>
      <div class="pf-note">As notificações chegam na barra de cima, em pop-up e na tela de bloqueio, com som e vibração. Se alguma dessas não aparecer, abra os ajustes do Android e deixe "Mensagens e desafios" como Urgente/Pop-up e "Mostrar na tela de bloqueio".</div>
      <div class="pf-row">
        <Button size="sm" variant="secondary" onClick={() => void abrirAjustesNotificacao()}>Ajustes do Android</Button>
        <Button size="sm" disabled={testando} onClick={() => void testar()}>{testando ? 'Testando…' : 'Testar notificação'}</Button>
      </div>
      {!(FCM_CONFIGURADO && e.ativo) && perm === 'sim' && FCM_CONFIGURADO && (
        <Button size="sm" variant="secondary" onClick={() => void religar()}>Ligar avisos instantâneos</Button>
      )}
      <Switch label="Serviço reserva com o app fechado" checked={fechado} onChange={(v) => { salvarAvisosFechado(v); setFechado(v); void sincronizarAvisos(FCM_CONFIGURADO && lerEstado().ativo ? null : lerConta(), baseUrl()); }} />
      <div class="pf-note">Usado quando o Firebase não está disponível no aparelho: consulta o servidor a cada 5 min e deixa uma notificação fixa discreta.</div>
      {aviso && <div class="pf-note" role="status">{aviso}</div>}
    </>
  );
}

function ComoFunciona() {
  return (
    <Card title="Como funciona">
      <div class="stack">
        {GUIAS_CENTRAL.map((g) => <Button key={g.id} variant="secondary" full onClick={() => abrirGuia(g.id)}>{g.nome}</Button>)}
        <Button full onClick={() => { location.replace('#/'); setTimeout(() => abrirGuia('tour'), 700); }}>Rever tutorial</Button>
      </div>
    </Card>
  );
}

function Settings({ onChange, secao }: { onChange: () => void; secao: string }) {
  const store = getSettings();
  const [s, setS] = useState(store.get());
  const [chatDesc, setChatDesc] = useState(() => chatDesconhecidos());
  const [figuras, setFiguras] = useState(false);
  useEffect(() => store.subscribe(() => setS(store.get())), []);

  async function setMeta(m: MetaMin) {
    const antes = store.get().metaMin;
    store.update({ metaMin: m });
    try {
      await getProgress().setDailyGoal({ minutes: m, exercises: 0 });
      onChange();
    } catch {
      store.update({ metaMin: antes }); // volta: aparelho sem espaço ou banco indisponível
    }
  }

  const t = s.tela;
  const chave = (label: string, k: Exclude<keyof Tela, 'ocultos' | 'barra'>, dica?: string) => (
    <>
      <Switch label={label} checked={t[k]} onChange={(v) => mudarTela({ [k]: v })} />
      {dica && <Dica>{dica}</Dica>}
    </>
  );
  const opcao = (label: string, k: 'coordenadas' | 'ultimoLance' | 'lancesPossiveis' | 'paralaxe' | 'animacoes' | 'premove' | 'damaSempre', dica?: string) => (
    <>
      <Switch label={label} checked={s[k]} onChange={(v) => store.update({ [k]: v })} />
      {dica && <Dica>{dica}</Dica>}
    </>
  );
  const card = (titulo: string, filhos: ComponentChildren) => <Card title={titulo}><div class="stack" style={{ gap: 'var(--s-2)' }}>{filhos}</div></Card>;
  const link = (href: string, icone: NomeIcone, titulo: string, sub: string) => (
    <a class="tile pf-atalho" href={href}>
      <span class="tile__ico" aria-hidden="true"><Icone de={icone} size={22} /></span>
      <span class="tile__t">{titulo}</span>
      <span class="tile__s">{sub}</span>
    </a>
  );

  if (secao === 'tabuleiro') return card('Tabuleiro e peças', <>
    {link('#/aparencia', 'knight', 'Escolher tabuleiro e peças', 'Com prévia em Aparência')}
    {opcao('Coordenadas', 'coordenadas')}
    {opcao('Destacar o último lance', 'ultimoLance')}
    {opcao('Mostrar lances possíveis', 'lancesPossiveis')}
    {opcao('Peças em 3D', 'paralaxe', 'Sombra nas peças e leve movimento ao inclinar o celular')}
    {chave('Figuras das peças na notação', 'figuras', 'Mostra ♘f3 no lugar de Cf3 nas listas de lances')}
  </>);
  if (secao === 'jogo') return card('Estilo de jogo', <>
    {opcao('Pré-lance', 'premove', 'Prepare até 5 lances na vez do adversário. Cancele com clique direito ou tocando numa casa vazia')}
    {s.premove && opcao('Promover sempre para dama', 'damaSempre', 'No pré-lance. Desligado: você escolhe a peça')}
    <Switch label="Som das peças e mensagens" checked={s.som} onChange={(v) => store.update({ som: v })} />
    {chave('Mostrar ratings durante a partida', 'rating')}
    {chave('Títulos e distintivos ao lado dos nomes', 'selos')}
    {chave('Pontos de puzzle', 'pontosPuzzle', 'Desligado: modo clássico, sem número de rating nos puzzles')}
  </>);
  if (secao === 'perfil') return card('Perfil', <>
    <span id="meta-l">Meta diária</span>
    <div class="ob__chips" role="group" aria-labelledby="meta-l">
      {METAS.map((m) => (
        <button key={m} type="button" class="chip" style={{ minHeight: '44px' }} aria-pressed={s.metaMin === m} onClick={() => setMeta(m)}>{m} min</button>
      ))}
    </div>
    {link('#/profile', 'people', 'Seu perfil', 'Nome, avatar, títulos e estatísticas')}
  </>);
  if (secao === 'barra') return card('Barra de navegação', <BarraNav />);
  if (secao === 'inicio') return card('Página inicial', <>
    <Dica>Escolha o que aparece no Início.</Dica>
    {CARTOES_INICIO.map((c) => (
      <Switch key={c.id} label={c.nome} checked={!t.ocultos.includes(c.id)} onChange={(v) => mudarTela({ ocultos: v ? t.ocultos.filter((x) => x !== c.id) : [...t.ocultos, c.id] })} />
    ))}
  </>);
  if (secao === 'social') return card('Social', <>
    {link('#/amigos', 'people', 'Amigos', 'Conversas, desafios e pedidos')}
    <Switch label="Chat com desconhecidos nas partidas" checked={chatDesc} onChange={(v) => { setChatDesc(v); salvarChatDesconhecidos(v); }} />
    <Dica>Desligado: você não vê mensagens de quem não é seu amigo nem escreve para essa pessoa. Menores de 13 anos só usam frases prontas, sempre.</Dica>
    <button type="button" class="btn btn--secondary btn--sm" onClick={() => setFiguras(!figuras)}>{figuras ? 'Fechar figurinhas' : 'Minhas figurinhas'}</button>
    {figuras && <PickerFigurinhas onFechar={() => setFiguras(false)} />}
  </>);
  if (secao === 'professor') return card(`Professor (${COACH_NAME})`, <>
    {voiceSupported() && <Switch label="Voz do professor" checked={s.voz} onChange={(v) => store.update({ voz: v })} />}
    {chave('Comentários depois da partida', 'comentario')}
  </>);
  if (secao === 'notif') return card('Notificações', <>
    <Switch label="Mostrar alertas" checked={t.avisos} onChange={(v) => {
      mudarTela({ avisos: v });
      if (!v) { const l = { ...s.lembrete, ativo: false }; store.update({ lembrete: l }); void aplicarLembrete(l); }
      void sincronizarAvisos(v && !(FCM_CONFIGURADO && lerEstado().ativo) ? lerConta() : null, baseUrl());
    }} />
    {t.avisos && <>
      {chave('Meus lances', 'avisoLances')}
      {chave('Amigos: pedidos, mensagens e desafios', 'avisoAmigos')}
      {t.avisoAmigos && <>
        {chave('Popup de mensagens', 'popupMsg')}
        {chave('Vibrar ao receber mensagem', 'vibrarMsg')}
      </>}
      <Lembrete valor={s.lembrete} onChange={(l) => store.update({ lembrete: l })} />
      <Notificacoes />
    </>}
    <SwitchMetricas />
  </>);
  if (secao === 'acesso') return card('Acessibilidade', <>
    <Escala titulo="Tamanho da letra" valor={s.fonte} faixa={FONTE} onChange={(v) => store.update({ fonte: v })} />
    <Escala titulo="Tamanho do layout" dica="Ícones, botões, cartões, espaçamentos e área de toque" valor={s.layout} faixa={LAYOUT} onChange={(v) => store.update({ layout: v })} />
    <div class="pf-escala__previa" aria-hidden="true">
      <b>Prévia</b>
      <span>Clever Hans: “Boa! Esse lance controla o centro.”</span>
      <span class="chip">Botão</span>
    </div>
    {(s.fonte !== 100 || s.layout !== 100) && (
      <button type="button" class="btn btn--ghost btn--sm" onClick={() => store.update({ fonte: 100, layout: 100 })}>Voltar ao padrão</button>
    )}
    {opcao('Animações', 'animacoes', 'Movimentos suaves nas telas e no tabuleiro')}
    <Switch label="Alto contraste" checked={s.tema === 'contraste'} onChange={(v) => { const id = v ? 'contraste' : DEFAULT_THEME; store.update({ tema: id, destaque: id }); }} />
  </>);
  return card('Interface', <>
    <Switch label="Modo escuro" checked={getTheme(s.tema).scheme === 'dark'} onChange={(v) => store.update({ tema: v ? 'escuro' : 'claro' })} />
    {link('#/aparencia', 'knight', 'Aparência', 'Fundo do app, cor da interface e estilo')}
    {chave('Mostrar sequência de dias', 'sequencia')}
    <FundoProprio />
  </>);
}

const Dica = ({ children }: { children: ComponentChildren }) => <small style={{ color: 'var(--text-muted)', marginTop: '-4px' }}>{children}</small>;

/** Imagem de fundo da própria pessoa: fica só no aparelho. */
function FundoProprio() {
  const [tem, setTem] = useState(() => !!lerFundo());
  const [msg, setMsg] = useState('');
  async function escolher(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try { await salvarFundo(f); setTem(true); setMsg('Fundo trocado.'); } catch (err) { setMsg((err as Error).message); }
  }
  return (
    <div class="stack" style={{ gap: 'var(--s-2)' }}>
      <label class="btn btn--secondary btn--sm">
        Escolher imagem de fundo
        <input type="file" class="sr-only" accept="image/png,image/jpeg,image/webp" onChange={escolher} />
      </label>
      <Dica>Até 2 MB. A imagem fica só neste aparelho e não é enviada para ninguém.</Dica>
      {tem && <button type="button" class="btn btn--ghost btn--sm" onClick={() => { tirarFundo(); setTem(false); setMsg(''); }}>Voltar ao padrão</button>}
      {msg && <div class="pf-note" role="status">{msg}</div>}
    </div>
  );
}

/** Controle de escala em %: botões − / + e controle deslizante; muda o app na hora. */
function Escala({ titulo, dica, valor, faixa, onChange }: { titulo: string; dica?: string; valor: number; faixa: { min: number; max: number; passo: number }; onChange: (v: number) => void }) {
  const id = `esc-${titulo.replace(/\W+/g, '-')}`;
  const mudar = (v: number) => onChange(Math.min(faixa.max, Math.max(faixa.min, v)));
  return (
    <div class="pf-escala">
      <div class="pf-row"><label for={id}>{titulo}</label><b>{valor}%</b></div>
      {dica && <small style={{ color: 'var(--text-muted)' }}>{dica}</small>}
      <div class="pf-escala__ctl">
        <button type="button" class="chipbtn" aria-label={`Diminuir ${titulo.toLowerCase()}`} disabled={valor <= faixa.min} onClick={() => mudar(valor - faixa.passo)}>A−</button>
        <input id={id} type="range" min={faixa.min} max={faixa.max} step={faixa.passo} value={valor} onInput={(e) => mudar(Number((e.target as HTMLInputElement).value))} />
        <button type="button" class="chipbtn" aria-label={`Aumentar ${titulo.toLowerCase()}`} disabled={valor >= faixa.max} onClick={() => mudar(valor + faixa.passo)}>A+</button>
      </div>
    </div>
  );
}

/* ---------------- atualização ---------------- */
function Updates() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [m, setM] = useState<Manifest | null>(null);
  async function procurar() {
    setBusy(true); setStatus('Procurando…');
    const r = await checkForUpdates(localStorage, { force: true });
    // versão nova que chega sem APK: baixa agora e entra na próxima abertura
    const web = r.manifest && r.manifest.versionCode > APP_VERSION_CODE ? textoVersaoWeb(await procurarVersaoWeb()) : null;
    setBusy(false);
    if (r.contentUpdated) resetPuzzles();
    if (r.error) setStatus('Não deu para verificar agora. Confira a internet e tente de novo.');
    else if (r.notify && r.manifest) { setStatus(`Versão ${r.manifest.versionName} disponível.`); setM(r.manifest); }
    else if (web) setStatus(web);
    else setStatus(r.contentUpdated ? 'Puzzles novos baixados. O app já está na versão mais nova.' : 'O app já está na versão mais nova.');
  }
  return (
    <Card title="Atualização">
      <div class="stack" style={{ gap: 'var(--s-2)' }}>
        <div class="pf-row"><span>Versão instalada</span><b>{APP_VERSION_NAME}</b></div>
        <p class="pf-muted">O app procura versões novas sozinho. A maioria chega sem reinstalar e entra na próxima vez que você abrir o app.</p>
        <Button variant="secondary" full disabled={busy} onClick={() => void procurar()}>Procurar atualização</Button>
        {status && <p class="pf-muted" role="status">{status}</p>}
        <Button variant="ghost" full onClick={() => openExternal('https://github.com/mateusccunha2024-ai/xadrez-tutor/blob/main/docs/PRIVACIDADE.md')}>Política de privacidade</Button>
      </div>
      {m && <UpdateDialog manifest={m} onClose={() => setM(null)} />}
    </Card>
  );
}

/* ---------------- backup ---------------- */
// O IndexedDB vai pelo Progress; rating de puzzles, lições e preferências ficam no localStorage e vão junto em `local`.
function Backup({ setAviso, onImported }: { setAviso: (a: Aviso) => void; onImported: () => void }) {
  const [pendente, setPendente] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function exportar() {
    try {
      const nome = await saveBackupFile();
      setAviso({ msg: `Backup salvo em Documentos/XadrezTutor (${nome}).`, tone: 'ok' });
    } catch {
      setAviso({ msg: 'Não consegui exportar o backup.', tone: 'error' });
    }
  }

  async function escolher(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const txt = await f.text();
      const j = JSON.parse(txt) as { version?: unknown; data?: unknown };
      if (!j || typeof j !== 'object' || j.version === undefined || !j.data) throw new Error('inválido');
      setPendente(txt);
    } catch {
      setAviso({ msg: 'Esse arquivo não é um backup válido.', tone: 'error' });
    }
  }

  async function confirmar() {
    const txt = pendente!;
    setPendente(null);
    try {
      await importBackup(txt);
      setAviso({ msg: 'Backup restaurado.', tone: 'ok' });
      onImported();
    } catch (e) {
      setAviso({ msg: `Não foi possível importar: ${(e as Error).message}`, tone: 'error' });
    }
  }

  return (
    <Card title="Backup">
      <p class="pf-muted" style={{ marginBottom: 'var(--s-3)' }}>O app salva sozinho, 1 vez por dia, uma cópia do seu progresso em Documentos/XadrezTutor. Essa cópia continua lá mesmo se você desinstalar o app; ao instalar de novo, toque em "Já usei o app: restaurar meu progresso".</p>
      <div class="pf-actions">
        <Button variant="secondary" onClick={exportar}>Salvar backup agora</Button>
        <Button variant="secondary" onClick={() => file.current?.click()}>Importar backup</Button>
        <input ref={file} class="pf-file" type="file" accept="application/json,.json" aria-label="Escolher arquivo de backup" tabIndex={-1} onChange={escolher} />
      </div>
      {pendente && (
        <Modal
          title="Substituir seus dados?"
          onClose={() => setPendente(null)}
          actions={<><Button variant="ghost" onClick={() => setPendente(null)}>Cancelar</Button><Button onClick={confirmar}>Substituir</Button></>}
        >
          <p>Importar apaga o progresso atual (partidas, erros, sequência) e coloca o do arquivo no lugar. Isso não pode ser desfeito.</p>
        </Modal>
      )}
    </Card>
  );
}

/** Estatísticas anônimas de uso (sem nome, apelido nem id): ajudam a saber se o app está ajudando a criar o hábito. */
function SwitchMetricas() {
  const [on, setOn] = useState(() => metricasLigadas(localStorage));
  return (
    <div class="stack" style={{ gap: '4px' }}>
      <Switch label="Enviar estatísticas anônimas de uso" checked={on} onChange={(v) => { definirMetricas(localStorage, v); setOn(v); }} />
      <small style={{ opacity: 0.8 }}>Só contagens por dia (quantos abriram, sequências), sem nome, apelido ou identificador.</small>
    </div>
  );
}
