/** Guias passo a passo para navegar no chess.com. Seletores CSS podem mudar se o site mudar. */

export interface GuideStep {
  text: string;
  /** Página alvo (https://www.chess.com/...). */
  url?: string;
  /** Seletor CSS para destacar. PODE MUDAR SE O SITE MUDAR: tratar como melhor esforço. */
  highlightSelector?: string;
  /** Marca fixa: o seletor pode quebrar. */
  selectorMayChange?: true;
}

export interface Guide {
  id: string;
  title: string;
  steps: GuideStep[];
}

const S = (text: string, url?: string, sel?: string): GuideStep =>
  sel ? { text, url, highlightSelector: sel, selectorMayChange: true } : url ? { text, url } : { text };

export const GUIDES: readonly Guide[] = [
  {
    id: 'analisar-partida',
    title: 'Como analisar uma partida terminada',
    steps: [
      S('Entre na sua conta pelo site do chess.com (o app nunca vê sua senha).', 'https://www.chess.com/login'),
      S('Abra seu histórico de partidas.', 'https://www.chess.com/games/archive'),
      S('Escolha uma partida que já terminou.', undefined, 'a.archive-games-background-link'),
      S('Clique em "Revisão" (ou "Análise") para abrir o tabuleiro de análise.', undefined, '[data-cy="review-button"]'),
      S('Use as setas do teclado para avançar e voltar os lances. A ajuda do professor só funciona com a partida terminada.'),
    ],
  },
  {
    id: 'puzzles',
    title: 'Onde ficam os puzzles',
    steps: [
      S('Abra a página de puzzles.', 'https://www.chess.com/puzzles'),
      S('Escolha "Problemas" para puzzles comuns ou "Puzzle diário".', 'https://www.chess.com/puzzles/problem', 'a[href*="/puzzles/problem"]'),
      S('Evite Puzzle Rush e Batalha de Puzzles: são cronometrados/ao vivo e o professor fica desligado neles.'),
    ],
  },
  {
    id: 'tema-tabuleiro',
    title: 'Como mudar o tema do tabuleiro',
    steps: [
      S('Abra as configurações.', 'https://www.chess.com/settings'),
      S('Entre em "Tabuleiro e peças" (ou "Temas").', 'https://www.chess.com/settings/board', 'a[href*="/settings/board"]'),
      S('Escolha o tabuleiro e o conjunto de peças e salve.', undefined, 'button[type="submit"]'),
    ],
  },
  {
    id: 'historico',
    title: 'Como ver seu histórico',
    steps: [
      S('Abra o arquivo de partidas.', 'https://www.chess.com/games/archive'),
      S('Filtre por tipo (rápida, blitz, diária) e por resultado.', undefined, 'select, .archive-games-filters'),
      S('Clique em uma partida terminada para revê-la.'),
    ],
  },
  {
    id: 'exportar-pgn',
    title: 'Como exportar o PGN',
    steps: [
      S('Abra uma partida terminada pelo seu histórico.', 'https://www.chess.com/games/archive'),
      S('Clique em "Compartilhar" (ícone de compartilhar) abaixo do tabuleiro.', undefined, '[data-cy="share-button"], .share-button-component'),
      S('Na aba "PGN", copie o texto ou baixe o arquivo e cole no app.', undefined, '.share-menu-tab-pgn-component, textarea[name="pgn"]'),
    ],
  },
];

export function getGuide(id: string): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}
