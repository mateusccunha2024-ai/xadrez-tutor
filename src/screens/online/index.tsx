import { TorneioCard } from '../torneio/TorneioCard';
import { SeloTitulo, sincronizarTitulo } from '../profile/Titulos';
import { lerTela } from '../../platform/tela';
import { lerEquipado } from '../../progress/titulos';
import '../profile/titulos.css';
import { ativarPush } from '../../platform/push';
import { pushServidor } from '../../app/PushPrompt';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, EmptyState, Icone, Modal, ResultadoPalco, Toast, VsPalco, type TipoResultado } from '../../ui';
import { efeitosPermitidos } from '../../ui/motion';
import { ESPERA_RESULTADO_MATE } from '../../ui/cinema';
import { BotaoRatings } from '../rankings/Ratings';
import { textoPrevisao } from '../../online/ratings';
import { api, abrirJogo, ApiError, lerConta, MSG_SUBSTITUIDO, onlineConfigurado, salvarConta, type Canal, type ContaLocal, type EstadoConexao } from '../../online/api';
import { setPartidaOnline } from '../../online/fairplay';
import { diasDoRitmo, FRASES, poolDoRitmo, MAX_VALENDO_PAR_DIA, parseRitmo, RITMO_GRUPOS, RITMO_PADRAO, RITMOS, rotuloRitmo, type DiariaRef, type Estado, type MotivoDenuncia, type MsgServidor, type Ritmo, type RitmoGrupo } from '../../online/protocol';
import {
  apelidoValido, bloquear, destinos, ehMate, formatarRelogio, jogarOtimista, lerBloqueados, lerHistorico, minhaCor, motivoTexto, otimistaVazio, pgnParaUci,
  qualidadeRtt, receberServidor, relogioAgora, resultadoPara, salvarRegistro, anotarRatingOnline, ultimoLance, type Cor, type Otimista, type Registro, contagemInatividade } from '../../online/state';
import { setReviewInput } from '../review/state';
import { useLocation } from '../../app/router';
import { codigoValido, intentDoApp, resumoConvite, textoConvite } from '../../online/linkDesafio';
import { shareText } from '../../platform/share';
import { Capacitor } from '@capacitor/core';
import './online.css';
import EditarPerfil, { sincronizarAvatarOnline } from '../profile/EditarPerfil';
import { Avatar } from '../social/ui';
import { lerAvatarLocal } from '../../social/avatar';
import '../profile/profile.css';
import { BarraReacoes, BolhasReacao } from './Reacoes';
import { novaBolha, podeReagir, reacaoPorId, type BolhaReacao } from './reacoes';
import ChatPartida from './ChatPartida';
import { OFERTA_BOT_MS } from '../../bots/espera';
import BotEspera from './BotEspera';
import { addChat, lerChat, textoErroJogo, type MsgChat } from '../../online/chatJogo';
import { chatDesconhecidos, modoChat } from '../../online/prefsChat';
import { IDADE_EVENT, lerIdade, salvarIdade } from '../../social/state';

/** Depois que o servidor soube a idade: a foto de perfil pode subir agora. */
const avisarIdade = () => { try { window.dispatchEvent(new Event(IDADE_EVENT)); } catch { /* sem window */ } };
import { social } from '../../social/api';
import { dataUrl, validarFigurinha, type Figurinha } from '../../figurinhas/logica';
import { lancesSan, materialDoFen, textoDelta, nivelTempo, paresDeLances, SIMBOLO, type Material } from '../../online/partidaView';
import { useGuardaVoltar, useVoltar } from '../../platform/voltar';
import { ControlesPartida, DeslizeLances, useRevisao } from '../../ui/ControlesPartida';

/** Partida em andamento sobrevive à troca de aba; o motor fica desligado até ela acabar (fair play). */
let jogoAtual: { id: string; valendo: boolean; ritmo: Ritmo } | null = null;

/** Abre a partida online de qualquer tela (desafio aceito, pop-up): guarda o jogo e vai para #/online. */
export function abrirPartidaOnline(id: string, ritmo: string, valendo = false): void {
  jogoAtual = { id, valendo, ritmo: ritmo as Ritmo };
  setPartidaOnline(true);
  window.dispatchEvent(new CustomEvent('xt-online-jogo'));
  if (!location.hash.startsWith('#/online')) location.hash = '#/online';
}

const msgErro = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo deu errado. Tente de novo.');

export default function Online() {
  if (!onlineConfigurado()) {
    return (
      <div class="on">
        <h1 class="on__h1">Jogar online</h1>
        <EmptyState
          title="O online ainda não foi ativado"
          text="Para jogar contra outras pessoas, o servidor do Metchess precisa estar publicado. Enquanto isso, jogue contra o Computador ou contra um amigo no mesmo aparelho."
          action={<Button href="#/play">Voltar para Jogar</Button>}
        />
      </div>
    );
  }
  return <OnlineAtivo />;
}

function OnlineAtivo() {
  const [conta, setConta] = useState<ContaLocal | null>(() => lerConta());
  const [jogo, setJogo] = useState(jogoAtual);
  const entrar = (j: NonNullable<typeof jogoAtual>) => { jogoAtual = j; setPartidaOnline(true); setJogo(j); };
  const sair = () => { jogoAtual = null; setPartidaOnline(false); setJogo(null); };
  useEffect(() => {
    const f = () => setJogo(jogoAtual);
    window.addEventListener('xt-online-jogo', f);
    return () => window.removeEventListener('xt-online-jogo', f);
  }, []);
  if (!conta) return <CriarConta onOk={(c) => { salvarConta(c); setConta(c); const av = lerAvatarLocal(); if (av) void sincronizarAvatarOnline(av); void ativarPush(pushServidor); }} />;
  if (jogo) return <Partida key={jogo.id} conta={conta} jogo={jogo} onSair={sair} onNovo={(id) => entrar({ ...jogo, id })} onRating={(r) => { const c = { ...conta, rating: r }; salvarConta(c); setConta(c); anotarRatingOnline(r); }} />;
  return <Lobby conta={conta} onJogo={entrar} onConta={(c) => { salvarConta(c); setConta(c); }} />;
}

function CriarConta({ onOk }: { onOk(c: ContaLocal): void }) {
  const [apelido, setApelido] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  async function criar(e: Event) {
    e.preventDefault();
    const a = apelido.trim();
    if (!apelidoValido(a)) { setErro('Use de 3 a 16 letras, números, _ ou -.'); return; }
    setBusy(true); setErro('');
    try { onOk(await api.criarConta(a)); } catch (x) { setErro(msgErro(x)); } finally { setBusy(false); }
  }
  return (
    <div class="on">
      <h1 class="on__h1">Jogar online</h1>
      <Card>
        <form class="on__form" onSubmit={criar}>
          <label class="on__label" for="on-apelido">Escolha um apelido</label>
          <input id="on-apelido" class="on__input" name="apelido" value={apelido} maxLength={16} autoComplete="off"
            onInput={(e) => setApelido((e.target as HTMLInputElement).value)} />
          <p class="on__note">Só o apelido é guardado, sem e-mail nem dados pessoais. Apelidos ofensivos são recusados.</p>
          {erro && <p class="on__error" role="alert">{erro}</p>}
          <Button type="submit" disabled={busy}>Criar conta</Button>
        </form>
      </Card>
      <Avisos />
    </div>
  );
}

const ICONE_GRUPO: Record<RitmoGrupo, string> = { bullet: 'bolt', blitz: 'clock', rapida: 'clock', classica: 'trophy', diaria: 'calendar' };

function Avisos() {
  return (
    <p class="on__note">Fair play: durante a partida online o Clever Hans, o motor e as dicas ficam desligados. Chat na partida: com desconhecidos só frases prontas; entre amigos (13+) dá para escrever. Veja a política de privacidade.</p>
  );
}

function Lobby({ conta, onJogo, onConta }: { conta: ContaLocal; onJogo(j: NonNullable<typeof jogoAtual>): void; onConta(c: ContaLocal): void }) {
  const [editar, setEditar] = useState(false);
  const [avatar, setAvatar] = useState(lerAvatarLocal);
  const { query } = useLocation();
  const [ritmo, setRitmo] = useState<Ritmo>(() => (RITMOS.includes(query.ritmo as Ritmo) ? (query.ritmo as Ritmo) : RITMO_PADRAO));
  const [valendo, setValendo] = useState(true);
  const [fila, setFila] = useState(false);
  useEffect(() => { if (lerEquipado()) sincronizarTitulo(); }, []); // o adversário vê o título equipado
  const linkCodigo = codigoValido(query.desafio);
  const [codigo, setCodigo] = useState(linkCodigo ?? '');
  const [meuCodigo, setMeuCodigo] = useState('');
  // convite aberto por link: quem desafiou, ritmo e se vale rating
  const [convite, setConvite] = useState<{ apelido: string; ritmo: Ritmo; valendo: boolean; aceito: boolean } | null>(null);
  const [conviteErro, setConviteErro] = useState('');
  const [avisoLink, setAvisoLink] = useState('');
  useEffect(() => {
    if (!linkCodigo) return;
    api.statusDesafio(conta.token, linkCodigo)
      .then((d) => { if (d.convite) setConvite(d.convite); else setConviteErro('Esse desafio é seu. Mande o link para um amigo.'); })
      .catch((x) => setConviteErro(x instanceof ApiError && x.status === 404 ? 'Esse desafio não existe mais. O convite vale por 1 hora: peça um link novo.' : msgErro(x)));
  }, [linkCodigo]);
  const [erro, setErro] = useState('');
  const [ratingBase, setRating] = useState(conta.rating);
  const [ratings, setRatings] = useState<Partial<Record<string, number>>>({});
  const rating = ratings[poolDoRitmo(ritmo)] ?? ratingBase; // o rating do ritmo escolhido
  const [diarias, setDiarias] = useState<DiariaRef[]>([]);
  const [agoraMs, setAgoraMs] = useState(Date.now());
  const [hist] = useState<Registro[]>(() => lerHistorico());
  const vivo = useRef(true);
  const esperando = useRef(false);
  // bot de espera: oferecido se ninguém for pareado em ~15 s; o jogador continua na fila enquanto joga
  const [ofertaBot, setOfertaBot] = useState(false);
  const [botAtivo, setBotAtivo] = useState(false);
  const botRef = useRef(false);
  botRef.current = botAtivo;
  const [humano, setHumano] = useState<string | null>(null);
  const voltaFila = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(voltaFila.current), []);
  const ignorados = useRef(new Set<string>()); // partida com humano que passou do prazo (vai ser abortada)

  useEffect(() => {
    vivo.current = true;
    api.me(conta.token).then((m) => {
      if (!vivo.current) return;
      setRating(m.rating);
      setRatings(m.ratings ?? {});
      setDiarias(m.diarias ?? []);
      const d = m.diarias?.find((x) => x.jogoId === m.jogoId);
      if (m.jogoId) onJogo({ id: m.jogoId, valendo: d?.valendo ?? false, ritmo: d?.ritmo ?? ritmo });
    }).catch(() => { /* sem rede: usa o rating guardado */ });
    const rel = setInterval(() => setAgoraMs(Date.now()), 60_000);
    return () => { clearInterval(rel); vivo.current = false; if (esperando.current) void api.sairFila(conta.token).catch(() => {}); };
  }, []);

  // enquanto espera (fila ou desafio), pergunta ao servidor se a partida começou
  useEffect(() => {
    if (!fila && !meuCodigo) return;
    esperando.current = true;
    const t = setInterval(() => {
      const achou = (id?: string) => {
        if (!vivo.current || !id || ignorados.current.has(id)) return;
        if (botRef.current && !meuCodigo) { setHumano(id); return; } // jogando com o bot: avisa e deixa o jogador escolher
        esperando.current = false; onJogo({ id, valendo: fila && valendo, ritmo });
      };
      if (meuCodigo) api.statusDesafio(conta.token, meuCodigo).then((d) => achou(d.pronto ? d.jogoId : undefined)).catch(() => {});
      else api.me(conta.token, true).then((m) => achou(m.jogoId)).catch(() => {});
    }, 1500);
    return () => clearInterval(t);
  }, [fila, meuCodigo]);

  // ninguém em ~15 s: oferece o bot (só ritmos ao vivo)
  useEffect(() => {
    if (!fila || diasDoRitmo(ritmo) > 0) { setOfertaBot(false); return; }
    const t = setTimeout(() => { if (vivo.current) setOfertaBot(true); }, OFERTA_BOT_MS);
    return () => clearTimeout(t);
  }, [fila]);

  // humano achado durante a partida com o bot: a partida com ele espera 1 min; sem troca, volta para a fila
  useEffect(() => {
    if (!humano) return;
    const id = humano;
    const t = setTimeout(() => {
      if (!vivo.current) return;
      ignorados.current.add(id);
      setHumano(null);
      // o servidor aborta a partida não aberta em 60 s; depois disso, volta para a fila
      voltaFila.current = setTimeout(() => { if (vivo.current) void api.entrarFila(conta.token, ritmo, valendo).catch(() => {}); }, 6_000);
    }, 56_000);
    return () => clearTimeout(t);
  }, [humano]);
  const trocarParaHumano = () => {
    if (!humano) return;
    esperando.current = false; setBotAtivo(false); onJogo({ id: humano, valendo, ritmo });
  };

  async function entrarFila() {
    setErro('');
    try {
      const r = await api.entrarFila(conta.token, ritmo, valendo);
      if ('jogoId' in r) onJogo({ id: r.jogoId, valendo, ritmo });
      else setFila(true);
    } catch (x) { setErro(msgErro(x)); }
  }
  async function cancelar() {
    setOfertaBot(false); setBotAtivo(false); setHumano(null); clearTimeout(voltaFila.current);
    setFila(false); setMeuCodigo(''); esperando.current = false;
    try { await api.sairFila(conta.token); } catch { /* já saiu */ }
  }
  async function desafiar() {
    setErro('');
    try { setMeuCodigo((await api.criarDesafio(conta.token, ritmo, valendo)).codigo); } catch (x) { setErro(msgErro(x)); }
  }
  async function aceitar(e?: Event) {
    e?.preventDefault();
    setErro('');
    const c = codigo.trim().toUpperCase();
    if (!c) return;
    const r0 = c === linkCodigo && convite ? convite.ritmo : ritmo; // o ritmo é o de quem criou o desafio
    try { const r = await api.aceitarDesafio(conta.token, c); onJogo({ id: r.jogoId, valendo: r.valendo ?? false, ritmo: r0 }); } catch (x) { setErro(msgErro(x)); }
  }
  async function mandarLink() {
    if (!meuCodigo) return;
    const r = await shareText(textoConvite(conta.apelido, ritmo, valendo, meuCodigo));
    setAvisoLink(r === 'copied' ? 'Link copiado. Cole na conversa com o seu amigo.' : r === 'shared' ? 'Link enviado. A partida começa quando ele tocar.' : '');
  }

  const ocupado = fila || meuCodigo !== '';
  if (botAtivo && fila) {
    return (
      <BotEspera conta={{ ...conta, rating }} ritmo={ritmo} humano={!!humano} onTrocar={trocarParaHumano}
        onSair={() => { if (humano) trocarParaHumano(); else setBotAtivo(false); }} />
    );
  }
  return (
    <div class="on">
      <h1 class="on__h1">Jogar online</h1>
      <Card>
        <div class="on__perfil">
          <button type="button" class="pf-avbtn" aria-label="Editar perfil online: apelido e foto" onClick={() => setEditar(true)}>
            <Avatar nome={conta.apelido} tam={52} avatar={avatar} />
            <span class="pf-avbtn__lapis" aria-hidden="true"><Icone de="edit" size={14} /></span>
          </button>
          <p class="on__who"><strong>{conta.apelido}</strong> <BotaoRatings texto={`Rating ${rating}`} /></p>
          <p class="on__who">{lerEquipado() ? <SeloTitulo id={lerEquipado()} /> : <span class="on__note">Sem título</span>} <a href="#/profile" class="on__note">Títulos</a></p>
        </div>
      </Card>
      {editar && (
        <EditarPerfil titulo="Perfil online" rotuloNome="Apelido" nome={conta.apelido} maxNome={16}
          dicaNome="3 a 16 letras, números, _ . ou -. Dá para trocar uma vez a cada 7 dias. O id, o rating e os amigos continuam."
          salvarNome={async (n) => {
            try { const r = await api.trocarApelido(conta.token, n); onConta({ ...conta, apelido: r.apelido }); return ''; }
            catch (x) { return msgErro(x); }
          }}
          onClose={() => { setEditar(false); setAvatar(lerAvatarLocal()); }} />
      )}
      <TorneioCard token={conta.token} compacto />
      <section class="on__sec" aria-label="Partida rápida">
        <h2 class="on__h2">Ritmo</h2>
        <div class="on__grupos" role="radiogroup" aria-label="Ritmo">
          {RITMO_GRUPOS.map((g) => (
            <div key={g.grupo} class="on__grupo">
              <span class="on__gnome"><Icone de={ICONE_GRUPO[g.grupo]} size={16} /> {g.nome}</span>
              <div class="on__rits">
                {g.ritmos.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={ritmo === r} class="chipbtn" aria-pressed={ritmo === r} disabled={ocupado} onClick={() => setRitmo(r)}>{rotuloRitmo(r)}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {diasDoRitmo(ritmo) > 0 && <p class="on__note">Partida diária: {rotuloRitmo(ritmo)} por lance. Pode fechar o app; avisamos quando for a sua vez.</p>}
        <label class="on__check"><input type="checkbox" checked={valendo} disabled={ocupado} onChange={(e) => setValendo((e.target as HTMLInputElement).checked)} /> Valendo rating</label>
        {fila ? (
          <>
            <p role="status" class="on__wait">Procurando adversário…</p>
            {ofertaBot && (
              <div class="on__oferta" role="status">
                <p><Icone de="bot" size={18} /> Ninguém online agora. Jogar com um bot do seu nível enquanto espera?</p>
                <p class="on__note">Você continua na fila. Se aparecer uma pessoa, avisamos e você pode trocar. A partida com o bot vale XP e missões, não rating.</p>
                <Button full onClick={() => { setOfertaBot(false); setBotAtivo(true); }}>Jogar com o bot</Button>
              </div>
            )}
            <Button variant="secondary" full onClick={() => void cancelar()}>Cancelar busca</Button>
          </>
        ) : (
          <Button size="lg" full disabled={ocupado} onClick={() => void entrarFila()}>Procurar adversário</Button>
        )}
      </section>
      {diarias.length > 0 && (
        <section class="on__sec" aria-label="Minhas partidas diárias">
          <h2 class="on__h2">Minhas partidas diárias</h2>
          <ul class="on__hist">
            {diarias.map((d) => {
              const minha = d.vez === d.cor;
              return (
                <li key={d.jogoId} class={`on__game${minha ? ' on__game--win' : ''}`}>
                  <span><strong>{d.adversario}</strong> · {rotuloRitmo(d.ritmo)} por lance</span>
                  <span class="on__note">{minha ? 'Sua vez' : `Vez de ${d.adversario}`} · prazo {formatarRelogio(d.prazo - agoraMs)}</span>
                  <Button size="sm" variant={minha ? 'primary' : 'secondary'} onClick={() => onJogo({ id: d.jogoId, valendo: d.valendo ?? false, ritmo: d.ritmo })}>Abrir</Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {linkCodigo && (convite || conviteErro) && (
        <section class="on__sec on__convite" aria-label="Convite de desafio">
          {convite ? (
            <>
              <h2 class="on__h2">{convite.apelido} te desafiou!</h2>
              <p>{resumoConvite(convite.ritmo, convite.valendo)}.</p>
              {convite.aceito
                ? <p class="on__note">Esse desafio já foi aceito. Peça um link novo.</p>
                : <Button full disabled={ocupado} onClick={() => void aceitar()}>Aceitar e jogar</Button>}
            </>
          ) : <p class="on__note" role="status">{conviteErro}</p>}
          {!Capacitor.isNativePlatform() && /Android/i.test(navigator.userAgent) && !convite?.aceito && (
            <p class="on__note"><a href={intentDoApp(linkCodigo)}>Tem o app Metchess? Abrir no app</a></p>
          )}
        </section>
      )}
      <section class="on__sec" aria-label="Desafiar amigo">
        <h2 class="on__h2">Desafiar um amigo</h2>
        {meuCodigo ? (
          <>
            <p class="on__code" aria-label="Seu código de desafio">Código: <strong>{meuCodigo}</strong></p>
            <Button full onClick={() => void mandarLink()}>Mandar link para o amigo</Button>
            {avisoLink && <p class="on__note" role="status">{avisoLink}</p>}
            <p class="on__note">O amigo toca no link (ou digita o código) e a partida começa. O convite vale por 1 hora.</p>
            <Button variant="secondary" full onClick={() => void cancelar()}>Cancelar desafio</Button>
          </>
        ) : (
          <Button variant="secondary" full disabled={ocupado} onClick={() => void desafiar()}>Criar desafio (ritmo {ritmo}, {valendo ? 'valendo rating' : 'amistosa'})</Button>
        )}
        <form class="on__form" onSubmit={aceitar}>
          <label class="on__label" for="on-codigo">Tem um código?</label>
          <input id="on-codigo" class="on__input" name="codigo" value={codigo} maxLength={12} autoComplete="off" disabled={ocupado}
            onInput={(e) => setCodigo((e.target as HTMLInputElement).value)} />
          <Button type="submit" variant="secondary" disabled={ocupado}>Entrar no desafio</Button>
        </form>
        <p class="on__note">Quem cria o desafio escolhe se vale rating (até {MAX_VALENDO_PAR_DIA} por dia com a mesma pessoa). Isso aparece antes do primeiro lance.</p>
      </section>
      {erro && <p class="on__error" role="alert">{erro}</p>}
      <section class="on__sec" aria-label="Histórico">
        <h2 class="on__h2">Histórico</h2>
        {hist.length === 0 ? <p class="on__note">Nenhuma partida online ainda.</p> : (
          <ul class="on__hist">
            {hist.slice(0, 10).map((r) => (
              <li key={r.id} class={`on__game on__game--${r.resultado === 1 ? 'win' : r.resultado === 0 ? 'loss' : 'draw'}`}>
                <span>{r.resultado === 1 ? 'Vitória' : r.resultado === 0 ? 'Derrota' : 'Empate'} contra {r.adversario}</span>
                <span class="on__note">{r.ritmo} · {r.valendo ? 'valendo' : 'amistosa'} · {motivoTexto(r.motivo)}</span>
                <Button size="sm" variant="ghost" onClick={() => { abrirAnalise(r); }}>Analisar</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Avisos />
      <Button variant="ghost" full href="#/play">Voltar para Jogar</Button>
    </div>
  );
}

function abrirAnalise(r: Registro) {
  setReviewInput({ id: `online-${r.id}`, moves: pgnParaUci(r.pgn), student: r.cor === 'b' ? 'w' : 'b', opponent: r.adversario, result: r.resultado });
  location.hash = '#/review';
}

function Partida({ conta, jogo, onSair, onNovo, onRating }: { conta: ContaLocal; jogo: NonNullable<typeof jogoAtual>; onSair(): void; onNovo(id: string): void; onRating(r: number): void }) {
  const [est, setEst] = useState<Estado | null>(null);
  const [recebido, setRecebido] = useState(0);
  const [agora, setAgora] = useState(Date.now());
  const [conexao, setConexao] = useState<EstadoConexao>('reconectando');
  const [idade, setIdade] = useState<boolean | null>(() => lerIdade());
  // reações rápidas: bolhas por cima do tabuleiro (some sozinha em 1,9 s)
  const [bolhas, setBolhas] = useState<BolhaReacao[]>([]);
  const bolhaN = useRef(0);
  const ultimaReacao = useRef(-Infinity);
  const [esperaReacao, setEsperaReacao] = useState(false);
  const mostrarBolha = (id: string, meu: boolean) => {
    const n = ++bolhaN.current;
    setBolhas((l) => novaBolha(l, id, meu, n));
    setTimeout(() => setBolhas((l) => l.filter((b) => b.n !== n)), 1900);
  };
  const idadeRef = useRef(idade);
  const [perguntaFechada, setPerguntaFechada] = useState(false);
  const chatConferido = useRef(false);
  const [aviso, setAviso] = useState('');
  const [chat, setChat] = useState<MsgChat[]>(() => lerChat(jogo.id));
  const [seguranca, setSeguranca] = useState(false);
  const chatRef = useRef(chat);
  const novaMsg = (m: MsgChat) => { chatRef.current = addChat(chatRef.current, m, jogo.id); setChat(chatRef.current); };
  const [bloqueados, setBloqueados] = useState<string[]>(() => lerBloqueados());
  const [confirma, setConfirma] = useState<'desistir' | 'denunciar' | null>(null);
  useVoltar(confirma !== null && (() => setConfirma(null)));
  useGuardaVoltar(est && !est.fim && diasDoRitmo(jogo.ritmo) === 0 ? { titulo: 'Sair da partida?', texto: 'Numa partida online, sair pode contar como abandono.' } : null);
  const [registro, setRegistro] = useState<Registro | null>(null);
  const canal = useRef<Canal | null>(null);
  const salvo = useRef(false);
  const estRef = useRef<Estado | null>(null);
  const otRef = useRef<Otimista>(otimistaVazio());
  const [rtt, setRtt] = useState<number | null>(null);
  const rttRef = useRef(0);
  const diaria = diasDoRitmo(jogo.ritmo) > 0;
  const bloqRef = useRef(bloqueados);
  bloqRef.current = bloqueados;
  const ucis = useMemo(() => (est ? pgnParaUci(est.pgn) : []), [est?.pgn]);
  const rev = useRevisao(ucis);
  const [invertido, setInvertido] = useState(false);

  useEffect(() => {
    canal.current = abrirJogo(jogo.id, conta.token, {
      onEstado: setConexao,
      onRtt: (ms) => { rttRef.current = ms; setRtt(ms); },
      onMsg: (m: MsgServidor) => {
        if (m.t === 'estado' || m.t === 'lance' || m.t === 'erro') {
          const r = receberServidor(otRef.current, m);
          otRef.current = r.o;
          if (r.sync) canal.current?.enviar({ t: 'sync', ply: r.o.confirmado?.ply ?? -1 });
          if (m.t !== 'erro' && r.o.exibido) { estRef.current = r.o.exibido; setEst(r.o.exibido); setRecebido(Date.now()); setAviso(''); }
          else if (m.t === 'erro') { estRef.current = r.o.exibido; if (r.o.exibido) setEst(r.o.exibido); setAviso(textoErroJogo(m.msg)); }
        }
        else if (m.t === 'revanche') onNovo(m.jogoId);
        else if (m.t === 'reacao') {
          const e = estRef.current;
          const modo = modoChat(e ?? {}, chatDesconhecidos());
          if (!modo.ver || idadeRef.current === false || !reacaoPorId(m.id)) return; // mesmas regras do chat
          const meu = e ? minhaCor(e, conta.apelido, conta.id) : null;
          const quem = m.de === conta.apelido || m.de === conta.id || m.de === meu ? null : (e ? (meu === 'b' ? e.pretas : e.brancas) : m.de);
          if (quem === null || bloqRef.current.includes(quem)) return;
          mostrarBolha(m.id, false);
        }
        else if (m.t === 'msg' || m.t === 'texto' || m.t === 'figurinha') {
          const e = estRef.current;
          const modo = modoChat(e ?? {}, chatDesconhecidos());
          if (!modo.ver || idadeRef.current === false) return; // chat desligado (desconhecidos ou menor de 13)
          const meu = e ? minhaCor(e, conta.apelido, conta.id) : null;
          const quem = m.de === conta.apelido || m.de === conta.id || m.de === meu ? null : (e ? (meu === 'b' ? e.pretas : e.brancas) : m.de);
          if (quem === null || bloqRef.current.includes(quem)) return;
          if (m.t === 'figurinha') {
            const mime = modo.figurinhas ? validarFigurinha(m.img) : null;
            if (!mime) return;
            novaMsg({ quem, meu: false, texto: 'Figurinha', ts: Date.now(), img: dataUrl({ mime, b64: m.img }) });
            return;
          }
          const texto = m.t === 'texto' ? m.texto : FRASES.find((x) => x.id === m.id)?.texto;
          if (!texto) return;
          novaMsg({ quem, meu: false, texto, ts: Date.now() });
        }
      },
    });
    return () => canal.current?.fechar();
  }, [jogo.id]);

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // fim da partida: libera o motor, guarda no histórico, atualiza o rating
  useEffect(() => {
    if (!est?.fim || salvo.current) return;
    salvo.current = true;
    setPartidaOnline(false);
    const cor = minhaCor(est, conta.apelido, conta.id);
    if (!cor) return;
    const r: Registro = {
      id: jogo.id, em: Date.now(), ritmo: jogo.ritmo, adversario: cor === 'b' ? est.pretas : est.brancas, cor,
      resultado: resultadoPara(est.fim.resultado, cor), motivo: est.fim.motivo, valendo: !!est.fim.rating, pgn: est.pgn,
    };
    salvarRegistro(r);
    setRegistro(r);
    const novo = est.fim.rating?.[cor];
    if (novo) onRating(novo.rating);
    else api.me(conta.token).then((m) => onRating(m.rating)).catch(() => {});
  }, [est?.fim]);

  // celebrações: "VS" ao entrar numa partida em andamento; faixa de resultado só se a partida acabou com você aqui
  const fase = useRef<'antes' | 'jogando' | 'pronto'>('antes');
  const [cena, setCena] = useState<null | 'vs' | { tipo: TipoResultado; motivo: string; rating?: { de: number; para: number } }>(null);
  const esperaMate = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(esperaMate.current), []);
  useEffect(() => {
    if (!est) return;
    if (fase.current === 'antes') {
      if (est.fim) { fase.current = 'pronto'; return; }
      fase.current = 'jogando';
      // diária já começada: abrir de novo não é "partida encontrada"
      if (!diaria || lancesSan(est.pgn).length === 0) setCena('vs');
      return;
    }
    if (fase.current !== 'jogando' || !est.fim) return;
    fase.current = 'pronto';
    const c = minhaCor(est, conta.apelido, conta.id);
    if (!c || est.fim.motivo === 'abortada') { setCena(null); return; }
    const tipo: TipoResultado = est.fim.resultado === '1/2-1/2' ? 'empate' : resultadoPara(est.fim.resultado, c) === 1 ? 'vitoria' : 'derrota';
    const r = est.fim.rating?.[c];
    const m = motivoTexto(est.fim.motivo);
    const fim = { tipo, motivo: m.charAt(0).toUpperCase() + m.slice(1), rating: r ? { de: r.rating - r.delta, para: r.rating } : undefined };
    // no mate, a câmera do tabuleiro conta o lance final antes do resultado em tela cheia
    if (ehMate(est.fim.motivo) && efeitosPermitidos()) {
      // timer fora da limpeza do efeito: `est` muda (relógio) antes de 2,1 s e a fase já virou 'pronto'
      esperaMate.current = setTimeout(() => setCena(fim), ESPERA_RESULTADO_MATE);
      return;
    }
    setCena(fim);
  }, [est]);

  // já confirmou 13+ neste aparelho: garante que o servidor sabe e pede para reconferir o chat (uma vez por partida)
  useEffect(() => {
    if (conexao !== 'conectado' || !est || est.textoLivre || idade !== true || chatConferido.current) return;
    chatConferido.current = true;
    void social.idade(true).catch(() => undefined).then(() => {
      if (canal.current) canal.current.enviar({ t: 'chat' }); else chatConferido.current = false;
    });
  }, [conexao, idade, !!est, !!est?.textoLivre]);

  if (!est) {
    return (
      <div class="on">
        <h1 class="on__h1">Partida online</h1>
        <p role="status" class="on__wait">{conexao === 'substituido' ? MSG_SUBSTITUIDO : conexao === 'caiu' ? 'Sem conexão com a partida.' : 'Conectando à partida…'}</p>
        {(conexao === 'caiu' || conexao === 'substituido') && <Button variant="secondary" full onClick={onSair}>Voltar</Button>}
      </div>
    );
  }

  const cor: Cor = minhaCor(est, conta.apelido, conta.id) ?? 'b';
  const outra: Cor = cor === 'b' ? 'p' : 'b';
  const rel = relogioAgora(est, recebido, agora, (rtt ?? 0) / 2);
  const minhaVez = !est.fim && est.vez === cor;
  const op = cor === 'b' ? est.pretas : est.brancas;
  const baseMs = (parseRitmo(jogo.ritmo)?.baseMin ?? 0) * 60_000;
  const mat = materialDoFen(est.fen);
  const san = lancesSan(est.pgn);
  const modo = modoChat(est, chatDesconhecidos());
  const valendoAgora = est.valendo ?? jogo.valendo;
  const meuRating = est.fim?.rating?.[cor];
  const contagem = minhaVez && !diaria ? contagemInatividade(est, recebido, agora, rel[cor]) : null;
  const cartao = (c: Cor, nome: string, voce: boolean) => (
    <Cartao nome={nome} voce={voce} cor={c} rating={est.ratings?.[c]} ms={c === 'b' ? rel.b : rel.p} naVez={!est.fim && est.vez === c}
      nivel={diaria ? 'ok' : nivelTempo(c === 'b' ? rel.b : rel.p, baseMs)} mat={mat} diaria={diaria}
      avatar={voce ? lerAvatarLocal() : est.avatares?.[c] ?? null} contaId={est.ids?.[c]} titulo={est.titulos?.[c] ?? (voce ? lerEquipado() ?? undefined : undefined)} />
  );
  const enviar = (m: Parameters<Canal['enviar']>[0]) => canal.current?.enviar(m);
  const orientacao = (cor === 'b') !== invertido ? 'white' as const : 'black' as const;
  const quemMexe = est.fim || rev.vista ? undefined : cor === 'b' ? 'white' as const : 'black' as const;
  async function responderIdade(v: boolean) {
    setIdade(v); idadeRef.current = v; chatConferido.current = true;
    // só grava no aparelho depois que o servidor confirmou: idade só local faria a compra de moedas ser recusada
    try { await social.idade(v); salvarIdade(v); avisarIdade(); } catch { /* sem confirmação: a pergunta volta na próxima partida */ }
    if (v) enviar({ t: 'chat' });
  }
  const mover = (from: string, to: string, promo?: string, pre?: boolean) => {
    if (!minhaVez) return;
    const uci = from + to + (promo ?? '');
    // lance otimista: aparece na hora; se o servidor recusar, o `erro` desfaz
    const o = jogarOtimista(otRef.current, uci, relogioAgora(est, recebido, Date.now(), (rtt ?? 0) / 2));
    if (o !== otRef.current && o.exibido) { otRef.current = o; estRef.current = o.exibido; setEst(o.exibido); setRecebido(Date.now()); }
    enviar(pre ? { t: 'lance', uci, pre } : { t: 'lance', uci });
  };

  return (
    <div class="on on--jogo">
      {cena === 'vs' && (
        <VsPalco voce={{ nome: conta.apelido, rating: lerTela().rating ? est.ratings?.[cor] : undefined }} adversario={{ nome: op, rating: lerTela().rating ? est.ratings?.[outra] : undefined }}
          ritmo={`${rotuloRitmo(jogo.ritmo)}${diaria ? ' por lance' : ''} · ${valendoAgora ? 'valendo rating' : 'amistosa'}`}
          previsao={valendoAgora && est.previsao && lerTela().rating ? textoPrevisao(est.previsao[cor]) : undefined} onFechar={() => setCena(null)} />
      )}
      {cena && cena !== 'vs' && <ResultadoPalco tipo={cena.tipo} motivo={cena.motivo} rating={cena.rating} onFechar={() => setCena(null)} />}
      <div class="on__tab">
        {invertido ? cartao(cor, conta.apelido, true) : cartao(outra, op, false)}
        <DeslizeLances rev={rev} fen={rev.vista?.fen ?? est.fen} orientacao={orientacao} movable={quemMexe}>
          <Board
            fen={rev.vista?.fen ?? est.fen}
            orientation={orientacao}
            lastMove={rev.vista ? rev.vista.lastMove : ultimoLance(est.pgn)}
            check={rev.vista?.check}
            movable={quemMexe}
            premove={!rev.vista}
            dests={minhaVez && !rev.vista ? destinos(est.fen) : undefined}
            onMove={mover}
            label="Tabuleiro da partida online"
            sobre={bolhas.length ? <BolhasReacao bolhas={bolhas} /> : undefined}
          />
        </DeslizeLances>
        {invertido ? cartao(outra, op, false) : cartao(cor, conta.apelido, true)}
      </div>
      <div class="on__lado">
      <div class="on__status">
        <p class={`on__turn${minhaVez ? ' on__turn--sua' : ''}`} role="status">{est.fim ? 'Partida encerrada' : minhaVez ? 'Sua vez' : `Vez de ${op}`}</p>
        <div class="on__sinal" aria-label={rtt === null ? 'Sem medição de latência' : `Latência ${Math.round(rtt)} ms`} title={rtt === null ? '' : `${Math.round(rtt)} ms`}>
          <span class={`on__bars on__bars--${qualidadeRtt(rtt)}`}><Icone de="signal" size={16} /></span>
          {rtt !== null && <span class="on__note">{Math.round(rtt)} ms</span>}
        </div>
      </div>
      {modo.ver && idade !== false && (
        <BarraReacoes espera={esperaReacao} onReagir={(id) => {
          const agora = Date.now();
          if (!podeReagir(ultimaReacao.current, agora)) return;
          ultimaReacao.current = agora;
          enviar({ t: 'reacao', id });
          mostrarBolha(id, true);
          setEsperaReacao(true);
          setTimeout(() => setEsperaReacao(false), 1500);
        }} />
      )}
      {contagem !== null && <p role="alert" class="on__ocioso">Faça seu lance! A partida encerra por inatividade em <strong>{contagem}s</strong>.</p>}
      {conexao !== 'conectado' && <p role="status" class="on__wait">{conexao === 'substituido' ? MSG_SUBSTITUIDO : conexao === 'caiu' ? 'Conexão perdida.' : 'Reconectando…'}</p>}
      {aviso && <Toast message={aviso} tone="warn" onClose={() => setAviso('')} />}
      {est.limiteRating && !est.fim && <p class="on__note" role="status">Amistosa: vocês já jogaram {MAX_VALENDO_PAR_DIA} partidas valendo rating hoje. Amanhã volta a valer.</p>}
      <ControlesPartida rev={rev} ucis={ucis} onInverter={() => setInvertido((v) => !v)} compartilhavel={!!est.fim} />
      {est.fim && registro && <div class="cp-revisao"><Button size="lg" full onClick={() => abrirAnalise(registro)}><Icone de="brain" size={20} /> Revisão da partida</Button></div>}
      <ListaLances san={san} />

      {est.fim ? (
        <Card>
          <h2 class="on__h2">Fim da partida</h2>
          <p>{est.fim.resultado === '1/2-1/2' ? 'Empate' : registro ? (registro.resultado === 1 ? 'Você venceu' : 'Você perdeu') : est.fim.resultado} por {motivoTexto(est.fim.motivo)}.</p>
          {est.fim.motivo === 'inatividade' && <p class="on__note" role="status">Encerrada por inatividade.</p>}
          {meuRating && <p role="status">{textoDelta(meuRating.delta, op)} Rating agora: <strong>{meuRating.rating}</strong>.</p>}
          {meuRating && meuRating.delta < 0 && <p class="on__note">Analise a partida para descobrir o lance que decidiu e peça a revanche.</p>}
          {est.fim.semRating === 'curta' && <p class="on__note">Partida curta demais para valer rating: acabou antes do 10º lance de cada um.</p>}
          <div class="on__acoes">
            <Button variant="secondary" onClick={() => enviar({ t: 'revanche' })}><Icone de="repeat" size={18} /> {est.revanche?.includes(cor) ? 'Revanche pedida' : est.revanche?.length ? 'Aceitar revanche' : 'Revanche'}</Button>
            <Button variant="ghost" onClick={onSair}><Icone de="back" size={18} /> Início</Button>
          </div>
        </Card>
      ) : (
        <div class="on__acoes" role="group" aria-label="Ações da partida">
          <Button size="sm" variant={est.empate && est.empate !== cor ? 'primary' : 'secondary'} onClick={() => enviar({ t: 'empate' })}>
            <Icone de="handshake" size={18} /> {est.empate && est.empate !== cor ? 'Aceitar empate' : est.empate === cor ? 'Empate oferecido' : 'Empate'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirma('desistir')}><Icone de="close" size={18} /> Desistir</Button>
          {diaria && <Button size="sm" variant="ghost" onClick={onSair}><Icone de="back" size={18} /> Sair</Button>}
          <Button size="sm" variant="secondary" aria-expanded={seguranca} aria-label="Segurança" onClick={() => setSeguranca(!seguranca)}><Icone de="shield" size={18} /></Button>
        </div>
      )}
      {confirma === 'desistir' && (
        <Card>
          <p>Desistir da partida?</p>
          <div class="on__row">
            <Button onClick={() => { enviar({ t: 'desistir' }); setConfirma(null); }}>Sim, desistir</Button>
            <Button variant="ghost" onClick={() => setConfirma(null)}>Continuar jogando</Button>
          </div>
        </Card>
      )}

      {idade === null && !perguntaFechada && !est.fim && (
        <Modal title="Chat da partida" onClose={() => setPerguntaFechada(true)}
          actions={<>
            <Button variant="ghost" onClick={() => { setPerguntaFechada(true); void responderIdade(false); }}>Não, sou menor</Button>
            <Button onClick={() => { setPerguntaFechada(true); void responderIdade(true); }}>Sim, tenho 13+</Button>
          </>}>
          <p>Você tem 13 anos ou mais? Se sim, o chat fica liberado. Se não, a partida segue normal, só que sem chat.</p>
        </Modal>
      )}
      <ChatPartida
        msgs={chat}
        modo={modo}
        idade={idade}
        onIdade={(v) => void responderIdade(v)}
        onTexto={(texto) => { enviar({ t: 'texto', texto }); novaMsg({ quem: conta.apelido, meu: true, texto, ts: Date.now() }); }}
        onFigurinha={(f: Figurinha) => { enviar({ t: 'figurinha', img: f.b64 }); novaMsg({ quem: conta.apelido, meu: true, texto: 'Figurinha', ts: Date.now(), img: dataUrl(f) }); }}
      />
      {(seguranca || !!est.fim) && <section class="on__sec on__seg" aria-label="Segurança">
        <div class="on__row">
          <Button size="sm" variant="ghost" onClick={() => setConfirma('denunciar')}>Denunciar</Button>
          <Button size="sm" variant="ghost" disabled={bloqueados.includes(op)} onClick={() => { setBloqueados(bloquear(op)); api.bloquear(conta.token, jogo.id).catch(() => {}); setAviso(`${op} bloqueado: você não vê mais as mensagens dele.`); }}>
            {bloqueados.includes(op) ? 'Bloqueado' : 'Bloquear'}
          </Button>
        </div>
        {confirma === 'denunciar' && (
          <Card>
            <p>Denunciar {op}? Escolha o motivo:</p>
            <div class="on__row">
              {[['trapaca', 'Suspeita de trapaça'], ['ofensivo', 'Comportamento ofensivo'], ['apelido', 'Apelido impróprio']].map(([id, t]) => (
                <Button key={id} size="sm" variant="secondary" onClick={() => {
                  api.denunciar(conta.token, jogo.id, id as MotivoDenuncia).catch(() => {});
                  setConfirma(null); setAviso('Denúncia enviada. Obrigado!');
                }}>{t}</Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setConfirma(null)}>Cancelar</Button>
            </div>
          </Card>
        )}
      </section>}
      <p class="on__note">Fair play: motor, dicas e Clever Hans desligados até o fim da partida.</p>
      </div>
    </div>
  );
}

function Cartao({ nome, voce, cor, rating, ms, naVez, nivel, mat, diaria, avatar, contaId, titulo }: {
  nome: string; voce: boolean; cor: Cor; rating?: number; ms: number; naVez: boolean; nivel: 'ok' | 'baixo' | 'critico'; mat: Material; diaria: boolean;
  avatar: string | null; contaId?: string; titulo?: string;
}) {
  const lado = cor === 'b' ? 'p' : 'b'; // as peças capturadas por este jogador são da cor oposta
  const cap = mat.capturadas[cor];
  const saldo = cor === 'b' ? mat.saldo : -mat.saldo;
  return (
    <div class={`on__cartao${naVez ? ' on__cartao--vez' : ''}`}>
      <Avatar nome={nome} tam={40} avatar={avatar} contaId={contaId} />
      <div class="on__quem">
        <span class="on__nome">{nome}{voce && <small> (você)</small>}</span>
        {titulo && lerTela().selos && <SeloTitulo id={titulo} />}
        <span class="on__sub">{rating && lerTela().rating ? `Rating ${rating}` : cor === 'b' ? 'Brancas' : 'Pretas'}</span>
        <span class="on__cap" aria-label={cap.length ? `Capturou ${cap.length} peças${saldo > 0 ? `, ${saldo} pontos à frente` : ''}` : 'Nenhuma peça capturada'}>
          {cap.map((t, i) => <span key={i} aria-hidden="true">{SIMBOLO[lado][t]}</span>)}
          {saldo > 0 && <b>+{saldo}</b>}
        </span>
      </div>
      <div class={`on__clock on__clock--${nivel}${naVez ? ' on__clock--on' : ''}`} role="timer" aria-label={`Relógio das ${cor === 'b' ? 'brancas' : 'pretas'} (${nome})`}>
        {formatarRelogio(ms)}
        {!diaria && nivel !== 'ok' && naVez && <span class="on__sr"> pouco tempo</span>}
      </div>
    </div>
  );
}

/** Faixa de lances rolável (acompanha o último lance). */
function ListaLances({ san }: { san: string[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = ref.current; if (el) el.scrollLeft = el.scrollWidth; }, [san.length]);
  if (san.length === 0) return <p class="on__note on__lances-vazio">Nenhum lance ainda.</p>;
  return (
    <ol class="on__lances" ref={ref} aria-label="Lances da partida" tabIndex={0}>
      {paresDeLances(san).map((p) => (
        <li key={p.n}><span class="on__ln">{p.n}.</span> <span>{p.b}</span>{p.p && <> <span>{p.p}</span></>}</li>
      ))}
    </ol>
  );
}
