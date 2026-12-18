import type { ComponentChildren, JSX } from 'preact';

/** Conjunto único de ícones do app: traço 2 px, 24×24, cantos arredondados, cor = currentColor. */
type P = { width?: number; height?: number; class?: string };
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true, focusable: 'false' } as const;
const cls = (p: P) => (p.class ? `ico ${p.class}` : 'ico');
const dimensoes = (p: P) => ({ '--ico-width': p.width === undefined ? undefined : p.width + 'px', '--ico-height': p.height === undefined ? undefined : p.height + 'px' });
const mk = (body: ComponentChildren) => (p: P) => (<svg {...base} width={p.width} height={p.height} style={dimensoes(p)} class={cls(p)}>{body}</svg>);
const mkFill = (body: ComponentChildren) => (p: P) => (<svg {...base} fill="currentColor" width={p.width} height={p.height} style={dimensoes(p)} class={cls(p)}>{body}</svg>);

// Navegação
export const IconHome = mk(<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></>);
export const IconPlay = mk(<><path d="M8 3h8l-1 5 3 3v3H6v-3l3-3z" /><path d="M5 21h14M7 17h10" /></>);
export const IconTrain = mk(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>);
export const IconChesscom = mk(<path d="M12 3l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z" />);
export const IconProfile = mk(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4-6 8-6s7 1.5 8 6" /></>);
export const IconPeople = mk(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.8 3.2-5.5 6.5-5.5s5.7 1.7 6.5 5.5" /><circle cx="17" cy="9" r="2.7" /><path d="M17 14.3c2.4.2 4 1.6 4.5 4.2" /></>);
export const IconBack = mk(<path d="M15 5l-7 7 7 7" />);
export const IconChevronUp = mk(<path d="M6 15l6-6 6 6" />);
export const IconClose =mk(<path d="M6 6l12 12M18 6L6 18" />);

// Geral
export const IconGlobe = mk(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></>);
export const IconBot = mk(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01M9.5 17h5" /></>);
export const IconSearch = mk(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>);
export const IconCalendar = mk(<><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>);
export const IconGraduation = mk(<><path d="M2.5 9.5L12 5l9.5 4.5L12 14z" /><path d="M6.5 11.6V16c1.5 1.6 3.4 2.4 5.5 2.4s4-.8 5.5-2.4v-4.4M21.5 9.5V15" /></>);
const STAR = 'M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z';
export const IconStar = mk(<path d={STAR} />);
export const IconStarFill = mkFill(<path d={STAR} />);
export const IconFlame = mk(<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.2 3.6-8.3.4 2 1.4 3.1 2.6 3.6.3-2.9 1.6-5.4 3.8-7.1-.2 3.2 1.1 4.9 2.3 6.6 1 1.4 1.7 3 1.7 5.2 0 3.6-2.6 6.2-6.5 6.2z" />);
export const IconCheck = mk(<path d="M4.5 12.5l5 5 10-11" />);
export const IconLock = mk(<><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>);
export const IconBricks = mk(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9.3h18M3 14.7h18M9 4v5.3M15 9.3v5.4M9 14.7V20" /></>);
export const IconSwords = mk(<><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" /><path d="M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></>);
export const IconCompass = mk(<><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>);
export const IconTrap = mk(<><path d="M3 18h18M5 18l2.5-9h9L19 18" /><path d="M9 9V6.5a3 3 0 0 1 6 0V9M10 13h4" /></>);
export const IconBooks = mk(<><path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5H8V20H5.5A1.5 1.5 0 0 1 4 18.5" /><path d="M8 3.5h4V20H8M12 6l3.8-1.2 4.2 13.5-3.8 1.2z" /></>);
export const IconBook = mk(<><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" /></>);
export const IconRepeat = mk(<><path d="M17 2.5l3 3-3 3M4 11.5v-1a5 5 0 0 1 5-5h11" /><path d="M7 21.5l-3-3 3-3M20 12.5v1a5 5 0 0 1-5 5H4" /></>);
export const IconEye = mk(<><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const IconColecao = mk(<><path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9H3z" /><path d="M3 11h18M10 9.5h4v5h-4z" /></>);
// martelo de leilão
export const IconLeilao = mk(<><path d="M13.5 3.5l7 7M10.5 6.5l7 7M12 5l-3.5 3.5 7 7L19 12" /><path d="M10.5 12.5L3.5 19.5l1 1 7-7M3 21.5h9" /></>);
export const IconTrophy = mk(<><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M9 17.5h6V21H9z" /></>);
export const IconTrend = mk(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>);
export const IconBolt = mk(<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" />);
export const IconMountain = mk(<><path d="M2.5 20L9 8.5l4 6.5 2.5-3.5L21.5 20z" /><path d="M7.4 11.3L9 12.5l1.5-1.2" /></>);
export const IconPuzzle = mk(<path d="M10 3.5H5A1.5 1.5 0 0 0 3.5 5v4.5H5a2 2 0 0 1 0 4H3.5V19A1.5 1.5 0 0 0 5 20.5h4.5V19a2 2 0 0 1 4 0v1.5H19a1.5 1.5 0 0 0 1.5-1.5v-5H19a2 2 0 0 1 0-4h1.5V5A1.5 1.5 0 0 0 19 3.5h-5V5a2 2 0 0 1-4 0z" />);
export const IconTarget = IconTrain;
export const IconCrown = mk(<><path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-2 10.5h-13z" /><path d="M5.5 21h13" /></>);
export const IconHandshake = mk(<><path d="M2.5 11l4-4 3 1.5 2.5-1.5 2.5 1.5 3-1.5 4 4M2.5 11l4 4M21.5 11l-4 4" /><path d="M6.5 13.5l3.5 3.5a1.4 1.4 0 0 0 2-2M10.5 13.5l3 3a1.4 1.4 0 0 0 2-2l-3.5-3.5M14 15l1.5 1.5a1.4 1.4 0 0 0 2-2L13 10" /></>);
export const IconDiamond = mk(<><path d="M6.5 3.5h11l4 5.5L12 20.5 2.5 9z" /><path d="M2.5 9h19M9 3.5L7.5 9 12 20.5 16.5 9 15 3.5" /></>);
export const IconHeart = mkFill(<path d="M12 20.5s-8.5-5-8.5-11A4.5 4.5 0 0 1 12 6.8a4.5 4.5 0 0 1 8.5 2.7c0 6-8.5 11-8.5 11z" />);
export const IconParty = mk(<><path d="M4 20.5l4.5-13 8.5 8.5z" /><path d="M14 4.5l.5-1.5M18 7l1.5-.5M19.5 11.5h1.5M15.5 8.5L20 4M7 13l4 4M8.5 9.5l6 6" /></>);
export const IconShield = mk(<path d="M12 3l7.5 3v5.5c0 4.7-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.8-7.5-9.5V6z" />);
export const IconChick = mk(<><circle cx="12" cy="9" r="4.5" /><path d="M5.5 13.5c0 4 3 7 6.5 7s6.5-3 6.5-7M16.5 8.5l2.5 1-2.5 1M11 8.5h.01" /></>);
export const IconDino = mk(<><path d="M4 20.5v-4l3-3.5h6V8.5A4.5 4.5 0 0 1 17.5 4H19a1.5 1.5 0 0 1 1.5 1.5V8h-4v4.5l-3 3v5" /><path d="M8 20.5v-3M17 6h.01" /></>);
export const IconBrain = mk(<><path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3.2 3.2 0 0 0 7 18a3 3 0 0 0 5 1.5V6a2.5 2.5 0 0 0-3-1.5z" /><path d="M15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3.2 3.2 0 0 1 17 18a3 3 0 0 1-5 1.5V6a2.5 2.5 0 0 1 3-1.5z" /></>);
export const IconBell = mk(<><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>);
export const IconSettings = mk(<><circle cx="12" cy="12" r="8.2" stroke-width="3.2" stroke-dasharray="3.2 3.24" stroke-linecap="butt" /><circle cx="12" cy="12" r="6.4" /><circle cx="12" cy="12" r="2.4" /></>);
export const IconSignal = mk(<path d="M4.5 20v-3M10 20v-7M15.5 20V9M21 20V4" />);
export const IconClock = mk(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>);

// Mensagens e ligações
export const IconImage = mk(<><rect x="3.5" y="4" width="17" height="16" rx="3" /><circle cx="9" cy="9.5" r="1.8" /><path d="M20.5 15.5l-5-5-9 9.5" /></>);
export const IconCamera = mk(<><path d="M3.5 8.5a2 2 0 0 1 2-2h2L9 4h6l1.5 2.5h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.8" /></>);
export const IconMic = mk(<><rect x="9" y="2.5" width="6" height="11.5" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7" /></>);
export const IconSend = mk(<><path d="M21 3L10 14" /><path d="M21 3l-6.5 18-4.5-7-7-4.5z" /></>);
export const IconPhone = mk(<path d="M5 3.5h3.5l1.8 4.5-2.3 1.5a11 11 0 0 0 6.5 6.5l1.5-2.3 4.5 1.8V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z" />);
export const IconVideo = mk(<><rect x="2.5" y="6" width="13" height="12" rx="3" /><path d="M15.5 10.5l6-3.5v10l-6-3.5" /></>);
export const IconGift = mk(<><rect x="3.5" y="8.5" width="17" height="4" rx="1" /><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5c-1.2-2.8-4.8-4-5.6-2.2-.6 1.4 1.3 2.2 5.6 2.2zM12 8.5c1.2-2.8 4.8-4 5.6-2.2.6 1.4-1.3 2.2-5.6 2.2z" /></>);
export const IconMedal = mk(<><path d="M8 3l2.5 5.5M16 3l-2.5 5.5" /><circle cx="12" cy="14.5" r="6" /><path d="M12 12l.9 1.8 2 .3-1.45 1.4.35 2L12 16.6l-1.8.9.35-2-1.45-1.4 2-.3z" /></>);
export const IconEdit = mk(<><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>);
export const IconDownload = mk(<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />);
export const IconTrash = mk(<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6" />);

// Peças em contorno (listas e botões; o tabuleiro usa os conjuntos próprios)
const BASE_PECA = 'M6 20.5h12l-1.2-3.5H7.2z';
export const IconPawn = mk(<><circle cx="12" cy="6.5" r="2.8" /><path d={`M9.7 10.5h4.6L15.3 17H8.7z${BASE_PECA}`} /></>);
export const IconKnight = mk(<><path d="M8.5 17l-.2-1.3C6.6 14.5 5.8 12.8 5.8 11c0-4 3-7.5 7.7-7.5l1 2c2.3 1 3.8 3.5 3.8 7.5V17" /><path d={`M13.5 9.5l-4 3M11 7h.01${BASE_PECA}`} /></>);
export const IconBishop = mk(<><circle cx="12" cy="3.8" r="1.3" /><path d={`M12 5.5c-3 2-4.5 4.5-4.5 7 0 2 1.2 3.5 2.5 4.5h4c1.3-1 2.5-2.5 2.5-4.5 0-2.5-1.5-5-4.5-7zM13.5 8.5L11 11${BASE_PECA}`} /></>);
export const IconRook = mk(<path d={`M6.5 3.5H9v2h2v-2h2v2h2v-2h2.5V8l-2 2v7h-9v-7l-2-2zM7.5 10h9${BASE_PECA}`} />);
export const IconQueen = mk(<><circle cx="4.5" cy="6" r="1.3" /><circle cx="12" cy="3.8" r="1.3" /><circle cx="19.5" cy="6" r="1.3" /><path d={`M5 7.5L7.2 17h9.6L19 7.5l-4 4-3-6-3 6z${BASE_PECA}`} /></>);
export const IconKing = mk(<path d={`M12 2.5v4M10 4.5h4M12 8c-4.5 0-7 2.2-7 4.6 0 2 1.4 3.5 2.2 4.4h9.6c.8-.9 2.2-2.4 2.2-4.4C19 10.2 16.5 8 12 8z${BASE_PECA}`} />);

export type NomeIcone =
  | 'home' | 'play' | 'train' | 'star' | 'star-fill' | 'profile' | 'people' | 'globe' | 'bot' | 'search' | 'calendar' | 'graduation'
  | 'flame' | 'check' | 'lock' | 'bricks' | 'swords' | 'compass' | 'trap' | 'books' | 'book' | 'repeat' | 'eye' | 'trophy' | 'trend'
  | 'bolt' | 'mountain' | 'puzzle' | 'target' | 'crown' | 'handshake' | 'diamond' | 'heart' | 'party' | 'shield' | 'chick' | 'dino'
  | 'brain' | 'bell' | 'settings' | 'clock' | 'image' | 'camera' | 'mic' | 'send' | 'phone' | 'video' | 'trash' | 'close' | 'back' | 'gift' | 'medal' | 'edit' | 'download'
  | 'signal' | 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';

const MAPA: Record<NomeIcone, (p: P) => JSX.Element> = {
  home: IconHome, play: IconPlay, train: IconTrain, star: IconStar, 'star-fill': IconStarFill, profile: IconProfile, people: IconPeople,
  globe: IconGlobe, bot: IconBot, search: IconSearch, calendar: IconCalendar, graduation: IconGraduation, flame: IconFlame, check: IconCheck,
  lock: IconLock, bricks: IconBricks, swords: IconSwords, compass: IconCompass, trap: IconTrap, books: IconBooks, book: IconBook,
  repeat: IconRepeat, eye: IconEye, trophy: IconTrophy, trend: IconTrend, bolt: IconBolt, mountain: IconMountain, puzzle: IconPuzzle,
  target: IconTarget, crown: IconCrown, handshake: IconHandshake, diamond: IconDiamond, heart: IconHeart, party: IconParty, shield: IconShield,
  chick: IconChick, dino: IconDino, brain: IconBrain, bell: IconBell, gift: IconGift, medal: IconMedal, edit: IconEdit, download: IconDownload, settings: IconSettings, clock: IconClock, image: IconImage,
  camera: IconCamera, mic: IconMic, send: IconSend, phone: IconPhone, video: IconVideo, trash: IconTrash, close: IconClose, back: IconBack,
  signal: IconSignal, pawn: IconPawn, knight: IconKnight, bishop: IconBishop, rook: IconRook, queen: IconQueen, king: IconKing,
};

/** Emojis e figuras antigas dos dados → ícone do conjunto (os dados continuam iguais; só a tela muda). */
const DE_EMOJI: Record<string, NomeIcone> = {
  '🌐': 'globe', '🤖': 'bot', '🔍': 'search', '📅': 'calendar', '👥': 'people', '🎓': 'graduation', '★': 'star-fill', '☆': 'star',
  '🔥': 'flame', '✓': 'check', '🔒': 'lock', '🧱': 'bricks', '⚔': 'swords', '🧭': 'compass', '🪤': 'trap', '📚': 'books',
  '📘': 'book', '🔁': 'repeat', '👁': 'eye', '🏆': 'trophy', '📈': 'trend', '⚡': 'bolt', '🏔': 'mountain',
  '🧩': 'puzzle', '🎯': 'target', '👑': 'crown', '🤝': 'handshake', '💎': 'diamond', '♥': 'heart', '🎉': 'party', '🛡': 'shield',
  '🐣': 'chick', '🦖': 'dino', '🧠': 'brain', '🖼': 'image', '🎤': 'mic', '🎁': 'gift', '🏅': 'medal', '⚙': 'settings', '🌍': 'globe', '⭐': 'star', '🖤': 'heart', '🔔': 'bell', '✎': 'edit', '⬇': 'download',
  '♙': 'pawn', '♟': 'pawn', '♘': 'knight', '♞': 'knight', '♗': 'bishop', '♝': 'bishop', '♖': 'rook', '♜': 'rook', '♕': 'queen', '♛': 'queen', '♔': 'king', '♚': 'king',
};

// Títulos: ícones do mesmo conjunto (traço 2 px) para cada emoji dos selos de títulos.
const DE_EMOJI_TITULO: Record<string, (p: P) => JSX.Element> = {
  '📗': mk(<path d="M3 5.5c3-1 6-1 9 1v13c-3-2-6-2-9-1zM21 5.5c-3-1-6-1-9 1v13c3-2 6-2 9-1z" />),
  '📙': mk(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v18M12.5 8h3.5M12.5 12h3.5" /></>),
  '🧑‍🏫': mk(<><circle cx="8" cy="7" r="3" /><path d="M3 20.5c.6-3.6 2.6-5.5 5-5.5 1.2 0 2.2.4 3 1.1" /><rect x="13" y="3.5" width="8" height="7" rx="1" /><path d="M13.5 15l4-4.5" /></>),
  '🎒': mk(<path d="M6 9.5a6 6 0 0 1 12 0v10a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5zM9.5 3.5h5M9 14h6v4H9z" />),
  '🏛': mk(<path d="M3 9.5L12 4l9 5.5zM5.5 9.5v8M9.8 9.5v8M14.2 9.5v8M18.5 9.5v8M3 20.5h18" />),
  '📜': mk(<path d="M6 4h11a2 2 0 0 1 2 2v1.5h-3M8 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9.5a2 2 0 0 0 2-2v-1H10v1a2 2 0 0 1-2 2M10 9h4M10 12.5h4" />),
  '🎩': mk(<path d="M7 16V6.5A1.5 1.5 0 0 1 8.5 5h7A1.5 1.5 0 0 1 17 6.5V16M3.5 16.5c2.5 2 14.5 2 17 0M7 12.5h10" />),
  '🏺': mk(<path d="M9 3.5h6M10 3.5v3c-3 1.5-4.5 4-4.5 7 0 3.5 2.5 6.5 6.5 6.5s6.5-3 6.5-6.5c0-3-1.5-5.5-4.5-7v-3M6 13h12" />),
  '🗂': mk(<path d="M3 8V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2h9A1.5 1.5 0 0 1 21 8v10.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5zM3 10.5h18" />),
  '🏰': mk(<path d="M4 20.5V8h3v2h2.5V8h5v2H17V8h3v12.5zM10 20.5v-4a2 2 0 0 1 4 0v4" />),
  '💯': mk(<><path d="M3.5 8.5L5 7.5v10M4 20.5h16" /><rect x="8.5" y="7.5" width="5" height="10" rx="2.5" /><rect x="15.5" y="7.5" width="5" height="10" rx="2.5" /></>),
  '💡': mk(<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.7 1.5 2.6V17h4v-.5c0-.9.6-1.9 1.5-2.6A6 6 0 0 0 12 3z" />),
  '🐾': mk(<><circle cx="6.5" cy="10.5" r="1.8" /><circle cx="10" cy="6.5" r="1.8" /><circle cx="14" cy="6.5" r="1.8" /><circle cx="17.5" cy="10.5" r="1.8" /><path d="M12 12c-3 0-5 3-5 5.3 0 1.6 1.3 2.2 2.6 1.8 1-.3 1.6-.6 2.4-.6s1.4.3 2.4.6c1.3.4 2.6-.2 2.6-1.8 0-2.3-2-5.3-5-5.3z" /></>),
  '🗡': mk(<path d="M20 4l-1 5-8 8-3-3 8-8zM6.5 12.5l5 5M8 16l-4 4" />),
  '🧮': mk(<><rect x="3.5" y="3.5" width="17" height="17" rx="2" /><path d="M3.5 9h17M3.5 15h17" /><circle cx="7.5" cy="9" r="1.3" /><circle cx="11" cy="9" r="1.3" /><circle cx="13" cy="15" r="1.3" /><circle cx="16.5" cy="15" r="1.3" /></>),
  '🔮': mk(<><circle cx="12" cy="10" r="6.5" /><path d="M7 20.5h10l-1.5-3h-7zM9.5 8.5A3 3 0 0 1 12 7" /></>),
  '🌌': mk(<path d="M12 12c2.5-.5 3-3.5.5-4.5S7 8 7 11.5s4 6 8 4.5 4.5-7 1.5-10S8 3 5.5 6.5M19.5 18.5h.01M5 18h.01" />),
  '🚂': mk(<><rect x="3.5" y="6" width="11" height="10" rx="1.5" /><path d="M14.5 9.5H18l2 3V16h-5.5M6.5 6V3.5h3V6M3.5 11h11" /><circle cx="7" cy="18.5" r="2" /><circle cx="15.5" cy="18.5" r="2" /></>),
  '🧘': mk(<><circle cx="12" cy="5" r="2" /><path d="M12 8v5M7 11l5 2 5-2M4 19c3-1.5 5-2 8-2s5 .5 8 2M8 16.5l4-3.5 4 3.5" /></>),
  '🗿': mk(<path d="M8 20.5V9a4.5 4.5 0 0 1 4.5-5h.5a3 3 0 0 1 3 3v13.5M6.5 20.5h11M10.5 10h3.5M12.5 10v4h1.5M10.5 17h3.5" />),
  '🌞': mk(<><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>),
  '☕': mk(<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2.5 2.5 0 0 1 0 5H16.5M8 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3M3.5 21h14" />),
  '🎖': mk(<><path d="M8 3h8v5l-4 2-4-2zM10.7 3v6M13.3 3v6" /><circle cx="12" cy="15.5" r="5" /><path d="M12 13l.8 1.6 1.7.2-1.25 1.2.3 1.7-1.55-.8-1.55.8.3-1.7-1.25-1.2 1.7-.2z" /></>),
  '🏃': mk(<><circle cx="15" cy="4.5" r="2" /><path d="M13 9l-3.5 1.5L7 13.5M13 9l-2 6 3 2.5V21M11 15l-3.5 6M13 9l2.5 3.5 3.5.5" /></>),
  '♾': mk(<path d="M12 12c-2-2.7-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1.3 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1.3-5.5-4z" />),
  '🥇': mk(<><path d="M7.5 3h3l2 5M16.5 3h-3l-2 5" /><circle cx="12" cy="14.5" r="5.5" /><path d="M11 12.5l1.5-1V17" /></>),
  '🚩': mk(<path d="M5 21V4M5 4.5c3-1.8 5.5 1.8 8.5 0s4.5-.5 5.5 0v9c-1-.5-2.5-1.8-5.5 0s-5.5-1.8-8.5 0" />),
  '🦾': mk(<path d="M4 20v-4.5L8 9l2-4h3l-1 4M8 9c3 0 5 1 6 3 2-2 5-1.5 6 .5s-.5 4.5-3 5.5c-2 .8-6 .5-8.5-.5L4 20M10 14h3" />),
  '🔌': mk(<path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5V21" />),
  '💻': mk(<><rect x="4.5" y="5" width="15" height="10.5" rx="1.5" /><path d="M2.5 19h19M10 12l-1.5-1.5L10 9M14 9l1.5 1.5L14 12" /></>),
  '🔋': mk(<><rect x="3" y="7.5" width="16" height="9" rx="2" /><path d="M21 10.5v3M6.5 10.5v3" /></>),
  '🧲': mk(<path d="M6 4h4v8a2 2 0 0 0 4 0V4h4v8a6 6 0 0 1-12 0zM6 8h4M14 8h4" />),
  '☄': mk(<><circle cx="16.5" cy="7.5" r="3.5" /><path d="M14 10L4 20M13 7.5L6 14.5M16.5 11L9.5 18" /></>),
  '🌋': mk(<path d="M3 20.5L8.5 10h7L21 20.5zM10 10l1-2.5h2l1 2.5M12 5V3M9 4.5L8 3M15 4.5l1-1.5M9 14l1.5 1.5 1.5-1.5 1.5 1.5L15 14" />),
  '🧑': mk(<path d="M15 21v-3h2.5a1.5 1.5 0 0 0 1.5-1.5V13l1.5-.5L19 9.5A7 7 0 0 0 5 10c0 2.5 1 4.3 2.5 5.5V21M10 9.5a2 2 0 1 1 2 2v1.5" />),
  '🧑‍⚕': mk(<><path d="M6 3.5v5a4 4 0 0 0 8 0v-5M10 12.5v2a5 5 0 0 0 10 0v-2M5 3.5h2M13 3.5h2" /><circle cx="20" cy="10.5" r="2" /></>),
  '🔭': mk(<path d="M4 13.5l12-6 2.2 4.4-12 6zM16 7.5l3-1.5 2.2 4.4-3 1.5M10 16.5L7.5 21M11.5 16l3 5" />),
  '🎟': mk(<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5v2a2.5 2.5 0 0 0 0 5v2A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-2a2.5 2.5 0 0 0 0-5zM14.5 8v1.5M14.5 11.25v1.5M14.5 14.5V16" />),
  '🏟': mk(<><ellipse cx="12" cy="9" rx="9" ry="3.5" /><path d="M3 9v7c0 2 4 3.5 9 3.5s9-1.5 9-3.5V9M8 12.2v7M16 12.2v7" /></>),
  '🏘': mk(<path d="M2.5 12l5-4.5 5 4.5M4 11v9h7v-9M11.5 9l5-4.5 5 4.5M13 20h7v-9.5M6.5 20v-3.5h2V20" />),
  '✨': mk(<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM5.5 15.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" />),
  '🤺': mk(<path d="M3.5 20.5L17 7M14.5 5l4.5 4.5M7 14l3 3M17 7l3.5-3.5" />),
  '🐉': mk(<path d="M4 19c3-1 5-3 6-6-2 0-4-1-5-3 3 1 5 1 7-1 1-2 3-3 5-3l2-2.5.5 3.5 2 1-2.5 1.5c-.5 3-2.5 5-5.5 6.5L15 21M16.5 7.5h.01" />),
  '🗺': mk(<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5zM9 4v13.5M15 6.5V20" />),
  '🌠': mk(<path d="M15.5 11.5l1.1 2.3 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3zM3.5 3.5l8 8M7.5 3l5 5M3 7.5l5 5" />),
  '🎗': mk(<path d="M12 11c-2-2.5-3-4-3-5.5a3 3 0 0 1 6 0c0 1.5-1 3-3 5.5zM12 11l-4.5 9.5M12 11l4.5 9.5" />),
  '🏵': mk(<><circle cx="12" cy="9.5" r="6.5" /><circle cx="12" cy="9.5" r="2.5" /><path d="M9 15.5L7.5 21l2.5-1.5 2 1.5M15 15.5l1.5 5.5-2.5-1.5" /></>),
  '🗻': mk(<path d="M2.5 20L9.5 7l4 7 2-3 5.5 9zM7.5 10.7l2 1.5 2-1.5" />),
  '✋': mk(<path d="M17 11V6.5a1.5 1.5 0 0 0-3 0V11M14 10.5V4.5a1.5 1.5 0 0 0-3 0V11M11 11V6a1.5 1.5 0 0 0-3 0v8M8 14l-1.8-1.8a1.6 1.6 0 0 0-2.3 2.2L8 19c1.3 1.3 2.6 2 4.5 2h.5a5 5 0 0 0 5-5v-4.5a1.5 1.5 0 0 0-3 0" />),
  '🔬': mk(<path d="M6 21h13M9 18h7M13 4l3 1.5-4 8-3-1.5zM12 3l3 1.5M15.5 13.5a5 5 0 0 1-3.5 4.5M8 18a6 6 0 0 1 .5-4.5" />),
  '🦿': mk(<path d="M10 3h5v8l-1 6h3.5a1.5 1.5 0 0 1 1.5 1.5V20H9.5v-3l.5-6zM10 7h5M10.5 11h4" />),
  '🌑': mk(<><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" /></>),
  '🌘': mk(<><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 0 0 17 6 6 0 0 1 0-17z" fill="currentColor" /></>),
  '🌩': mk(<path d="M7 17.5a4.5 4.5 0 0 1-.5-9 5.5 5.5 0 0 1 10.5 1.5 3.5 3.5 0 0 1 .5 7M12.5 13l-2 4h3l-2 4" />),
  '🌪': mk(<path d="M3.5 5h17M5.5 9h13M8 13h9M10 17h5M12 21h1" />),
  '🕊': mk(<path d="M3 13c4 0 6.5-1.5 8-5 0 3.5 1.5 6 5 6.5l5-5-2.5-.5L17 6.5c-2 0-3.5 1.5-4 3M3 13c2 4 5.5 6 10 5l3 2.5M16.5 8.5h.01" />),
  '🗃': mk(<><rect x="4" y="3.5" width="16" height="17" rx="1.5" /><path d="M4 12h16M10 7.5h4M10 16h4" /></>),
  '🌟': mk(<path d="M12 6l1.8 3.7 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6zM12 2v1.5M12 20.5V22M21.5 12H20M4 12H2.5M18.7 5.3l-1 1M6.3 17.7l-1 1M5.3 5.3l1 1M17.7 17.7l1 1" />),
};

/** true se o texto (nome ou emoji) vira um ícone do conjunto. */
export const temIcone = (v: string): boolean => !!DE_EMOJI_TITULO[v.replace(/\uFE0F/g, '').trim()] || !!nomeIcone(v);

export function nomeIcone(v: string): NomeIcone | null {
  const s = v.replace(/️/g, '').trim();
  if (s in MAPA) return s as NomeIcone;
  return DE_EMOJI[s] ?? null;
}

/** <Icone de="🔥"/> ou <Icone de="flame"/>: sempre o mesmo traço; texto desconhecido aparece como está. */
export function Icone({ de, size = 22, class: c }: { de: string; size?: number; class?: string }) {
  const X = DE_EMOJI_TITULO[de.replace(/\uFE0F/g, '').trim()];
  if (X) return <X width={size} height={size} class={c} />;
  const n = nomeIcone(de);
  if (!n) return <span class={c} aria-hidden="true">{de}</span>;
  const C = MAPA[n];
  return <C width={size} height={size} class={c} />;
}
