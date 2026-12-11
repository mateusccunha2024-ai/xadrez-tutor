// Cartas de mestre (Fase P5): curiosidades verdadeiras do xadrez, para o baú de estudo. Textos originais.
import type { CartaMestre } from '../progress/album';

export const CARTAS_MESTRE: CartaMestre[] = [
  { id: 'm-dama', raridade: 'comum', titulo: 'A dama ganha força', texto: 'O xadrez moderno nasceu na Europa no fim do século 15, quando a dama passou a andar quantas casas quisesse.' },
  { id: 'm-casa-clara', raridade: 'comum', titulo: 'Casa clara à direita', texto: 'O tabuleiro tem 64 casas, e a casa do canto à direita de cada jogador é sempre clara.' },
  { id: 'm-roque', raridade: 'comum', titulo: 'Duas peças num lance', texto: 'O roque é o único lance em que duas peças do mesmo jogador se movem ao mesmo tempo.' },
  { id: 'm-en-passant', raridade: 'comum', titulo: 'En passant', texto: 'Quando um peão avança duas casas, o peão adversário ao lado pode capturá-lo como se ele tivesse andado só uma.' },
  { id: 'm-fide', raridade: 'comum', titulo: 'Nasce a FIDE', texto: 'A Federação Internacional de Xadrez (FIDE) foi fundada em Paris, em 1924.' },
  { id: 'm-notacao', raridade: 'comum', titulo: 'e4, Cf3…', texto: 'A notação algébrica, a de e4 e Cf3, virou a única aceita pela FIDE nos anos 1980.' },
  { id: 'm-promocao', raridade: 'comum', titulo: 'Duas damas', texto: 'Um peão que chega ao fim do tabuleiro pode virar dama mesmo que a sua dama ainda esteja em jogo.' },
  { id: 'm-morphy', raridade: 'rara', titulo: 'Paul Morphy', texto: 'Em 1858, o americano Paul Morphy foi à Europa e venceu os melhores jogadores da época. Pouco depois, parou de jogar.' },
  { id: 'm-steinitz', raridade: 'rara', titulo: 'O primeiro campeão', texto: 'Wilhelm Steinitz venceu o primeiro match oficial pelo título mundial, em 1886.' },
  { id: 'm-capablanca', raridade: 'rara', titulo: 'Oito anos invicto', texto: 'José Raúl Capablanca passou de 1916 a 1924 sem perder nenhuma partida de torneio.' },
  { id: 'm-menchik', raridade: 'rara', titulo: 'Vera Menchik', texto: 'Vera Menchik foi a primeira campeã mundial de xadrez feminino, em 1927, e defendeu o título por anos.' },
  { id: 'm-tal', raridade: 'rara', titulo: 'O mágico de Riga', texto: 'Mikhail Tal virou campeão mundial em 1960, aos 23 anos, com um estilo cheio de sacrifícios.' },
  { id: 'm-deep-blue', raridade: 'epica', titulo: 'Máquina contra campeão', texto: 'Em 1997, o computador Deep Blue venceu um match contra o campeão mundial Garry Kasparov.' },
  { id: 'm-polgar', raridade: 'epica', titulo: 'Judit Polgár', texto: 'Judit Polgár virou grande mestre aos 15 anos, em 1991, e chegou a estar entre os 10 melhores do mundo.' },
  { id: 'm-shannon', raridade: 'epica', titulo: 'Partidas sem fim', texto: 'Claude Shannon estimou o número de partidas possíveis em cerca de 10 elevado a 120, muito mais que átomos no universo observável.' },
];
