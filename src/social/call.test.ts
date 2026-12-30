import { afterEach, describe, expect, it, vi } from 'vitest';
import { Ligacao } from './call';

const originalNavigator = globalThis.navigator;
const originalPeer = globalThis.RTCPeerConnection;
afterEach(() => {
  vi.stubGlobal('navigator', originalNavigator);
  vi.stubGlobal('RTCPeerConnection', originalPeer);
});

describe('negociação de chamada WebRTC', () => {
  it('aguarda câmera e microfone antes de responder à oferta recebida', async () => {
    let liberarMidia!: (stream: MediaStream) => void;
    const captura = new Promise<MediaStream>((resolve) => { liberarMidia = resolve; });
    const audio = { kind: 'audio', enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack;
    const video = { kind: 'video', enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack;
    const stream = { getTracks: () => [audio, video], getAudioTracks: () => [audio], getVideoTracks: () => [video] } as unknown as MediaStream;
    let peer: FakePeer | undefined;

    class FakePeer {
      connectionState = 'new';
      remoteDescription: RTCSessionDescription | null = null;
      localDescription: RTCSessionDescription | null = null;
      added: MediaStreamTrack[] = [];
      answerTrackCount = -1;
      onicecandidate: ((event: RTCPeerConnectionIceEvent) => void) | null = null;
      ontrack: ((event: RTCTrackEvent) => void) | null = null;
      onconnectionstatechange: (() => void) | null = null;
      constructor(public config: RTCConfiguration) { peer = this; }
      addTrack(track: MediaStreamTrack) { this.added.push(track); return {} as RTCRtpSender; }
      async setRemoteDescription(value: RTCSessionDescriptionInit) { this.remoteDescription = value as RTCSessionDescription; }
      async createAnswer() { this.answerTrackCount = this.added.length; return { type: 'answer', sdp: 'answer-sdp' } as RTCSessionDescriptionInit; }
      async setLocalDescription(value: RTCSessionDescriptionInit) { this.localDescription = value as RTCSessionDescription; }
      async addIceCandidate() { return undefined; }
      close() { this.connectionState = 'closed'; }
    }

    vi.stubGlobal('RTCPeerConnection', FakePeer as unknown as typeof RTCPeerConnection);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => captura } });
    const enviados: unknown[] = [];
    const ligacao = new Ligacao({ enviar: (m) => enviados.push(m), onEstado: () => {}, onRemoto: () => {}, onLocal: () => {} });
    ligacao.setIceServers([{ urls: 'turn:turn.cloudflare.com:443?transport=tcp', username: 'user', credential: 'pass' }]);
    ligacao.receber(true);
    ligacao.aceitar();
    const resposta = ligacao.tratar({ t: 'oferta', sdp: 'offer-sdp' });
    await Promise.resolve();
    expect(peer?.remoteDescription).toBeNull();

    liberarMidia(stream);
    await resposta;
    expect(peer?.config.iceServers).toEqual([{ urls: 'turn:turn.cloudflare.com:443?transport=tcp', username: 'user', credential: 'pass' }]);
    expect(peer?.added).toEqual([audio, video]);
    expect(peer?.answerTrackCount).toBe(2);
    expect(enviados).toContainEqual({ t: 'resposta', sdp: 'answer-sdp' });
    ligacao.desligar();
  });
});
