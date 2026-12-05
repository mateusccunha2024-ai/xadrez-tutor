import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Modal, Toast } from '../../ui';
import type { ContaLocal } from '../../online/api';
import { social } from '../../social/api';
import { abrirConversa, type CanalSocial } from '../../social/chat';
import { Ligacao, AVISO_REDE, type EstadoLigacao } from '../../social/call';
import { comprimirImagem, gravacaoSuportada, gravarAudio, type Gravacao } from '../../social/media';
import {
  APAGAR_PARA_TODOS_MS, DIGITANDO_MS, MAX_TEXTO, MOTIVOS_SOCIAL, SOCIAL_FRASES,
  type AmigoInfo, type Mensagem, type MotivoDenunciaSocial, type MsgSocialServidor, type ResumoConversa, type Temporarias,
} from '../../social/protocol';
import { duracaoTexto, fraseTexto, horaCurta, lerLimpos, limparLocal, mesclar, nomeConversa, outroMembro, resumoMsg, textoValido, visiveis } from '../../social/state';
import { msgErro } from './index';
import { abrirPartidaOnline } from '../online';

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
  const [denunciar, setDenunciar] = useState<number | 'conversa' | null>(null);
  const [apagarId, setApagarId] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  const [lig, setLig] = useState<EstadoLigacao>('idle');
  const [ligInfo, setLigInfo] = useState('');
  const canal = useRef<CanalSocial | null>(null);
  const ligRef = useRef<Ligacao | null>(null);
  const grav = useRef<Gravacao | null>(null);
  const fim_ = useRef<HTMLDivElement>(null);
  const ultimoDigitando = useRef(0);
  const remotoRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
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
      onRemoto: (s) => { if (remotoRef.current) remotoRef.current.srcObject = s; },
      onLocal: (s) => { if (localRef.current) localRef.current.srcObject = s; },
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
            if (m.m.de !== conta.id) { c.enviar({ t: 'lido', ate: m.m.id }); setDigitando(''); }
            break;
          case 'apagada': setMsgs((a) => a.map((x) => (x.id === m.id ? { ...x, apagada: true, texto: undefined, midia: undefined } : x))); break;
          case 'expirou': setMsgs((a) => a.filter((x) => !m.ids.includes(x.id))); break;
          case 'digitando': {
            const nome = resumoRef.current?.membros.find((x) => x.id === m.de)?.apelido ?? 'Alguém';
            setDigitando(nome); setTimeout(() => setDigitando(''), DIGITANDO_MS); break;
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
    return () => { vivo = false; c.fechar(); l.encerrarLocal(); grav.current?.cancelar(); };
  }, [convId]);

  useEffect(() => { fim_.current?.scrollIntoView?.({ block: 'end' }); }, [msgs.length]);

  async function adicionar(p: Promise<Mensagem>) { const m = await p; setMsgs((a) => mesclar(a, [m])); }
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
  async function escolherImagem(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    try {
      const b = await comprimirImagem(f);
      await adicionar(social.enviarMidia(convId, 'imagem', b));
    } catch (x) { setErro(x instanceof Error && !('codigo' in x) ? x.message : msgErro(x)); }
  }
  async function comecarGravar() {
    if (gravando || restrita) return;
    try { grav.current = await gravarAudio(() => void pararGravar()); setGravando(true); }
    catch { setErro('Não consegui usar o microfone. Confira a permissão.'); }
  }
  async function pararGravar(cancelar = false) {
    const g = grav.current; grav.current = null; setGravando(false);
    if (!g) return;
    if (cancelar) { g.cancelar(); return; }
    try {
      const r = await g.parar();
      if (r) await enviarAudio(r.blob, r.dur);
    } catch (x) { setErro(x instanceof Error && !('codigo' in x) ? x.message : msgErro(x)); }
  }
  async function enviarAudio(b: Blob, dur: number) {
    try { const m = await social.enviarMidia(convId, 'audio', b, dur); setMsgs((a) => mesclar(a, [m])); } catch (x) { setErro(msgErro(x)); }
  }
  async function apagarParaTodos(id: number) {
    setApagarId(null);
    try { await social.apagar(convId, id); setMsgs((a) => a.map((x) => (x.id === id ? { ...x, apagada: true, texto: undefined, midia: undefined } : x))); } catch (x) { setErro(msgErro(x)); }
  }
  async function aceitarDesafio(codigo: string) {
    try { const d = msgs.find((m) => m.desafio?.codigo === codigo)?.desafio; abrirPartidaOnline((await social.aceitarDesafio(codigo)).jogoId, d?.ritmo ?? '10+0', d?.valendo ?? false); } catch (x) { setErro(msgErro(x)); }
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
  const titulo = resumo ? nomeConversa(resumo, conta.id) : 'Conversa';
  const lidoPeloOutro = (m: Mensagem) => !!resumo && resumo.membros.some((x) => x.id !== conta.id && (resumo.lidos[x.id] ?? 0) >= m.id);
  const emLigacao = lig !== 'idle' && lig !== 'fim' && lig !== 'falhou';

  return (
    <div class="so so--chat">
      <header class="so__chead">
        <Button variant="ghost" size="sm" aria-label="Voltar" onClick={onVoltar}>←</Button>
        <div class="so__ctitle">
          <b>{titulo}</b>
          <span class="so__sub" role="status">{digitando ? `${digitando} está digitando…` : estado === 'conectado' ? (outro && amigos.find((a) => a.id === outro.id)?.online ? 'online' : '') : estado === 'caiu' ? 'sem conexão' : 'conectando…'}</span>
        </div>
        {podeLigar && <>
          <Button variant="ghost" size="sm" aria-label="Ligação de voz" disabled={emLigacao} onClick={() => ligRef.current?.chamar(false)}>Voz</Button>
          <Button variant="ghost" size="sm" aria-label="Chamada de vídeo" disabled={emLigacao} onClick={() => ligRef.current?.chamar(true)}>Vídeo</Button>
        </>}
        <Button variant="ghost" size="sm" aria-label="Mais opções" onClick={() => setMenu(true)}>⋯</Button>
      </header>

      {restrita && <p class="so__note">Conversa com frases prontas: não há texto livre, áudio, imagem nem ligação.</p>}
      {fechada && <p class="so__note" role="status">Essa conversa foi encerrada (amizade desfeita ou bloqueio).</p>}
      {resumo && resumo.temporarias !== 'off' && <p class="so__note">Mensagens temporárias: somem em {TEMP_TXT[resumo.temporarias]}.</p>}

      <div class="so__msgs" role="log" aria-label="Mensagens">
        {!fim && lista.length > 0 && <Button size="sm" variant="ghost" onClick={() => void maisAntigas()}>Ver mensagens antigas</Button>}
        {lista.length === 0 && <p class="so__note">Nenhuma mensagem ainda. Diga oi!</p>}
        {lista.map((m) => {
          const meu = m.de === conta.id;
          if (m.tipo === 'sistema' || m.tipo === 'ligacao') return <p key={m.id} class="so__sys">{resumoMsg(m)}{m.ligacao && !m.ligacao.perdida ? ` · ${duracaoTexto(m.ligacao.dur)}` : ''}</p>;
          return (
            <div key={m.id} class={`so__bub${meu ? ' so__bub--me' : ''}`}>
              {!meu && resumo?.tipo === 'grupo' && <span class="so__from">{m.apelido}</span>}
              {m.apagada ? <i class="so__sub">Mensagem apagada</i> : <Corpo m={m} convId={convId} meu={meu} onAceitar={(c) => void aceitarDesafio(c)} />}
              <span class="so__time">{horaCurta(m.em)}{meu && lidoPeloOutro(m) ? ' · visto' : ''}</span>
              {!m.apagada && (
                <span class="so__acts">
                  {meu && Date.now() - m.em < APAGAR_PARA_TODOS_MS && <button type="button" class="so__mini" aria-label="Apagar para todos" onClick={() => setApagarId(m.id)}>Apagar</button>}
                  {!meu && <button type="button" class="so__mini" aria-label="Denunciar mensagem" onClick={() => setDenunciar(m.id)}>Denunciar</button>}
                </span>
              )}
            </div>
          );
        })}
        <div ref={fim_} />
      </div>

      {!fechada && (
        restrita ? (
          <div class="so__frases" aria-label="Frases prontas">
            {SOCIAL_FRASES.map((f) => <button key={f.id} type="button" class="so__chip" onClick={() => void enviarFrase(f.id)}>{f.texto}</button>)}
          </div>
        ) : (
          <>
            <div class="so__frases" aria-label="Frases rápidas">
              {SOCIAL_FRASES.slice(0, 5).map((f) => <button key={f.id} type="button" class="so__chip" onClick={() => void enviarFrase(f.id)}>{f.texto}</button>)}
            </div>
            <form class="so__compose" onSubmit={enviarTexto}>
              <label class="so__attach" aria-label="Enviar imagem">
                <span aria-hidden="true">🖼</span>
                <input type="file" accept="image/*" hidden onChange={(e) => void escolherImagem(e)} />
              </label>
              <input class="so__input so__grow" name="mensagem" aria-label="Mensagem" placeholder="Escreva uma mensagem" value={texto} maxLength={MAX_TEXTO} autoComplete="off"
                onInput={(e) => aoDigitar((e.target as HTMLInputElement).value)} />
              {texto.trim() ? <Button type="submit" size="sm">Enviar</Button> : gravacaoSuportada() && (
                <button type="button" class={`so__mic${gravando ? ' so__mic--on' : ''}`} aria-label={gravando ? 'Solte para enviar o áudio' : 'Segure para gravar áudio'}
                  onPointerDown={() => void comecarGravar()} onPointerUp={() => void pararGravar()} onPointerLeave={() => gravando && void pararGravar(true)} onPointerCancel={() => void pararGravar(true)}>
                  {gravando ? 'Gravando…' : '🎤'}
                </button>
              )}
            </form>
          </>
        )
      )}

      {lig === 'tocando' && (
        <Modal title={`${ligRef.current?.video ? 'Chamada de vídeo' : 'Ligação'} de ${titulo}`} onClose={() => ligRef.current?.recusar()}
          actions={<><Button variant="secondary" onClick={() => ligRef.current?.recusar()}>Recusar</Button><Button onClick={() => ligRef.current?.aceitar()}>Atender</Button></>}>
          <p>Tocando…</p>
        </Modal>
      )}
      {(emLigacao && lig !== 'tocando') && (
        <div class="so__call" role="dialog" aria-label="Ligação em andamento">
          <video ref={remotoRef} class="so__vremoto" autoPlay playsInline />
          <video ref={localRef} class="so__vlocal" autoPlay playsInline muted />
          <p class="so__ctext" role="status">{lig === 'chamando' ? `Chamando ${titulo}…` : lig === 'conectando' ? 'Conectando…' : `Em ligação com ${titulo}`}</p>
          <div class="so__crow">
            <Toggle off="Mudo" on="Ativar som" onChange={(v) => ligRef.current?.mudo(v)} />
            {ligRef.current?.video && <Toggle off="Câmera on" on="Câmera off" onChange={(v) => ligRef.current?.camera(!v)} />}
            <Button onClick={() => ligRef.current?.desligar()}>Desligar</Button>
          </div>
        </div>
      )}
      {ligInfo && lig === 'falhou' && <Modal title="Ligação" onClose={() => { setLigInfo(''); setLig('idle'); }} actions={<Button onClick={() => { setLigInfo(''); setLig('idle'); }}>Ok</Button>}><p>{ligInfo}</p></Modal>}

      {menu && (
        <Modal title={titulo} onClose={() => setMenu(false)} actions={<Button variant="secondary" onClick={() => setMenu(false)}>Fechar</Button>}>
          <div class="so__form">
            <label class="so__label" for="so-temp">Mensagens temporárias</label>
            <select id="so-temp" class="so__input" value={resumo?.temporarias ?? 'off'} onChange={(e) => void mudarTemp((e.target as HTMLSelectElement).value as Temporarias)}>
              {(Object.keys(TEMP_TXT) as Temporarias[]).map((k) => <option key={k} value={k}>{TEMP_TXT[k]}</option>)}
            </select>
            <Button full variant="secondary" onClick={limparChat}>Limpar chat (só para mim)</Button>
            <Button full variant="secondary" onClick={() => { setMenu(false); setDenunciar('conversa'); }}>Denunciar conversa</Button>
            {resumo?.tipo === 'grupo' && <GrupoGestao resumo={resumo} conta={conta} amigos={amigos} souAdmin={souAdmin} convId={convId} onErro={setErro} onAviso={setAviso} />}
            {resumo?.tipo === 'grupo' && <Button full variant="ghost" onClick={() => void sair()}>Sair do grupo</Button>}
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

function Toggle({ off, on, onChange }: { off: string; on: string; onChange(v: boolean): void }) {
  const [v, setV] = useState(false);
  return <Button variant="secondary" onClick={() => { setV(!v); onChange(!v); }}>{v ? on : off}</Button>;
}

function Corpo({ m, convId, meu, onAceitar }: { m: Mensagem; convId: string; meu: boolean; onAceitar(c: string): void }) {
  if (m.tipo === 'texto') return <p class="so__txt">{m.texto}</p>;
  if (m.tipo === 'frase') return <p class="so__txt">{m.texto || fraseTexto(m.frase)}</p>;
  if (m.tipo === 'imagem' && m.midia) return <Midia convId={convId} id={m.midia.id} tipo="imagem" />;
  if (m.tipo === 'audio' && m.midia) return <Midia convId={convId} id={m.midia.id} tipo="audio" dur={m.midia.dur} />;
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

function Midia({ convId, id, tipo, dur }: { convId: string; id: string; tipo: 'imagem' | 'audio'; dur?: number }) {
  const [url, setUrl] = useState('');
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let u = '', vivo = true;
    social.midia(convId, id).then((b) => { if (vivo) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => vivo && setFalhou(true));
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [convId, id]);
  if (falhou) return <i class="so__sub">Mídia indisponível (pode ter expirado).</i>;
  if (!url) return <span class="so__sub" aria-busy="true">Carregando…</span>;
  return tipo === 'imagem'
    ? <img class="so__img" src={url} alt="Imagem enviada" loading="lazy" />
    : <audio class="so__audio" src={url} controls aria-label={`Áudio de ${duracaoTexto(dur ?? 0)}`} />;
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
