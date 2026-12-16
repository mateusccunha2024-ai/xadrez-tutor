# Política de privacidade — Metchess

Última atualização: 14 de dezembro de 2026.

O Metchess foi feito para funcionar no seu aparelho. Não tem anúncios, não usa ferramentas de análise de terceiros
e não vende dados.

## O que fica só no seu aparelho
- Seu nome (opcional), nível, partidas, análises, erros para revisar, puzzles resolvidos, lições, conquistas,
  configurações e o horário do lembrete diário.
- A voz do professor usa o sintetizador de voz do próprio Android.
- Você pode exportar e importar um backup em Perfil → Backup. Desinstalar o app apaga esses dados (o backup automático do Android fica desligado).

## Quando o app usa a internet
- **Atualizações:** o app consulta os lançamentos públicos do projeto no GitHub para saber se há versão ou puzzles novos.
  O GitHub recebe o endereço IP do aparelho, como em qualquer acesso a um site.
- **Chess.com (opcional):** se você digitar seu usuário, o app busca suas partidas já terminadas na API pública do
  Chess.com. O site do Chess.com abre dentro do app num navegador; o login é feito no próprio site e o app nunca lê nem
  guarda sua senha ou cookies. Durante uma partida em andamento o professor fica desligado (Fair Play).
- **Professor com IA e assinatura Premium (opcional, quando disponível):** para responder, o servidor do app recebe as
  posições e os lances da partida que você pediu para analisar, um identificador aleatório do aparelho (não é seu nome,
  e-mail nem número do aparelho) e, se você assinar, o comprovante de compra do Google Play para confirmar a assinatura.
  As posições são enviadas à API da Anthropic (Claude) só para gerar a explicação. O servidor guarda o estado da
  assinatura e contadores de uso para limitar abusos. Para partidas do Chess.com, ele confere na API pública que a
  partida já terminou (Fair Play) e guarda essas posições em cache por até 24 horas; não guarda suas análises.
- **Jogo online (opcional, quando o servidor estiver ativado):** para jogar contra outras pessoas, o servidor guarda o
  apelido que você escolher (sem e-mail nem dados pessoais), um token aleatório do aparelho, seu rating online, os
  lances e o tempo de cada partida e as denúncias recebidas. O adversário vê só o seu apelido. No chat da partida, com
  desconhecidos há só frases prontas; entre amigos aceitos, os dois com 13+, dá para escrever (palavrões são mascarados e
  as mensagens não ficam guardadas no servidor). Você pode denunciar e bloquear (o bloqueio fica no aparelho). Durante a partida o professor, o motor
  e as dicas ficam desligados (Fair Play); o servidor marca para revisão humana precisão anormal e tempo por lance,
  sem banir automaticamente. O servidor limita a taxa de pedidos por IP e por aparelho para evitar abusos, e usa o
  IP só para isso.
- **Conta online (opcional):** se você criar senha e informar um e-mail para entrar em outro aparelho, o servidor guarda
  o e-mail e um resumo cifrado da senha (nunca a senha) e usa o e-mail só para o código de verificação e o acesso à conta.
  Quem entra numa conta também tem o progresso copiado para o servidor, para continuar em outro aparelho.
- **Excluir a conta:** em Perfil → Conta → "Excluir minha conta" (confirma com o apelido e, se houver, a senha). Apaga de vez
  perfil, e-mail, senha, foto, amigos, moedas, itens e progresso guardado; nas conversas dos outros o nome vira "Conta excluída".
- **Métricas anônimas:** o app envia somas por dia (por exemplo, quantas lições ou baús) junto com a data de instalação,
  sem nenhum identificador de pessoa ou aparelho.
- **Google Play:** compras e verificação de integridade do app são feitas pelo Google, conforme a política do Google.

## Amigos, mensagens e ligações (Fase J)
- **Só entre amigos aceitos.** Não há mensagem, mídia nem ligação com desconhecidos. Bloquear desfaz a amizade e fecha a conversa.
- **Idade:** na primeira vez, o app pergunta "Você tem 13 anos ou mais?". Guardamos só sim/não, no aparelho e na conta. Quem tem
  menos de 13 anos usa só amigos, frases prontas e desafios: sem texto livre, áudio, imagem, ligação nem grupos com maiores.
  Quem respondeu "não" não consegue mudar sozinho: só a moderação do app altera, a pedido do responsável.
- **Foto de perfil:** é opcional. Quem escolhe uma foto (de qualquer idade) a mostra para todos os jogadores logados: amigos,
  adversários e rankings. Dá para trocar por um avatar pronto ou remover a foto a qualquer momento no Perfil.
- **O que o servidor guarda:** lista de amigos, pedidos, bloqueios, conversas e mensagens (texto até 2000 caracteres), imagens
  (JPEG, até 1 MB) e áudios (até 60 s, 1 MB). Mídia fica protegida por token e é apagada junto com a mensagem.
- **Mensagens temporárias:** por conversa, você escolhe desligado, 24 horas, 7 dias ou 90 dias. O servidor apaga ao expirar.
- **Apagar:** "Limpar chat" esconde só para você (no aparelho). "Apagar para todos" vale até 1 hora depois de enviar.
- **Ligações de voz e vídeo:** são diretas entre os dois aparelhos (WebRTC); o servidor só repassa a sinalização e não grava
  áudio nem vídeo. Usamos o STUN público da Cloudflare; o IP pode ser visto pelo outro lado da chamada. O app pede
  microfone e câmera só quando você usa o recurso.
- **Denúncia:** ao denunciar, o servidor guarda uma cópia das últimas 30 mensagens (texto e mídia) por 30 dias, mesmo que
  sejam temporárias, só para a moderação analisar. A moderação pode resolver a denúncia e suspender a conta (1 dia, 7 dias ou
  permanente). Conta suspensa não entra na fila, no chat nem em ligação.
- **Avisos:** a notificação de mensagem nova aparece só com o app aberto (não há push com o app fechado).

## Notificações
O lembrete diário é uma notificação local, agendada no próprio aparelho. Você pode desligar em Perfil.

## Crianças
O app pode ser usado por estudantes, e dá para estudar e jogar contra o computador sem informar nada.
Para quem declara menos de 13 anos:
- não há texto livre, áudio, imagem, ligação nem grupos com maiores; só amigos aceitos, frases prontas e desafios;
- não é possível comprar moedas;
- a resposta sobre a idade só pode ser mudada pela moderação.

Responsáveis: recomendamos que a criança use um apelido que não a identifique, não coloque foto pessoal no perfil e não
informe e-mail sem a sua autorização. Para ver, corrigir ou excluir os dados de uma criança (inclusive a conta inteira),
fale com a gente pelo contato abaixo, sem escrever dados pessoais em mensagem pública.

## Contato
Dúvidas: abra uma issue em https://github.com/mateusccunha2024-ai/xadrez-tutor/issues
