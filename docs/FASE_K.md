# Fase K — design, social, tablet, ritmos e ping

Tudo original, só "inspirado em". Nada copiado do chess.com/Instagram (sem assets, nomes, sons ou ícones deles).

## K1 — Tabuleiro e tablet
- Temas de tabuleiro e conjuntos de peças originais (SVG próprios), escolhidos no Perfil.
- Coordenadas (1–8 / a–h) mais legíveis, dentro das casas, com cor contrastante por casa.
- Animações fluidas: deslize com easing, pouso suave, captura, xeque e fim de jogo, respeitando `prefers-reduced-motion`.
- Tablet: um APK só; o app detecta tela larga (≥ 768 px ou lado menor ≥ 600 dp) e troca para layout de duas colunas (tabuleiro + painel), sem instalação separada.

## K2 — Mensagens e ligações
- Visual inspirado em DMs: balões arredondados com gradiente para as minhas mensagens, avatar redondo, cabeçalho com nome e botões de áudio/vídeo, barra de digitação em pílula com ícones de câmera, imagem e microfone (segurar para gravar, onda animada, deslizar para cancelar).
- Tela de ligação cheia, com avatar grande, cronômetro e botões redondos.
- Sons próprios sintetizados de envio e recebimento.
- Letra "k" liberada no chat (corrigido no filtro do servidor).
- Se as notificações estiverem desligadas, o app mostra o pedido de permissão (e, se negado, atalho para os ajustes).

## K3 — Ritmos e latência
- Ritmos: 1+0, 1+1, 2+1, 3+0, 3+2, 5+0, 5+3, 10+0, 10+5, 15+10, 30+0, 30+20 e diárias de 1, 2 e 3 dias por lance.
- Diárias: partida persiste no servidor, sem relógio rodando em tempo real; push quando é a vez do jogador.
- Ping: lance otimista no app, servidor responde antes de gravar, ping/pong de manutenção e reconexão rápida.
