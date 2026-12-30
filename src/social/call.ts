// Ligação de voz/vídeo 1:1 (WebRTC P2P). A sinalização passa pelo WebSocket; TURN é usado quando configurado.
import { STUN, type IceServerConfig, type MsgSocialCliente, type MsgSocialServidor } from './protocol';

export type EstadoLigacao = 'idle' | 'chamando' | 'tocando' | 'conectando' | 'ativa' | 'falhou' | 'fim';

export interface LigacaoHandlers {
  enviar(m: MsgSocialCliente): void;
  onEstado(e: EstadoLigacao): void;
  onRemoto(s: MediaStream): void;
  onLocal(s: MediaStream): void;
}

export const AVISO_REDE = 'Não consegui conectar a ligação. Algumas redes (como Wi-Fi de escola ou dados móveis) bloqueiam chamadas diretas. Tente em outra rede.';

export class Ligacao {
  estado: EstadoLigacao = 'idle';
  video = false;
  inicio = 0;
  private pc: RTCPeerConnection | null = null;
  private local: MediaStream | null = null;
  private fila: RTCIceCandidateInit[] = [];
  private iceServers: IceServerConfig[] = [{ urls: STUN }];
  private preparando: Promise<RTCPeerConnection> | null = null;
  private timerFalha: ReturnType<typeof setTimeout> | null = null;

  constructor(private h: LigacaoHandlers) {}

  setIceServers(servers?: IceServerConfig[], stun?: string) {
    const validos = Array.isArray(servers) ? servers.filter((x) => x && x.urls && (typeof x.urls === 'string' || Array.isArray(x.urls))) : [];
    this.iceServers = validos.length ? validos : [{ urls: stun || STUN }];
  }
  private set(e: EstadoLigacao) { this.estado = e; this.h.onEstado(e); }

  /** Eu liguei. */
  chamar(video: boolean) { this.video = video; this.h.enviar({ t: 'chamar', video }); this.set('chamando'); }
  /** Recebi uma chamada (tocando). */
  receber(video: boolean) { this.video = video; this.set('tocando'); }
  /** Atendo: o outro lado cria a oferta. */
  aceitar() { this.h.enviar({ t: 'aceitar' }); this.set('conectando'); void this.preparar().catch(() => {}); }
  recusar() { this.h.enviar({ t: 'recusar' }); this.limpar('fim'); }
  desligar() { this.h.enviar({ t: 'desligar' }); this.limpar('fim'); }

  private async preparar(): Promise<RTCPeerConnection> {
    // O receptor pode receber a oferta enquanto getUserMedia ainda abre a câmera/microfone.
    // Compartilhe a mesma Promise para só negociar SDP depois de adicionar todas as faixas.
    if (this.preparando) return this.preparando;
    if (this.pc) return this.pc;
    const pc = new RTCPeerConnection({ iceServers: this.iceServers as RTCIceServer[] });
    this.pc = pc;
    const preparo = (async () => {
      pc.onicecandidate = (e) => { if (e.candidate) this.h.enviar({ t: 'ice', candidato: e.candidate.toJSON() }); };
      pc.ontrack = (e) => {
        if (e.streams[0]) this.h.onRemoto(e.streams[0]);
        else this.h.onRemoto(new MediaStream([e.track]));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') { this.cancelaTimer(); this.inicio = Date.now(); this.set('ativa'); }
        else if (pc.connectionState === 'failed') { this.h.enviar({ t: 'desligar' }); this.limpar('falhou'); }
      };
      try {
        const local = await navigator.mediaDevices.getUserMedia({ audio: true, video: this.video });
        // Se o usuário encerrou a ligação enquanto o navegador pedia permissão, não reabra mídia.
        if (this.pc !== pc) { local.getTracks().forEach((t) => t.stop()); throw new Error('Ligação encerrada durante a abertura da mídia.'); }
        this.local = local;
        this.h.onLocal(local);
        local.getTracks().forEach((t) => pc.addTrack(t, local));
        // O prazo começa após a permissão do sistema, não enquanto o usuário responde ao diálogo.
        this.timerFalha = setTimeout(() => {
          if (this.estado === 'conectando' && this.pc === pc) { this.h.enviar({ t: 'desligar' }); this.limpar('falhou'); }
        }, 30_000);
        return pc;
      } catch (erro) {
        if (this.pc === pc) { this.h.enviar({ t: 'desligar' }); this.limpar('falhou'); }
        throw erro;
      }
    })();
    this.preparando = preparo;
    try { return await preparo; }
    finally { if (this.preparando === preparo) this.preparando = null; }
  }
  /** Mensagens do servidor relacionadas à ligação. */
  async tratar(m: MsgSocialServidor): Promise<void> {
    switch (m.t) {
      case 'aceitou': { // eu liguei e o outro atendeu: crio a oferta
        this.set('conectando');
        const pc = await this.preparar().catch(() => null);
        if (!pc) return;
        const of = await pc.createOffer();
        await pc.setLocalDescription(of);
        this.h.enviar({ t: 'oferta', sdp: of.sdp ?? '' });
        return;
      }
      case 'oferta': {
        const pc = await this.preparar().catch(() => null);
        if (!pc) return;
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await this.drenar(pc);
        const r = await pc.createAnswer();
        await pc.setLocalDescription(r);
        this.h.enviar({ t: 'resposta', sdp: r.sdp ?? '' });
        return;
      }
      case 'resposta':
        if (this.pc) { await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); await this.drenar(this.pc); }
        return;
      case 'ice': {
        const c = m.candidato as RTCIceCandidateInit;
        if (this.pc?.remoteDescription) await this.pc.addIceCandidate(c).catch(() => {});
        else this.fila.push(c);
        return;
      }
      case 'recusou': case 'desligou': this.limpar('fim'); return;
      default: return;
    }
  }

  private async drenar(pc: RTCPeerConnection) {
    for (const c of this.fila.splice(0)) await pc.addIceCandidate(c).catch(() => {});
  }
  private cancelaTimer() { if (this.timerFalha) { clearTimeout(this.timerFalha); this.timerFalha = null; } }

  mudo(v: boolean) { this.local?.getAudioTracks().forEach((t) => { t.enabled = !v; }); }
  camera(v: boolean) { this.local?.getVideoTracks().forEach((t) => { t.enabled = v; }); }

  private limpar(fim: EstadoLigacao) {
    this.cancelaTimer();
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = null;
    this.pc?.close();
    this.pc = null;
    this.preparando = null;
    this.fila = [];
    this.set(fim);
  }
  /** Ao sair da tela sem mensagem ao servidor extra. */
  encerrarLocal() { if (this.estado !== 'idle' && this.estado !== 'fim') this.limpar('fim'); }
}
