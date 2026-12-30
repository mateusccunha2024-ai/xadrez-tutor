# Fase J — Social entre amigos + moderação

Decisão do Mateus: social COMPLETO, mas SÓ ENTRE AMIGOS ACEITOS. Sem mensagens, mídia ou ligação para desconhecidos.
Regras gerais: PT-BR, sem segredos no código, só var(--...) no CSS, economizar tokens, não fazer commit.
Servidor: Cloudflare Worker em server/ (Durable Objects com SQLite; contas em server/src/online/conta.ts).
NÃO usar R2 (exige cartão): mídia fica no Durable Object da conversa (SQLite, blob ≤ 1 MB), apagada ao expirar.

## J1. Amigos
- Código de amigo (o apelido ou um código curto) e link de convite; pedido de amizade → aceitar/recusar; desfazer amizade;
  bloquear (bloqueado não vê nem fala). Lista com status online e "desafiar para partida" (usa o desafio da Fase I).
## J2. Idade (obrigatório, privacidade)
- Na primeira vez que abrir o social: "Você tem 13 anos ou mais?" Guardar só o booleano (no aparelho e na conta).
- Menor de 13: só amigos + frases prontas + desafiar; sem texto livre, sem áudio, imagem, ligação nem grupos com
  maiores. Pode mudar depois só para "sim" com confirmação.
## J3. Chat (1:1 e grupos)
- Um Durable Object por conversa (WebSocket com hibernação), histórico paginado, recebido/lido, digitando.
- Texto com filtro de palavrões (reaproveitar o filtro de apelidos), limite de taxa, tamanho máx. 2000 caracteres.
- Imagem: o app comprime (máx. 1280px, JPEG ~0.7, ≤ 1 MB) antes de enviar; GET protegido por token.
- Áudio: gravar segurando o botão (MediaRecorder, opus/webm, máx. 60 s, ≤ 1 MB), tocar no chat.
- Mensagens temporárias por conversa: desligado, 24 h, 7 dias, 90 dias (apaga no servidor via alarm do DO).
- Limpar chat (só para mim) e apagar mensagem (para todos, até 1 h depois de enviar).
- Grupos: criar, nome, até 30 membros (só amigos do criador podem ser adicionados), admin remove/adiciona, sair.
- Denunciar mensagem/conversa: guarda cópia das últimas 30 mensagens (texto + ids de mídia, preservadas 30 dias)
  mesmo se forem temporárias.
## J4. Ligação (voz e vídeo, só 1:1 entre amigos)
- WebRTC P2P; sinalização pelo WebSocket da conversa (oferta/resposta/ICE); STUN stun:stun.cloudflare.com:3478.
  Sem TURN por enquanto (algumas redes podem não conectar: mostrar aviso amigável). Tocar, aceitar, recusar,
  mudo, câmera on/off, desligar. Android: permissões RECORD_AUDIO, CAMERA, MODIFY_AUDIO_SETTINGS no manifest.
## J5. Moderação (ADMIN_SECRET, já existe GET /online/admin/revisao)
- Endpoints admin: listar denúncias (com as mensagens copiadas e mídias), marcar como resolvida, suspender conta
  (1 dia, 7 dias, permanente) e remover suspensão. Conta suspensa não entra na fila, no chat nem em ligação.
- Tela escondida no app: Perfil → tocar 7 vezes na versão → "Moderação" → digitar a senha (guardada só na memória da
  tela, nunca em disco) → lista de denúncias, ver conversa, suspender.
## J6. Interface
- Nova aba "Amigos" na barra inferior (ícone de pessoas) OU dentro de Jogar online: lista de amigos, conversas,
  grupos, pedidos. Visual simples e bonito, celular e tablet. Notificação local quando chega mensagem com o app aberto
  (sem push com o app fechado nesta fase).
## J7. Testes e docs
- Servidor: amizade, bloqueio, menor de 13 bloqueado de mídia, filtro, temporárias expirando, grupo, denúncia com
  cópia, suspensão, sinalização de ligação só entre amigos. App: unitários e e2e com servidor falso.
- docs/PRIVACIDADE.md (mensagens, mídia, prazos, denúncia, idade) e docs/ONLINE.md atualizados.


## Confiabilidade de chamadas WebRTC (2026-12)

- No deploy, o CI tenta criar a chave TURN usando o token Cloudflare com permissão Realtime Admin/Realtime. Alternativamente, forneça os secrets de repositório TURN_KEY_ID e TURN_KEY_API_TOKEN. Sem chave, o app continua com STUN.
- A negociação aguarda a mesma Promise de captura de mídia para garantir que câmera e microfone sejam adicionados antes de criar a resposta SDP.
- O Worker pode gerar credenciais temporárias Cloudflare Realtime TURN com os secrets TURN_KEY_ID e TURN_KEY_API_TOKEN; a chave permanente nunca é enviada ao app.
- Sem os dois secrets, a ligação mantém o fallback STUN e pode não atravessar redes com NAT/firewall restritivo.
- Credenciais TURN são temporárias (24 h), geradas separadamente para cada participante e enviadas apenas nas mensagens de chamada/aceitação — nunca ao abrir o chat.

- O TURN gerenciado tem 1.000 GB mensais de saída gratuitos; acima disso, a tarifa publicada é US$ 0,05/GB.
