// Ligação de voz/vídeo 1:1 (WebRTC P2P). Sinalização pelo WebSocket; STUN + TURN quando configurado.
import { STUN, type IceServerConfig, type MsgSocialCliente, type MsgSocialServidor } from './protocol';

export type EstadoLigacao = 'idle' | 'chamando' | 'tocando' | 'conectando' | 'ativa' | 'falhou' | 'fim';

export interface LigacaoHandlers {
  enviar(m: MsgSocialCliente): void;
  onEstado(e: EstadoLigacao): void;
  onRemoto(s: MediaStream): void;
  onLocal(s: MediaStream): void;
  onErro?(mensagem: string): void;
}

export const AVISO_REDE = 'Não consegui conectar a ligação. Algumas redes (como Wi-Fi de escola ou dados móveis) bloqueiam chamadas diretas. Tente em outra rede.';

export class Ligacao {
  estado: EstadoLigacao = 'idle';
  video = false;
  inicio = 0;
  private pc: RTCPeerConnection | null = null;
  private local: MediaStream | null = null;
  private remoto: MediaStream | null = null;
  private fila: RTCIceCandidateInit[] = [];
  private iceServers: IceServerConfig[] = [{ urls: STUN }];
  private timerDesconexao: ReturnType<typeof setTimeout> | null = null;
  private timerFalha: ReturnType<typeof setTimeout> | null = null;

  constructor(private h: LigacaoHandlers) {}

  setStun(s?: string) { if (s && !this.iceServers.some((x) => (Array.isArray(x.urls) ? x.urls : [x.urls]).some((u) => u.startsWith('turn:') || u.startsWith('turns:')))) this.iceServers = [{ urls: s }]; }
  setIceServers(servers?: IceServerConfig[]) { if (servers?.length) this.iceServers = servers; }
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
    if (this.pc) return this.pc;
    const pc = new RTCPeerConnection({ iceServers: this.iceServers, iceTransportPolicy: 'all' });
    this.pc = pc;
    pc.onicecandidate = (e) => { if (e.candidate) this.h.enviar({ t: 'ice', candidato: e.candidate.toJSON() }); };
    pc.ontrack = (e) => {
      if (e.streams[0]) this.h.onRemoto(e.streams[0]);
      else {
        this.remoto ??= new MediaStream();
        if (!this.remoto.getTracks().some((t) => t.id === e.track.id)) this.remoto.addTrack(e.track);
        this.h.onRemoto(this.remoto);
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        this.cancelaTimer(); this.cancelaDesconexao(); this.inicio = Date.now(); this.set('ativa');
      } else if (pc.connectionState === 'disconnected') {
        this.cancelaDesconexao();
        this.timerDesconexao = setTimeout(() => {
          if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') { this.h.enviar({ t: 'desligar' }); this.limpar('falhou'); }
        }, 12_000);
      } else if (pc.connectionState === 'failed') {
        this.h.enviar({ t: 'desligar' }); this.limpar('falhou');
      }
    };
    this.timerFalha = setTimeout(() => { if (this.estado === 'conectando') { this.h.enviar({ t: 'desligar' }); this.limpar('falhou'); this.h.onErro?.(AVISO_REDE); } }, 30_000);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador não disponibiliza câmera e microfone. Abra o Metchess em uma conexão HTTPS e atualize o navegador.');
      this.local = await navigator.mediaDevices.getUserMedia({ audio: true, video: this.video });
      this.h.onLocal(this.local);
      this.local.getTracks().forEach((t) => pc.addTrack(t, this.local!));
    } catch (error) {
      this.h.enviar({ t: 'desligar' });
      this.limpar('falhou');
      const mensagem = error instanceof Error && error.message !== 'Permission denied' ? error.message : 'Não foi possível acessar o microfone ou a câmera. Verifique as permissões do Metchess nas configurações do aparelho.';
      this.h.onErro?.(mensagem);
      throw error instanceof Error ? error : new Error(mensagem);
    }
    return pc;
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
  private cancelaDesconexao() { if (this.timerDesconexao) { clearTimeout(this.timerDesconexao); this.timerDesconexao = null; } }

  mudo(v: boolean) { this.local?.getAudioTracks().forEach((t) => { t.enabled = !v; }); }
  camera(v: boolean) { this.local?.getVideoTracks().forEach((t) => { t.enabled = v; }); }

  private limpar(fim: EstadoLigacao) {
    this.cancelaTimer();
    this.cancelaDesconexao();
    this.local?.getTracks().forEach((t) => t.stop());
    this.remoto?.getTracks().forEach((t) => t.stop());
    this.local = null;
    this.remoto = null;
    this.pc?.close();
    this.pc = null;
    this.fila = [];
    this.set(fim);
  }
  /** Ao sair da tela sem mensagem ao servidor extra. */
  encerrarLocal() { if (this.estado !== 'idle' && this.estado !== 'fim') this.limpar('fim'); }
}
