import { afterEach, describe, expect, it, vi } from 'vitest';
import { Ligacao, AVISO_REDE } from './call';
import { STUN, type MsgSocialCliente } from './protocol';

type TrackKind = 'audio' | 'video';
class FakeTrack {
  readonly id: string;
  enabled = true;
  stopped = false;
  constructor(readonly kind: TrackKind, id: string) { this.id = id; }
  stop() { this.stopped = true; }
}
class FakeStream {
  private tracks: FakeTrack[];
  constructor(tracks: FakeTrack[] = []) { this.tracks = [...tracks]; }
  getTracks() { return this.tracks; }
  getAudioTracks() { return this.tracks.filter((t) => t.kind === 'audio'); }
  getVideoTracks() { return this.tracks.filter((t) => t.kind === 'video'); }
  addTrack(track: FakeTrack) { if (!this.tracks.some((t) => t.id === track.id)) this.tracks.push(track); }
}
class FakePeerConnection {
  static instances: FakePeerConnection[] = [];
  onicecandidate: ((event: { candidate: { toJSON: () => RTCIceCandidateInit } | null }) => void) | null = null;
  ontrack: ((event: { streams: FakeStream[]; track: FakeTrack }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  connectionState: RTCPeerConnectionState = 'new';
  remoteDescription: RTCSessionDescriptionInit | null = null;
  readonly addTrack = vi.fn();
  readonly addIceCandidate = vi.fn(async () => {});
  readonly close = vi.fn();
  readonly createOffer = vi.fn(async () => ({ type: 'offer' as const, sdp: 'local-offer' }));
  readonly createAnswer = vi.fn(async () => ({ type: 'answer' as const, sdp: 'local-answer' }));
  readonly setLocalDescription = vi.fn(async (_description: RTCSessionDescriptionInit) => {});
  readonly setRemoteDescription = vi.fn(async (description: RTCSessionDescriptionInit) => { this.remoteDescription = description; });
  constructor(readonly config: RTCConfiguration) { FakePeerConnection.instances.push(this); }
}
const stream = (...tracks: FakeTrack[]) => new FakeStream(tracks) as unknown as MediaStream;
const track = (kind: TrackKind, id: string) => new FakeTrack(kind, id) as unknown as MediaStreamTrack;

function preparar(getUserMedia: () => Promise<MediaStream> = async () => stream(track('audio', 'local-audio') as unknown as FakeTrack)) {
  FakePeerConnection.instances = [];
  const enviar: MsgSocialCliente[] = [];
  const estados: string[] = [];
  const erros: string[] = [];
  const remotos: MediaStream[] = [];
  const locais: MediaStream[] = [];
  vi.stubGlobal('RTCPeerConnection', FakePeerConnection as unknown as typeof RTCPeerConnection);
  vi.stubGlobal('MediaStream', FakeStream as unknown as typeof MediaStream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(getUserMedia) } });
  const ligacao = new Ligacao({
    enviar: (m) => enviar.push(m),
    onEstado: (e) => estados.push(e),
    onRemoto: (s) => remotos.push(s),
    onLocal: (s) => locais.push(s),
    onErro: (m) => erros.push(m),
  });
  return { ligacao, enviar, estados, erros, remotos, locais, get pc() { return FakePeerConnection.instances[0]; } };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('social/call WebRTC P2P', () => {
  it('usa STUN gratuito, cria oferta, envia ICE e encerra tracks locais e remotos', async () => {
    const audio = new FakeTrack('audio', 'local-audio');
    const video = new FakeTrack('video', 'local-video');
    const remoteAudio = new FakeTrack('audio', 'remote-audio');
    const local = stream(audio as unknown as FakeTrack, video as unknown as FakeTrack);
    const remote = stream(remoteAudio as unknown as FakeTrack);
    const ctx = preparar(async () => local);

    ctx.ligacao.chamar(true);
    await ctx.ligacao.tratar({ t: 'aceitou', de: 'u2' });
    expect(ctx.pc.config.iceServers).toEqual([{ urls: STUN }]);
    expect(ctx.pc.config.iceTransportPolicy).toBe('all');
    expect(ctx.pc.addTrack).toHaveBeenCalledTimes(2);
    expect(ctx.enviar).toContainEqual({ t: 'oferta', sdp: 'local-offer' });

    ctx.pc.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 }) } });
    expect(ctx.enviar).toContainEqual({ t: 'ice', candidato: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 } });

    ctx.pc.ontrack?.({ streams: [remote as unknown as FakeStream], track: remoteAudio });
    expect(ctx.remotos).toEqual([remote]);
    ctx.ligacao.desligar();
    expect(audio.stopped).toBe(true);
    expect(video.stopped).toBe(true);
    expect(remoteAudio.stopped).toBe(true);
    expect(ctx.pc.close).toHaveBeenCalledOnce();
  });

  it('enfileira candidatos ICE até receber a descrição remota', async () => {
    const ctx = preparar();
    const candidato: RTCIceCandidateInit = { candidate: 'candidate:queued', sdpMid: '0', sdpMLineIndex: 0 };
    await ctx.ligacao.tratar({ t: 'ice', candidato });
    await ctx.ligacao.tratar({ t: 'oferta', sdp: 'remote-offer' });
    expect(ctx.pc.remoteDescription).toEqual({ type: 'offer', sdp: 'remote-offer' });
    expect(ctx.pc.addIceCandidate).toHaveBeenCalledWith(candidato);
    expect(ctx.enviar).toContainEqual({ t: 'resposta', sdp: 'local-answer' });
  });

  it('monta stream remoto quando ontrack chega sem streams[0] e limpa a track', async () => {
    const remoteAudio = new FakeTrack('audio', 'remote-without-stream');
    const ctx = preparar();
    await ctx.ligacao.tratar({ t: 'oferta', sdp: 'remote-offer' });
    ctx.pc.ontrack?.({ streams: [], track: remoteAudio });
    expect(ctx.remotos).toHaveLength(1);
    expect(ctx.remotos[0].getTracks().map((t) => t.id)).toEqual(['remote-without-stream']);
    ctx.ligacao.desligar();
    expect(remoteAudio.stopped).toBe(true);
  });

  it('informa falha de permissão e fecha a conexão', async () => {
    const ctx = preparar(async () => { throw new Error('NotAllowedError: Permission denied'); });
    await ctx.ligacao.tratar({ t: 'oferta', sdp: 'remote-offer' });
    expect(ctx.ligacao.estado).toBe('falhou');
    expect(ctx.enviar).toContainEqual({ t: 'desligar' });
    expect(ctx.erros).toHaveLength(1);
    expect(ctx.erros[0]).toMatch(/NotAllowedError/);
    expect(ctx.pc.close).toHaveBeenCalledOnce();
  });

  it('encerra e sinaliza quando o estado ICE falha', async () => {
    const ctx = preparar();
    await ctx.ligacao.tratar({ t: 'oferta', sdp: 'remote-offer' });
    ctx.pc.connectionState = 'failed';
    ctx.pc.onconnectionstatechange?.();
    expect(ctx.ligacao.estado).toBe('falhou');
    expect(ctx.enviar).toContainEqual({ t: 'desligar' });
    expect(ctx.pc.close).toHaveBeenCalledOnce();
  });

  it('expira tentativa sem conexão e apresenta aviso de rede', async () => {
    vi.useFakeTimers();
    const ctx = preparar();
    ctx.ligacao.chamar(false);
    await ctx.ligacao.tratar({ t: 'aceitou', de: 'u2' });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(ctx.ligacao.estado).toBe('falhou');
    expect(ctx.enviar).toContainEqual({ t: 'desligar' });
    expect(ctx.erros).toContain(AVISO_REDE);
  });
});