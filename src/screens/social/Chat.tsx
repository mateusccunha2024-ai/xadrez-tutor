import { baixarImagem } from '../../platform/sistema';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Icone, Modal, Toast } from '../../ui';
import PickerFigurinhas from '../../figurinhas/Picker';
import { base64ParaBytes, bytesParaBase64, guardarFigurinha, separarAudio, type Figurinha } from '../../figurinhas/logica';
import type { ContaLocal } from '../../online/api';
import { social } from '../../social/api';
import { abrirConversa, type CanalSocial } from '../../social/chat';
import { somEnvio, somRecebido } from '../../platform/sound';
import { avisar } from '../../platform/avisos';
import { mensagemLiberada } from '../../platform/tela';
import { vibrar } from '../../platform/vibrar';
import { Ligacao, AVISO_REDE, type EstadoLigacao } from '../../social/call';
import { comprimirImagem, gravacaoSuportada, gravarAudio, type Gravacao } from '../../social/media';
import {
  APAGAR_PARA_TODOS_MS, DIGITANDO_MS, MAX_TEXTO, MOTIVOS_SOCIAL, SOCIAL_FRASES,
  type AmigoInfo, type Mensagem, type MotivoDenunciaSocial, type MsgSocialServidor, type ResumoConversa, type Temporarias,
} from '../../social/protocol';
import { lerTemaChat, salvarTemaChat, TEMAS_CHAT } from '../../social/temas';
import { estaPertoDoFim } from '../../social/chat-layout';
import { agruparBolhas, duracaoTexto, fraseTexto, gestoGravacao, horaCurta, lerLimpos, limparLocal, mesclar, nomeConversa, outroMembro, resumoMsg, textoPresenca, textoValido, visiveis } from '../../social/state';
import { Avatar, AudioPilula, IcPausa, IcCamera, IcEnviar, IcFone, IcGaleria, IcLixo, IcMais, IcMic, IcRelogio, IcVideo, IcVoltar, TelaLigacao } from './ui';
import { msgErro } from './index';
import { abrirPartidaOnline } from '../online';
import { useGuardaVoltar, useVoltar } from '../../platform/voltar';

const MOTIVO_TXT: Record<MotivoDenunciaSocial, string> = {
  assedio: 'Assédio ou ameaça', ofensivo: 'Ofensivo', conteudo_improprio: 'Conteúdo impróprio', spam: 'Spam', menor: 'Criança em risco', outro: 'Outro motivo',
};
const TEMP_TXT: Record<Temporarias, string> = { off: 'Desligado', '24h': '24 horas', '7d': '7 dias', '90d': '90 dias' };

interface Props { conta: ContaLocal; convId: string; maior13: boolean; amigos: AmigoInfo[]; onVoltar(): void }

export default function Chat({ conta, convId, maior13, amigos, onVoltar }: Props) {
  const [resumo, setResumo] = useState<ResumoConversa | null>(null);
  const [msgs, setMsgs] = useState<Mensagem[]>([]);
  const [fim, setFim] = useState(false);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'conectado' | 'reconectando' | 'caiu'>('reconectando');
  const [digitando, setDigitando] = useState('');
  const [limpoAte, setLimpoAte] = useState(() => lerLimpos()[convId] ?? 0);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [menu, setMenu] = useState(false);
  const [tema, setTema] = useState(() => lerTemaChat(convId));
  const [escolherTema, setEscolherTema] = useState(false);
  const [denunciar, setDenunciar] = useState<number | 'conversa' | null>(null);
  const [apagarId, setApagarId] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  // áudio gravado esperando: ouvir antes de mandar, apagar ou enviar
  const [previa, setPrevia] = useState<{ blob: Blob; dur: number; url: string } | null>(null);
  const [grav_, setGrav_] = useState({ ms: 0, niveis: [] as number[], gesto: 'normal' as 'normal' | 'cancelar' | 'travar', travado: false });
  const [aberto, setAberto] = useState<number | null>(null);
  const ponteiro = useRef({ x: 0, y: 0, ativo: false, t0: 0, travado: false });
  const [lig, setLig] = useState<EstadoLigacao>('idle');
  const [ligInfo, setLigInfo] = useState('');
  const canal = useRef<CanalSocial | null>(null);
  const ligRef = useRef<Ligacao | null>(null);
  const grav = useRef<Gravacao | null>(null);
  const mensagensRef = useRef<HTMLDivElement>(null);
  const pertoDoFim = useRef(true);
  const primeiraCarga = useRef(true);
  const ultimoDigitando = useRef(0);
  /** Timer que apaga o "digitando…": um só por vez (um novo aviso reinicia a contagem). */
  const timerDigitando = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const remotoRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const remotoStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const resumoRef = useRef<ResumoConversa | null>(null);
  resumoRef.current = resumo;

  const restrita = !maior13 || !!resumo?.restrita;
  const outro = resumo ? outroMembro(resumo, conta.id) : undefined;
  const dm = resumo?.tipo === 'dm';
  const fechada = !!resumo?.fechada;
  const souAdmin = !!resumo?.membros.find((m) => m.id === conta.id)?.admin;
  const podeLigar = dm && !restrita && !fechada && typeof RTCPeerConnection !== 'undefined';

  function marcarLido(l: Mensagem[]) {
    const ultimo = l.filter((m) => m.de !== conta.id).pop()?.id;
    if (ultimo) canal.current?.enviar({ t: 'lido', ate: ultimo });
  }

  useEffect(() => {
    let vivo = true;
    social.mensagens(convId).then((r) => { if (vivo) { setMsgs((a) => mesclar(r.mensagens, a)); setFim(r.fim); marcarLido(r.mensagens); } }).catch((x) => vivo && setErro(msgErro(x)));
    const l = new Ligacao({
      enviar: (m) => canal.current?.enviar(m),
      onEstado: (e) => { setLig(e); if (e === 'falhou') setLigInfo(AVISO_REDE); },
      onErro: setLigInfo,
      onRemoto: (s) => { remotoStreamRef.current = s; if (remotoRef.current) { remotoRef.current.srcObject = s; void remotoRef.current.play().catch(() => {}); } },
      onLocal: (s) => { localStreamRef.current = s; if (localRef.current) { localRef.current.srcObject = s; void localRef.current.play().catch(() => {}); } },
    });
    ligRef.current = l;
    const c = abrirConversa(convId, conta.token, {
      onEstado: setEstado,
      onMsg: (m: MsgSocialServidor) => {
        switch (m.t) {
          case 'oi':
            setResumo(m.resumo); l.setStun(m.stun);
            if (m.ligacao?.estado === 'tocando' && m.ligacao.de !== conta.id) l.receber(m.ligacao.video);
            break;
          case 'resumo': setResumo(m.resumo); break;
          case 'msg':
            setMsgs((a) => mesclar(a, [m.m]));
            if (m.m.de !== conta.id) { c.enviar({ t: 'lido', ate: m.m.id }); clearTimeout(timerDigitando.current); setDigitando(''); if (document.hidden) void avisar(m.m.apelido || 'Amigo', resumoMsg(m.m), { tipo: 'msg', conversa: convId }); else { somRecebido(); if (mensagemLiberada('vibrarMsg')) vibrar(); } }
            break;
          case 'apagada': setMsgs((a) => a.map((x) => (x.id === m.id ? { ...x, apagada: true, texto: undefined, midia: undefined } : x))); break;
          case 'expirou': setMsgs((a) => a.filter((x) => !m.ids.includes(x.id))); break;
          case 'digitando': {
            const nome = resumoRef.current?.membros.find((x) => x.id === m.de)?.apelido ?? 'Alguém';
            clearTimeout(timerDigitando.current);
            setDigitando(nome); timerDigitando.current = setTimeout(() => setDigitando(''), DIGITANDO_MS); break;
          }
          case 'lido': setResumo((r) => (r ? { ...r, lidos: { ...r.lidos, [m.de]: m.ate } } : r)); break;
          case 'chamada': l.receber(m.video); break;
          case 'erro': setErro(m.msg); break;
          case 'expulso': setErro('Você não está mais nessa conversa.'); break;
          default: void l.tratar(m).catch(() => {});
        }
      },
    });
    canal.current = c;
    return () => { vivo = false; clearTimeout(timerDigitando.current); c.fechar(); l.encerrarLocal(); grav.current?.cancelar(); };
  }, [convId]);

  useEffect(() => {
    // Reanexa os streams depois que a tela de chamada monta; getUserMedia/ontrack pode resolver antes do ref existir.
    if (remotoRef.current && remotoStreamRef.current) {
      remotoRef.current.srcObject = remotoStreamRef.current;
      void remotoRef.current.play().catch(() => {});
    }
    if (localRef.current && localStreamRef.current) {
      localRef.current.srcObject = localStreamRef.current;
      void localRef.current.play().catch(() => {});
    }
    if (lig === 'idle' || lig === 'fim' || lig === 'falhou') {
      if (remotoRef.current) remotoRef.current.srcObject = null;
      if (localRef.current) localRef.current.srcObject = null;
      remotoStreamRef.current = null;
      localStreamRef.current = null;
    }
  }, [lig]);

  useEffect(() => {
    const el = mensagensRef.current;
    if (!el) return;
    // A rolagem pertence à lista, nunca à página inteira nem à barra de composição.
    if (primeiraCarga.current || pertoDoFim.current) {
      el.scrollTop = el.scrollHeight;
      pertoDoFim.current = true;
    }
    primeiraCarga.current = false;
  }, [msgs.length]);
  useEffect(() => {
    if (!gravando) return;
    const t = setInterval(() => setGrav_((v) => ({ ...v, ms: Date.now() - ponteiro.current.t0 })), 200);
    return () => clearInterval(t);
  }, [gravando]);

  async function adicionar(p: Promise<Mensagem>) { const m = await p; setMsgs((a) => mesclar(a, [m])); somEnvio(); }
  async function maisAntigas() {
    const primeira = msgs[0]?.id;
    try { const r = await social.mensagens(convId, primeira); setMsgs((a) => mesclar(r.mensagens, a)); setFim(r.fim); } catch (x) { setErro(msgErro(x)); }
  }
  async function enviarTexto(e: Event) {
    e.preventDefault();
    if (!textoValido(texto) || restrita) return;
    const t = texto.trim();
    setTexto('');
    try { await adicionar(social.enviarTexto(convId, t)); } catch (x) { setErro(msgErro(x)); setTexto(t); }
  }
  async function enviarFrase(id: string) {
    try { await adicionar(social.enviarFrase(convId, id)); } catch (x) { setErro(msgErro(x)); }
  }
  function aoDigitar(v: string) {
    setTexto(v);
    const agora = Date.now();
    if (agora - ultimoDigitando.current > 2500) { ultimoDigitando.current = agora; canal.current?.enviar({ t: 'digitando' }); }
  }
  const [figAberta, setFigAberta] = useState(false);
  async function enviarFigurinha(f: Figurinha) {
    const bytes = base64ParaBytes(f.b64);
    if (!bytes || restrita) return;
    setFigAberta(false);
    try { await adicionar(social.enviarMidia(convId, 'figurinha', new Blob([bytes as unknown as BlobPart], { type: f.mime }))); } catch (x) { setErro(msgErro(x)); }
  }
  async function escolherImagem(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    try {
      const b = await comprimirImagem(f);
      await adicionar(social.enviarMidia(convId, 'imagem', b));
    } catch (x) { setErro(x instanceof Error && !('codigo' in x) ? x.message : msgErro(x)); }
  }
  async function comecarGravar(e: PointerEvent) {
    if (gravando || restrita) return;
    const alvo = e.currentTarget as HTMLElement;
    try { alvo.setPointerCapture?.(e.pointerId); } catch { /* sem captura */ }
    ponteiro.current = { x: e.clientX, y: e.clientY, ativo: true, t0: Date.now(), travado: false };
    setGrav_({ ms: 0, niveis: [], gesto: 'normal', travado: false });
    try {
      const g = await gravarAudio(() => void pararGravar(), (n) => setGrav_((v) => ({ ...v, niveis: [...v.niveis.slice(-39), n] })));
      grav.current = g; setGravando(true);
      // soltou antes do microfone abrir: envia (ou descarta se muito curto)
      if (!ponteiro.current.ativo && !ponteiro.current.travado) void pararGravar();
    } catch { ponteiro.current.ativo = false; setErro('Não consegui usar o microfone. Confira a permissão.'); }
  }
  function moverGravar(e: PointerEvent) {
    if (!ponteiro.current.ativo || ponteiro.current.travado) return;
    const g = gestoGravacao(e.clientX - ponteiro.current.x, e.clientY - ponteiro.current.y);
    if (g === 'travar') { ponteiro.current.travado = true; ponteiro.current.ativo = false; setGrav_((v) => ({ ...v, gesto: 'normal', travado: true })); return; }
    setGrav_((v) => (v.gesto === g ? v : { ...v, gesto: g }));
  }
  function soltarGravar(e: PointerEvent) {
    if (!ponteiro.current.ativo) return;
    ponteiro.current.ativo = false;
    const g = gestoGravacao(e.clientX - ponteiro.current.x, e.clientY - ponteiro.current.y);
    if (grav.current) void pararGravar(g === 'cancelar');
  }
  async function pararGravar(cancelar = false) {
    const g = grav.current; grav.current = null; setGravando(false);
    ponteiro.current.ativo = false; ponteiro.current.travado = false;
    if (!g) return;
    if (cancelar) { g.cancelar(); return; }
    try {
      const r = await g.parar();
      if (r) setPrevia({ blob: r.blob, dur: r.dur, url: URL.createObjectURL(r.blob) });
    } catch (x) { setErro(x instanceof Error && !('codigo' in x) ? x.message : msgErro(x)); }
  }
  function descartarPrevia() {
    setPrevia((p) => { if (p) URL.revokeObjectURL(p.url); return null; });
  }
  async function enviarPrevia() {
    const p = previa;
    if (!p) return;
    descartarPrevia();
    await enviarAudio(p.blob, p.dur);
  }
  async function enviarAudio(b: Blob, dur: number) {
    try { const m = await social.enviarMidia(convId, 'audio', b, dur); setMsgs((a) => mesclar(a, [m])); somEnvio(); } catch (x) { setErro(msgErro(x)); }
  }
  async function apagarParaTodos(id: number) {
    setApagarId(null);
    try { await social.apagar(convId, id); setMsgs((a) => a.map((x) => (x.id === id ? { ...x, apagada: true, texto: undefined, midia: undefined } : x))); } catch (x) { setErro(msgErro(x)); }
  }
  async function aceitarDesafio(codigo: string) {
    try { const d = msgs.find((m) => m.desafio?.codigo === codigo)?.desafio; const r = await social.aceitarDesafio(codigo); abrirPartidaOnline(r.jogoId, d?.ritmo ?? '10+0', r.valendo ?? d?.valendo ?? false); } catch (x) { setErro(msgErro(x)); }
  }
  async function mudarTemp(o: Temporarias) {
    try { await social.temporarias(convId, o); setResumo((r) => (r ? { ...r, temporarias: o } : r)); setAviso(`Mensagens temporárias: ${TEMP_TXT[o]}.`); } catch (x) { setErro(msgErro(x)); }
  }
  function limparChat() {
    const ate = msgs[msgs.length - 1]?.id ?? 0;
    limparLocal(convId, ate); setLimpoAte(ate); setMenu(false); setAviso('Chat limpo só para você.');
  }
  async function enviarDenuncia(alvo: number | 'conversa', motivo: MotivoDenunciaSocial) {
    setDenunciar(null);
    try { await social.denunciar({ conversa: convId, motivo, msgId: typeof alvo === 'number' ? alvo : undefined }); setAviso('Denúncia enviada. Obrigado por avisar.'); } catch (x) { setErro(msgErro(x)); }
  }
  async function sair() {
    setMenu(false);
    try { await social.sair(convId); onVoltar(); } catch (x) { setErro(msgErro(x)); }
  }

  const lista = visiveis(msgs, limpoAte);
  const info = agruparBolhas(lista);
  const titulo = resumo ? nomeConversa(resumo, conta.id) : 'Conversa';
  const lidoPeloOutro = (m: Mensagem) => !!resumo && resumo.membros.some((x) => x.id !== conta.id && (resumo.lidos[x.id] ?? 0) >= m.id);
  const emLigacao = lig !== 'idle' && lig !== 'fim' && lig !== 'falhou';
  useGuardaVoltar(emLigacao ? { titulo: 'Encerrar a ligação?', texto: 'Sair desta conversa desliga a chamada.', aoSair: () => (lig === 'tocando' ? ligRef.current?.recusar() : ligRef.current?.desligar()) } : null);
  const ultimoMeuId = [...lista].reverse().find((m) => m.de === conta.id && m.tipo !== 'sistema' && m.tipo !== 'ligacao')?.id;
  const amigoDm = outro ? amigos.find((a) => a.id === outro.id) : undefined;
  const presenca = digitando ? `${digitando} está digitando…`
    : estado === 'caiu' ? 'sem conexão' : estado !== 'conectado' ? 'conectando…'
    : resumo?.tipo === 'grupo' ? `${resumo.membros.length} membros` : textoPresenca(amigoDm?.online, !!amigoDm?.jogoId);
  const comTexto = texto.trim().length > 0;

  return (
    <div class="so so--chat" style={{ '--so-grad': tema.grad, '--so-fundo': tema.fundo } as Record<string, string>}>
      <header class="so__chead">
        <button type="button" class="so__ib" aria-label="Voltar" onClick={onVoltar}><IcVoltar /></button>
        <Avatar nome={titulo} tam={38} online={dm && estado === 'conectado' ? !!amigoDm?.online : undefined} avatar={dm ? amigoDm?.avatar : undefined} contaId={dm ? amigoDm?.id : undefined} />
        <div class="so__ctitle">
          <b>{titulo}</b>
          <span class="so__sub" role="status">{presenca}</span>
        </div>
        {podeLigar && <>
          <button type="button" class="so__ib so__ib--round" aria-label="Ligação de voz" disabled={emLigacao} onClick={() => ligRef.current?.chamar(false)}><IcFone /></button>
          <button type="button" class="so__ib so__ib--round" aria-label="Chamada de vídeo" disabled={emLigacao} onClick={() => ligRef.current?.chamar(true)}><IcVideo /></button>
        </>}
        <button type="button" class="so__ib" aria-label="Mais opções" onClick={() => setMenu(true)}><IcMais /></button>
      </header>

      {restrita && <p class="so__note">Conversa com frases prontas: não há texto livre, áudio, imagem nem ligação.</p>}
      {fechada && <p class="so__note" role="status">Essa conversa foi encerrada (amizade desfeita ou bloqueio).</p>}
      {resumo && resumo.temporarias !== 'off' && <p class="so__note so__temp"><IcRelogio size={14} /> Mensagens temporárias: somem em {TEMP_TXT[resumo.temporarias]}.</p>}

      <div class="so__msgs" ref={mensagensRef} role="log" aria-label="Mensagens" onScroll={(e) => { pertoDoFim.current = estaPertoDoFim(e.currentTarget as HTMLDivElement); }}>
        {!fim && lista.length > 0 && <Button size="sm" variant="ghost" onClick={() => void maisAntigas()}>Ver mensagens antigas</Button>}
        {lista.length === 0 && <p class="so__note so__vazio">Nenhuma mensagem ainda. Diga oi!</p>}
        {lista.map((m, i) => {
          const meu = m.de === conta.id;
          const { pos, separador } = info[i];
          const sep = separador ? <p class="so__sep">{separador}</p> : null;
          if (m.tipo === 'sistema' || m.tipo === 'ligacao') return <>{sep}<p key={m.id} class="so__sys">{resumoMsg(m)}{m.ligacao && !m.ligacao.perdida ? ` · ${duracaoTexto(m.ligacao.dur)}` : ''}</p></>;
          const solta = (m.tipo === 'imagem' || m.tipo === 'figurinha') && !m.apagada;
          const nome = !meu && resumo?.tipo === 'grupo' && (pos === 'solo' || pos === 'topo');
          return (
            <>
              {sep}
              <div key={m.id} class={`so__row2${meu ? ' so__row2--me' : ''}${pos === 'solo' || pos === 'fim' ? ' so__row2--gap' : ''}`}>
                {!meu && resumo?.tipo === 'grupo' && <span class="so__row2-av">{(pos === 'solo' || pos === 'fim') && <Avatar nome={m.apelido} tam={26} {...(() => { const a = amigos.find((x) => x.id === m.de); return a ? { avatar: a.avatar, contaId: a.id } : {}; })()} />}</span>}
                <div class="so__colb">
                  {nome && <span class="so__from">{m.apelido}</span>}
                  <div class={`so__bub so__bub--${pos}${meu ? ' so__bub--me' : ''}${solta ? ' so__bub--img' : ''}${m.apagada ? ' so__bub--del' : ''}`}
                    role="button" tabIndex={0} aria-label="Mostrar horário e opções" onClick={() => setAberto(aberto === m.id ? null : m.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAberto(aberto === m.id ? null : m.id); } }}>
                    {m.apagada ? <i class="so__sub">Mensagem apagada</i> : <Corpo m={m} convId={convId} meu={meu} onAceitar={(c) => void aceitarDesafio(c)} />}
                  </div>
                  {(aberto === m.id || (meu && m.id === ultimoMeuId && lidoPeloOutro(m))) && (
                    <span class="so__time">
                      {aberto === m.id && horaCurta(m.em)}
                      {aberto === m.id && m.exp ? <> · <IcRelogio size={11} /> temporária</> : null}
                      {meu && m.id === ultimoMeuId && lidoPeloOutro(m) ? `${aberto === m.id ? ' · ' : ''}visto` : ''}
                    </span>
                  )}
                  {aberto !== m.id && m.exp && !m.apagada ? <span class="so__time so__time--tmp" aria-label="Mensagem temporária"><IcRelogio size={11} /></span> : null}
                  {aberto === m.id && !m.apagada && (
                    <span class="so__acts">
                      {meu && Date.now() - m.em < APAGAR_PARA_TODOS_MS && <button type="button" class="so__mini" aria-label="Apagar para todos" onClick={() => setApagarId(m.id)}>Apagar</button>}
                      {!meu && <button type="button" class="so__mini" aria-label="Denunciar mensagem" onClick={() => setDenunciar(m.id)}>Denunciar</button>}
                    </span>
                  )}
                </div>
              </div>
            </>
          );
        })}
      </div>

      {!fechada && (
        restrita ? (
          <div class="so__frases" aria-label="Frases prontas">
            {SOCIAL_FRASES.map((f) => <button key={f.id} type="button" class="so__chip" onClick={() => void enviarFrase(f.id)}>{f.texto}</button>)}
          </div>
        ) : (
          <>
            {figAberta && <PickerFigurinhas onEscolher={(f) => void enviarFigurinha(f)} onFechar={() => setFigAberta(false)} />}
            <form class="so__compose" onSubmit={enviarTexto}>
              {!gravando && !previa && (
                <label class="so__cam" aria-label="Tirar foto e enviar">
                  <IcCamera size={22} />
                  <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void escolherImagem(e)} />
                </label>
              )}
              <div class={`so__pill${gravando ? ' so__pill--rec' : ''}${previa ? ' so__pill--previa' : ''}`}>
                {previa ? (
                  <>
                    <button type="button" class="so__pi" aria-label="Apagar áudio" onClick={descartarPrevia}><IcLixo size={20} /></button>
                    <AudioPilula url={previa.url} dur={previa.dur} seed={Math.round(previa.dur * 1000)} />
                  </>
                ) : gravando ? (
                  <>
                    {grav_.travado && <button type="button" class="so__pi" aria-label="Descartar gravação" onClick={() => void pararGravar(true)}><IcLixo size={20} /></button>}
                    <span class="so__rec-dot" aria-hidden="true" />
                    <span class="so__rec-t" role="timer">{duracaoTexto(grav_.ms / 1000)}</span>
                    <span class="so__live" aria-hidden="true">
                      {Array.from({ length: 24 }, (_, k) => grav_.niveis[grav_.niveis.length - 24 + k] ?? 0).map((v, k) => <i key={k} style={{ height: `${Math.round(14 + v * 86)}%` }} />)}
                    </span>
                    {!grav_.travado && <span class={`so__rec-hint${grav_.gesto === 'cancelar' ? ' so__rec-hint--x' : ''}`}>{grav_.gesto === 'cancelar' ? 'Solte para cancelar' : '‹ cancelar · solte para ouvir'}</span>}
                  </>
                ) : (
                  <>
                    <input class="so__pinput" name="mensagem" aria-label="Mensagem" placeholder="Mensagem…" value={texto} maxLength={MAX_TEXTO} autoComplete="off"
                      onInput={(e) => aoDigitar((e.target as HTMLInputElement).value)} />
                    {!comTexto && (
                      <button type="button" class="so__pi" aria-label="Figurinhas" aria-expanded={figAberta} onClick={() => setFigAberta(!figAberta)}><Icone de="party" size={22} /></button>
                    )}
                    {!comTexto && (
                      <label class="so__pi" aria-label="Enviar imagem da galeria">
                        <IcGaleria size={22} />
                        <input type="file" accept="image/*" hidden onChange={(e) => void escolherImagem(e)} />
                      </label>
                    )}
                  </>
                )}
              </div>
              {previa ? <button type="button" class="so__send" aria-label="Enviar áudio" onClick={() => void enviarPrevia()}><IcEnviar size={22} /></button>
                : comTexto ? <button type="submit" class="so__send" aria-label="Enviar"><IcEnviar size={22} /></button>
                : gravando && grav_.travado ? <button type="button" class="so__send" aria-label="Parar e ouvir" onClick={() => void pararGravar()}><IcPausa size={22} /></button>
                : gravacaoSuportada() && (
                  <button type="button" class={`so__mic${gravando ? ' so__mic--on' : ''}`} aria-label={gravando ? 'Solte para ouvir o áudio' : 'Segure para gravar áudio'}
                    onPointerDown={(e) => void comecarGravar(e)} onPointerMove={moverGravar} onPointerUp={soltarGravar} onPointerCancel={() => void pararGravar(true)}
                    onContextMenu={(e) => e.preventDefault()}>
                    <IcMic size={24} />
                  </button>
                )}
            </form>
          </>
        )
      )}

      {emLigacao && (
        <TelaLigacao nome={titulo} avatar={dm ? amigoDm?.avatar : undefined} contaId={dm ? amigoDm?.id : undefined} video={!!ligRef.current?.video} estado={lig as 'chamando' | 'tocando' | 'conectando' | 'ativa'} inicio={ligRef.current?.inicio ?? Date.now()}
          remotoRef={remotoRef} localRef={localRef}
          onAceitar={() => ligRef.current?.aceitar()} onRecusar={() => ligRef.current?.recusar()} onDesligar={() => ligRef.current?.desligar()}
          onMudo={(v) => ligRef.current?.mudo(v)} onCamera={(v) => ligRef.current?.camera(v)}
          onAlto={(v) => { const r = remotoRef.current; if (r) { r.volume = v ? 1 : 0.6; try { (r as HTMLVideoElement & { setSinkId?(id: string): Promise<void> }).setSinkId?.('')?.catch(() => {}); } catch { /* sem sinkId */ } } }} />
      )}
      {ligInfo && lig === 'falhou' && <Modal title="Ligação" onClose={() => { setLigInfo(''); setLig('idle'); }} actions={<Button onClick={() => { setLigInfo(''); setLig('idle'); }}>Ok</Button>}><p>{ligInfo}</p></Modal>}

      {menu && (
        <Modal title={titulo} onClose={() => setMenu(false)} actions={<Button variant="secondary" onClick={() => setMenu(false)}>Fechar</Button>}>
          <div class="so__form">
            <label class="so__label" for="so-temp">Mensagens temporárias</label>
            <select id="so-temp" class="so__input" value={resumo?.temporarias ?? 'off'} onChange={(e) => void mudarTemp((e.target as HTMLSelectElement).value as Temporarias)}>
              {(Object.keys(TEMP_TXT) as Temporarias[]).map((k) => <option key={k} value={k}>{TEMP_TXT[k]}</option>)}
            </select>
            <Button full variant="secondary" onClick={() => { setMenu(false); setEscolherTema(true); }}>Tema da conversa</Button>
            <Button full variant="secondary" onClick={limparChat}>Limpar chat (só para mim)</Button>
            <Button full variant="secondary" onClick={() => { setMenu(false); setDenunciar('conversa'); }}>Denunciar conversa</Button>
            {resumo?.tipo === 'grupo' && <GrupoGestao resumo={resumo} conta={conta} amigos={amigos} souAdmin={souAdmin} convId={convId} onErro={setErro} onAviso={setAviso} />}
            {resumo?.tipo === 'grupo' && <Button full variant="ghost" onClick={() => void sair()}>Sair do grupo</Button>}
          </div>
        </Modal>
      )}
      {escolherTema && (
        <Modal title="Tema da conversa" onClose={() => setEscolherTema(false)} actions={<Button onClick={() => setEscolherTema(false)}>Pronto</Button>}>
          <p class="so__note">Muda as cores só neste aparelho.</p>
          <div class="so__temas" role="radiogroup" aria-label="Temas">
            {TEMAS_CHAT.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={tema.id === t.id} class="so__tema" onClick={() => { setTema(t); salvarTemaChat(convId, t.id); }}>
                <span class="so__tema-sw" style={{ background: t.fundo === 'transparent' ? 'var(--surface-2)' : t.fundo }}><i style={{ background: t.grad }} /></span>
                <span>{t.nome}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {denunciar !== null && (
        <Modal title="Denunciar" onClose={() => setDenunciar(null)} actions={<Button variant="secondary" onClick={() => setDenunciar(null)}>Cancelar</Button>}>
          <p class="so__note">Guardamos uma cópia das últimas mensagens para a moderação analisar.</p>
          <div class="so__form">{MOTIVOS_SOCIAL.map((k) => <Button key={k} full variant="secondary" onClick={() => void enviarDenuncia(denunciar, k)}>{MOTIVO_TXT[k]}</Button>)}</div>
        </Modal>
      )}
      {apagarId !== null && (
        <Modal title="Apagar para todos?" onClose={() => setApagarId(null)}
          actions={<><Button variant="secondary" onClick={() => setApagarId(null)}>Cancelar</Button><Button onClick={() => void apagarParaTodos(apagarId)}>Apagar</Button></>}>
          <p>A mensagem some para todos na conversa.</p>
        </Modal>
      )}
      {erro && <Toast tone="error" message={erro} onClose={() => setErro('')} />}
      {aviso && !erro && <Toast message={aviso} onClose={() => setAviso('')} />}
    </div>
  );
}

function Corpo({ m, convId, meu, onAceitar }: { m: Mensagem; convId: string; meu: boolean; onAceitar(c: string): void }) {
  if (m.tipo === 'texto') return <p class="so__txt">{m.texto}</p>;
  if (m.tipo === 'frase') return <p class="so__txt">{m.texto || fraseTexto(m.frase)}</p>;
  if (m.tipo === 'imagem' && m.midia) return <Midia convId={convId} id={m.midia.id} tipo="imagem" seed={m.id} />;
  if (m.tipo === 'figurinha' && m.midia) return <Midia convId={convId} id={m.midia.id} tipo="figurinha" seed={m.id} meu={meu} />;
  if (m.tipo === 'audio' && m.midia) return <Midia convId={convId} id={m.midia.id} tipo="audio" dur={m.midia.dur} seed={m.id} />;
  if (m.tipo === 'desafio' && m.desafio) {
    return (
      <div class="so__desafio">
        <b>Desafio de partida</b>
        <span class="so__sub">Ritmo {m.desafio.ritmo}{m.desafio.valendo ? ' · valendo rating' : ' · amistosa'}</span>
        {meu ? <span class="so__sub">Aguardando seu amigo aceitar. Abra Jogar online.</span> : <Button size="sm" onClick={() => onAceitar(m.desafio!.codigo)}>Aceitar e jogar</Button>}
      </div>
    );
  }
  return <p class="so__txt">{resumoMsg(m)}</p>;
}

function Midia({ convId, id, tipo, dur, seed, meu }: { convId: string; id: string; tipo: 'imagem' | 'audio' | 'figurinha'; dur?: number; seed: number; meu?: boolean }) {
  const [url, setUrl] = useState('');
  const [falhou, setFalhou] = useState(false);
  const [salva, setSalva] = useState<string | null>(null);
  const blob = useRef<Blob | null>(null);
  const [somUrl, setSomUrl] = useState('');
  const [cheia, setCheia] = useState(false);
  useVoltar(cheia && (() => setCheia(false)));
  const som = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    let u = '', a = '', vivo = true;
    social.midia(convId, id).then(async (b) => {
      if (!vivo) return;
      blob.current = b; u = URL.createObjectURL(b); setUrl(u);
      if (tipo !== 'figurinha') return;
      const { audio } = separarAudio(new Uint8Array(await b.arrayBuffer()));
      if (audio && vivo) { a = URL.createObjectURL(new Blob([audio as unknown as BlobPart], { type: audio[0] === 0x4f ? 'audio/ogg' : 'audio/webm' })); setSomUrl(a); }
    }).catch(() => vivo && setFalhou(true));
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); if (a) URL.revokeObjectURL(a); };
  }, [convId, id, tipo]);
  useEffect(() => {
    if (!cheia) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setCheia(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [cheia]);
  if (falhou) return <i class="so__sub">Mídia indisponível (pode ter expirado).</i>;
  if (!url) return <span class="so__sub" aria-busy="true">Carregando…</span>;
  if (tipo === 'figurinha') {
    const salvar = async () => { const b = blob.current; if (b) setSalva(guardarFigurinha(bytesParaBase64(new Uint8Array(await b.arrayBuffer())))); };
    return (
      <span class="fig-msg__wrap">
        {somUrl
          ? (
            <button type="button" class="fig-msg__som" aria-label="Tocar som da figurinha"
              onClick={() => { const el = som.current ?? (som.current = new Audio(somUrl)); el.currentTime = 0; void el.play().catch(() => {}); }}>
              <img class="fig-msg" src={url} alt="Figurinha com áudio" width={120} height={120} loading="lazy" />
              <span class="fig-msg__selo" aria-hidden="true"><Icone de="mic" size={14} /></span>
            </button>
          )
          : <img class="fig-msg" src={url} alt="Figurinha" width={120} height={120} loading="lazy" />}
        {!meu && salva === null && <button type="button" class="fig-msg__salvar" onClick={() => void salvar()}>Salvar figurinha</button>}
        {!meu && <span class="so__sub" role="status">{salva === null ? '' : salva || 'Figurinha salva!'}</span>}
      </span>
    );
  }
  if (tipo === 'imagem') {
    const baixar = async () => {
      const b = blob.current;
      if (!b) return;
      setSalva('…');
      try { setSalva((await baixarImagem(b, `metchess-${id.slice(0, 10)}`)) === 'galeria' ? 'Salva na Galeria (Imagens/Metchess).' : 'Baixada.'); }
      catch (x) { setSalva((x as Error).message); }
    };
    return (
      <span class="so__imgwrap">
        <button type="button" class="so__imgbtn" aria-label="Ver foto em tela cheia" onClick={() => setCheia(true)}>
          <img class="so__img" src={url} alt="Imagem enviada" loading="lazy" />
        </button>
        {cheia && (
          <div class="so__fotocheia" role="dialog" aria-modal="true" aria-label="Foto em tela cheia" onClick={() => setCheia(false)}>
            <img src={url} alt="Imagem enviada" />
            <button type="button" class="so__telax" aria-label="Fechar" onClick={() => setCheia(false)}><Icone de="close" size={22} /></button>
            <button type="button" class="so__telab" onClick={(e) => { e.stopPropagation(); void baixar(); }}><Icone de="download" size={18} /> Baixar</button>
          </div>
        )}
        <span class="so__imgacoes">
          <button type="button" class="so__baixar" onClick={() => void baixar()} disabled={salva === '…'}><Icone de="download" size={16} class="ico-inline" />Baixar foto</button>
          <span class="so__sub" role="status">{salva && salva !== '…' ? salva : ''}</span>
        </span>
      </span>
    );
  }
  return <AudioPilula url={url} dur={dur ?? 0} seed={seed} />;
}

function GrupoGestao({ resumo, conta, amigos, souAdmin, convId, onErro, onAviso }: {
  resumo: ResumoConversa; conta: ContaLocal; amigos: AmigoInfo[]; souAdmin: boolean; convId: string; onErro(t: string): void; onAviso(t: string): void;
}) {
  const [nome, setNome] = useState(resumo.nome ?? '');
  const candidatos = amigos.filter((a) => !resumo.membros.some((m) => m.id === a.id));
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); onAviso(ok); } catch (x) { onErro(msgErro(x)); } };
  return (
    <div class="so__form">
      <h3 class="so__h2">Membros ({resumo.membros.length})</h3>
      <ul class="so__list">
        {resumo.membros.map((m) => (
          <li key={m.id} class="so__item">
            <span class="so__who"><b>{m.apelido}{m.admin ? ' (admin)' : ''}</b></span>
            {souAdmin && m.id !== conta.id && <Button size="sm" variant="secondary" onClick={() => void run(() => social.removerMembro(convId, m.id), `${m.apelido} removido.`)}>Remover</Button>}
          </li>
        ))}
      </ul>
      {souAdmin && (
        <>
          <label class="so__label" for="so-nome">Nome do grupo</label>
          <div class="so__row">
            <input id="so-nome" class="so__input so__grow" value={nome} maxLength={40} onInput={(e) => setNome((e.target as HTMLInputElement).value)} />
            <Button size="sm" disabled={!nome.trim() || nome === resumo.nome} onClick={() => void run(() => social.nomeGrupo(convId, nome.trim()), 'Nome alterado.')}>Salvar</Button>
          </div>
          {candidatos.length > 0 && <label class="so__label" for="so-add">Adicionar amigo</label>}
          {candidatos.length > 0 && (
            <select id="so-add" class="so__input" value="" onChange={(e) => { const id = (e.target as HTMLSelectElement).value; if (id) void run(() => social.addMembro(convId, id), 'Amigo adicionado.'); }}>
              <option value="">Escolher…</option>
              {candidatos.map((a) => <option key={a.id} value={a.id}>{a.apelido}</option>)}
            </select>
          )}
        </>
      )}
    </div>
  );
}

[executed on device: Mateus-Pedro (35582f1b-200c-4dc9-aaee-1ba0f976d1da)]