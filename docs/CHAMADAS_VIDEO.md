# Chamadas de voz e vídeo — Metchess

## Arquitetura

O Metchess mantém WebRTC P2P e usa o WebSocket autenticado da conversa para sinalização (offer/answer/ICE). STUN tenta descobrir caminhos diretos; TURN retransmite mídia quando NAT/firewall impede a conexão direta. O Worker gera um único conjunto de credenciais temporárias do Cloudflare Realtime TURN somente quando uma chamada 1:1 adulta realmente começa e compartilha essa configuração com os dois participantes. Abrir/reconectar o chat não gera credenciais. A chave permanente permanece no servidor. A política ICE padrão continua tentando conexão direta; TURN só retransmite mídia quando a rota relay é selecionada.

## Configuração necessária

1. No Cloudflare Dashboard, abra **Realtime → TURN Server** e crie uma TURN key.
2. Guarde o identificador retornado como `TURN_KEY_ID` e o segredo como `TURN_KEY_API_TOKEN`.
3. Configure ambos como secrets do Worker (nunca em variáveis públicas, código, GitHub artifacts ou frontend):

```sh
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
```

4. Publique o Worker somente pelo fluxo de publicação aprovado do projeto. Sem esses secrets, o código mantém STUN como fallback; isso não garante conexão em redes restritivas.

O Worker solicita credenciais com TTL de 24 horas pelo endpoint `generate-ice-servers`, uma vez por chamada iniciada (não por conexão WebSocket). O browser/Android recebe apenas a lista `iceServers` com username/password temporários. A chave TURN nunca é enviada ao cliente. O TTL não representa tráfego faturável; o custo depende dos GB efetivamente retransmitidos.

## Validação

- Testar duas contas adultas em redes diferentes (Wi-Fi doméstico ↔ dados móveis).
- Testar vídeo e voz, permissões concedidas/negadas, recusar, desligar, perda de rede e reconexão.
- No Chrome, inspecionar `chrome://webrtc-internals`; procurar candidate pair selecionado e candidate type `relay` quando a rota direta não funcionar.
- Confirmar no Android que a origem Capacitor tem permissões de câmera/microfone e testar aparelho real.
- Monitorar consumo TURN por GB retransmitido. Cloudflare documenta franquia gratuita de 1.000 GB e US$ 0,05/GB acima dela para TURN sem Realtime SFU.

## Limitações conhecidas

- A chamada continua sendo 1:1 P2P; não é uma sala multiponto/SFU.
- Credenciais TURN só são emitidas quando os dois participantes são adultos e a conversa é DM.
- Se as chaves não estiverem configuradas ou a API TURN estiver indisponível, há fallback STUN e redes restritivas ainda podem falhar.
- Nenhum secret, deploy ou configuração de produção é alterado por este patch.
