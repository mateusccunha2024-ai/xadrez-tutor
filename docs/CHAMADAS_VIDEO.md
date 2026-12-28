# Chamadas de voz e vídeo — Metchess

## Arquitetura gratuita

O Metchess usa WebRTC P2P (peer-to-peer) para transmitir áudio e vídeo diretamente entre os dois participantes. O WebSocket autenticado da conversa, já existente no backend, transporta somente a sinalização (oferta, resposta e candidatos ICE).

A descoberta de caminhos de rede usa STUN público e gratuito: stun:stun.cloudflare.com:3478. STUN não retransmite áudio/vídeo. Não usamos Cloudflare Realtime TURN, SFU, servidor de mídia pago, API de credenciais TURN ou serviço com cobrança por GB. Nenhuma chave TURN ou secret adicional é necessária.

## Custos e limites

- A mídia é enviada diretamente entre os participantes sempre que a rede permite, sem passar pelo Worker.
- O backend existente continua sendo usado para autenticação e sinalização WebSocket; não foi adicionada infraestrutura de mídia.
- STUN é usado apenas para descobrir endereços/candidatos de conexão; não é um relay.
- Em redes com NAT simétrico, firewall restritivo ou bloqueio de UDP/P2P, a conexão pode falhar. Sem TURN/SFU, não existe fallback de retransmissão e não é possível garantir chamadas em todas as redes.
- A política é manter a ferramenta de chamada sem custo de serviço de mídia. O uso da infraestrutura já existente do Metchess continua sujeito aos limites e termos do plano atual do provedor.

## Validação

- Testes automatizados em `src/social/call.test.ts`: oferta/resposta, configuração STUN, envio e fila de ICE, `ontrack` com e sem stream, permissões negadas, falha de conexão, timeout e encerramento explícito das tracks locais/remotas.
- O cliente mantém referência ao stream remoto recebido pelo navegador para interromper suas tracks ao encerrar a ligação, evitando manter mídia remota ativa após sair da chamada.
- Testar duas contas adultas em redes diferentes (Wi-Fi doméstico ↔ dados móveis).
- Testar vídeo e voz, permissões concedidas/negadas, recusar, desligar, perda de rede e reconexão.
- No Chrome, inspecionar chrome://webrtc-internals; confirmar que o candidate pair selecionado é direto (host/srflx), nunca relay.
- Confirmar no Android que a origem Capacitor tem permissões de câmera/microfone e testar aparelho real.

## Limitações conhecidas

- A chamada continua sendo 1:1 P2P; não é uma sala multiponto/SFU.
- A disponibilidade depende das políticas de rede dos dois participantes. Redes restritivas podem impedir o estabelecimento da conexão.
- Nenhum secret, deploy, publicação ou configuração de produção é alterado por este patch.