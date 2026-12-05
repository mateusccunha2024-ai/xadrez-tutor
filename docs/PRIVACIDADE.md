# Política de privacidade — Xadrez Tutor

Última atualização: 5 de dezembro de 2026.

O Xadrez Tutor foi feito para funcionar no seu aparelho. Não tem anúncios, não usa ferramentas de análise de uso
e não vende dados.

## O que fica só no seu aparelho
- Seu nome (opcional), nível, partidas, análises, erros para revisar, puzzles resolvidos, lições, conquistas,
  configurações e o horário do lembrete diário.
- A voz do professor usa o sintetizador de voz do próprio Android.
- Você pode exportar e importar um backup em Perfil → Backup. Desinstalar o app apaga esses dados.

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
- **Google Play:** compras e verificação de integridade do app são feitas pelo Google, conforme a política do Google.

## Notificações
O lembrete diário é uma notificação local, agendada no próprio aparelho. Você pode desligar em Perfil.

## Crianças
O app não pede dados pessoais e pode ser usado por estudantes. O nome digitado é opcional e fica só no aparelho.

## Contato
Dúvidas: abra uma issue em https://github.com/mateusccunha2024-ai/xadrez-tutor/issues
