// WebSocket de uma conversa: histórico em tempo real, digitando, lido e sinalização de ligação.
import { baseUrl } from '../online/api';
import type { MsgSocialCliente, MsgSocialServidor } from './protocol';

export interface CanalSocial { enviar(m: MsgSocialCliente): void; fechar(): void }

/** Reconecta sozinho (até 6 vezes) com espera crescente. */
export function abrirConversa(
  conv: string, token: string,
  h: { onMsg(m: MsgSocialServidor): void; onEstado(s: 'conectado' | 'reconectando' | 'caiu'): void },
  WS: typeof WebSocket = WebSocket,
): CanalSocial {
  const wsBase = baseUrl().replace(/^http/, 'ws');
  let ws: WebSocket | null = null;
  let fechado = false;
  let tentativas = 0;
  const abrir = () => {
    ws = new WS(`${wsBase}/online/social/conversa/${encodeURIComponent(conv)}/ws?token=${encodeURIComponent(token)}`);
    ws.onopen = () => { tentativas = 0; h.onEstado('conectado'); };
    ws.onmessage = (e) => { try { h.onMsg(JSON.parse(String(e.data)) as MsgSocialServidor); } catch { /* inválida */ } };
    ws.onclose = () => {
      if (fechado) return;
      if (tentativas >= 6) { h.onEstado('caiu'); return; }
      tentativas++;
      h.onEstado('reconectando');
      setTimeout(() => { if (!fechado) abrir(); }, 700 * tentativas);
    };
  };
  abrir();
  return {
    enviar: (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); },
    fechar: () => { fechado = true; ws?.close(); },
  };
}
