// Títulos (99 de mérito + 4 exclusivos do ADM): ganhos com tarefas da Escola, puzzles, sequência de estudo, vitórias contra os bots/Stockfish e partidas online.
// O título equipado aparece para o adversário nas partidas online. Lógica pura: as estatísticas vêm de `statsTitulos`.
import { BOTS_LIGA } from '../bots/liga';

export type Raridade = 'comum' | 'raro' | 'epico' | 'lendario' | 'mitico';
export const RARIDADE_NOME: Record<Raridade, string> = { comum: 'Comum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário', mitico: 'Mítico' };

export interface StatsTitulos {
  /** Escola: provas aprovadas por nível (1..8) e quais tiraram 100. */
  provas: number[];
  provas100: number;
  licoes: number;
  mestre: number;
  dominadas: number;
  puzzles: number;
  streak: number;
  partidas: number;
  vitorias: number;
  empates: number;
  vitoriasPretas: number;
  /** Vitórias em até 20 lances. */
  vitoriasRapidas: number;
  melhorPrecisao: number;
  /** Chaves dos adversários já vencidos: sf1..sf8, bot-<id>, maia<rating>. */
  venceu: string[];
  onlinePartidas: number;
  onlineVitorias: number;
  ratingOnline: number;
  /** Quantos títulos já ganhou (para os títulos de coleção; calculado em `avaliarTitulos`). */
  titulos?: number;
}

export interface Titulo {
  id: string;
  nome: string;
  como: string;
  icone: string;
  raridade: Raridade;
  grupo: 'Escola' | 'Puzzles' | 'Sequência' | 'Computador' | 'Bots' | 'Online' | 'Estilo' | 'Coleção' | 'Loja' | 'ADM' | 'Bots';
  /** Progresso atual e meta. */
  prog: (s: StatsTitulos) => [number, number];
}

const n = (id: string, nome: string, como: string, icone: string, raridade: Raridade, grupo: Titulo['grupo'], prog: Titulo['prog']): Titulo => ({ id, nome, como, icone, raridade, grupo, prog });
const prova = (nivel: number) => (s: StatsTitulos): [number, number] => [s.provas.includes(nivel) ? 1 : 0, 1];
const venceu = (k: string) => (s: StatsTitulos): [number, number] => [s.venceu.includes(k) ? 1 : 0, 1];
const meta = (f: (s: StatsTitulos) => number, m: number) => (s: StatsTitulos): [number, number] => [f(s), m];

export const TITULOS: Titulo[] = [
  // ---- Escola: as provas de cada nível (o Rei e a Primeira Dama primeiro) ----
  n('rei', 'Rei', 'Passe na prova do nível Rei da Escola.', '♚', 'lendario', 'Escola', prova(6)),
  n('peao-de-ouro', 'Peão de Ouro', 'Passe na prova do nível Peão da Escola.', '♟', 'comum', 'Escola', prova(1)),
  n('cavaleiro-errante', 'Cavaleiro Errante', 'Passe na prova do nível Cavalo da Escola.', '♞', 'comum', 'Escola', prova(2)),
  n('bispo-de-ebano', 'Bispo de Ébano', 'Passe na prova do nível Bispo da Escola.', '♝', 'raro', 'Escola', prova(3)),
  n('guardiao-da-torre', 'Guardião da Torre', 'Passe na prova do nível Torre da Escola.', '♜', 'raro', 'Escola', prova(4)),
  n('mestre-da-escola', 'Mestre da Escola', 'Passe na prova do nível Mestre da Escola.', '★', 'lendario', 'Escola', prova(7)),
  n('grao-mestre', 'Grão-Mestre do Metchess', 'Passe na prova do nível Grande Mestre da Escola.', '♔', 'mitico', 'Escola', prova(8)),
  n('calouro', 'Calouro do Tabuleiro', 'Conclua 1 lição da Escola.', '📘', 'comum', 'Escola', meta((s) => s.licoes, 1)),
  n('aprendiz', 'Aprendiz Aplicado', 'Conclua 5 lições da Escola.', '📗', 'comum', 'Escola', meta((s) => s.licoes, 5)),
  n('estudante', 'Estudante de Xadrez', 'Conclua 10 lições da Escola.', '📙', 'comum', 'Escola', meta((s) => s.licoes, 10)),
  n('monitor', 'Monitor da Turma', 'Conclua 20 lições da Escola.', '🧑‍🏫', 'raro', 'Escola', meta((s) => s.licoes, 20)),
  n('professor-assistente', 'Professor Assistente', 'Conclua 40 lições da Escola.', '🎒', 'raro', 'Escola', meta((s) => s.licoes, 40)),
  n('catedratico', 'Catedrático', 'Conclua 60 lições da Escola.', '🏛', 'epico', 'Escola', meta((s) => s.licoes, 60)),
  n('reitor', 'Reitor das 64 Casas', 'Conclua 80 lições da Escola.', '🎓', 'lendario', 'Escola', meta((s) => s.licoes, 80)),
  n('leitor-dos-classicos', 'Leitor dos Clássicos', 'Jogue 1 partida do mestre na Escola.', '📜', 'comum', 'Escola', meta((s) => s.mestre, 1)),
  n('herdeiro-de-morphy', 'Herdeiro de Morphy', 'Jogue 3 partidas do mestre na Escola.', '🎩', 'raro', 'Escola', meta((s) => s.mestre, 3)),
  n('discipulo-dos-imortais', 'Discípulo dos Imortais', 'Jogue 5 partidas do mestre na Escola.', '🏺', 'epico', 'Escola', meta((s) => s.mestre, 5)),
  n('memoria-afiada', 'Memória Afiada', 'Domine 10 posições na revisão da Escola.', '🧠', 'comum', 'Escola', meta((s) => s.dominadas, 10)),
  n('arquivo-vivo', 'Arquivo Vivo', 'Domine 50 posições na revisão da Escola.', '🗂', 'raro', 'Escola', meta((s) => s.dominadas, 50)),
  n('enciclopedia', 'Enciclopédia Ambulante', 'Domine 100 posições na revisão da Escola.', '📚', 'epico', 'Escola', meta((s) => s.dominadas, 100)),
  n('biblioteca', 'Biblioteca de Alexandria', 'Domine 250 posições na revisão da Escola.', '🏰', 'lendario', 'Escola', meta((s) => s.dominadas, 250)),
  n('gabarito-perfeito', 'Gabarito Perfeito', 'Tire 100 em uma prova da Escola.', '💯', 'raro', 'Escola', meta((s) => s.provas100, 1)),
  n('nota-mil', 'Nota Mil', 'Tire 100 em 3 provas da Escola.', '🏅', 'epico', 'Escola', meta((s) => s.provas100, 3)),
  // ---- Puzzles ----
  n('primeiro-lampejo', 'Primeiro Lampejo', 'Resolva 1 puzzle.', '💡', 'comum', 'Puzzles', meta((s) => s.puzzles, 1)),
  n('cacador-de-taticas', 'Caçador de Táticas', 'Resolva 10 puzzles.', '🧩', 'comum', 'Puzzles', meta((s) => s.puzzles, 10)),
  n('faro-tatico', 'Faro Tático', 'Resolva 25 puzzles.', '🐾', 'comum', 'Puzzles', meta((s) => s.puzzles, 25)),
  n('olho-de-lince', 'Olho de Lince', 'Resolva 50 puzzles.', '👁', 'raro', 'Puzzles', meta((s) => s.puzzles, 50)),
  n('mente-afiada', 'Mente Afiada', 'Resolva 100 puzzles.', '🗡', 'raro', 'Puzzles', meta((s) => s.puzzles, 100)),
  n('calculadora-humana', 'Calculadora Humana', 'Resolva 250 puzzles.', '🧮', 'epico', 'Puzzles', meta((s) => s.puzzles, 250)),
  n('mestre-das-combinacoes', 'Mestre das Combinações', 'Resolva 500 puzzles.', '🎯', 'epico', 'Puzzles', meta((s) => s.puzzles, 500)),
  n('oraculo-tatico', 'Oráculo Tático', 'Resolva 1.000 puzzles.', '🔮', 'lendario', 'Puzzles', meta((s) => s.puzzles, 1000)),
  n('lenda-dos-enigmas', 'Lenda dos Enigmas', 'Resolva 2.000 puzzles.', '🌌', 'mitico', 'Puzzles', meta((s) => s.puzzles, 2000)),
  // ---- Sequência de estudo ----
  n('chama-acesa', 'Chama Acesa', 'Estude 3 dias seguidos.', '🔥', 'comum', 'Sequência', meta((s) => s.streak, 3)),
  n('semana-de-ferro', 'Semana de Ferro', 'Estude 7 dias seguidos.', '⚙', 'comum', 'Sequência', meta((s) => s.streak, 7)),
  n('quinzena-imparavel', 'Quinzena Imparável', 'Estude 14 dias seguidos.', '🚂', 'raro', 'Sequência', meta((s) => s.streak, 14)),
  n('mes-de-aco', 'Mês de Aço', 'Estude 30 dias seguidos.', '🛡', 'raro', 'Sequência', meta((s) => s.streak, 30)),
  n('disciplina-de-monge', 'Disciplina de Monge', 'Estude 60 dias seguidos.', '🧘', 'epico', 'Sequência', meta((s) => s.streak, 60)),
  n('centenario', 'Centenário', 'Estude 100 dias seguidos.', '💯', 'epico', 'Sequência', meta((s) => s.streak, 100)),
  n('inabalavel', 'Inabalável', 'Estude 200 dias seguidos.', '🗿', 'lendario', 'Sequência', meta((s) => s.streak, 200)),
  n('um-ano-sem-parar', 'Um Ano Sem Parar', 'Estude 365 dias seguidos.', '🌞', 'mitico', 'Sequência', meta((s) => s.streak, 365)),
  // ---- Partidas e vitórias contra o computador ----
  n('estreante', 'Estreante', 'Jogue 1 partida contra o computador.', '♙', 'comum', 'Computador', meta((s) => s.partidas, 1)),
  n('fregues-da-casa', 'Freguês da Casa', 'Jogue 10 partidas contra o computador.', '☕', 'comum', 'Computador', meta((s) => s.partidas, 10)),
  n('veterano', 'Veterano', 'Jogue 50 partidas contra o computador.', '🎖', 'raro', 'Computador', meta((s) => s.partidas, 50)),
  n('centuriao', 'Centurião', 'Jogue 100 partidas contra o computador.', '🏛', 'raro', 'Computador', meta((s) => s.partidas, 100)),
  n('maratonista', 'Maratonista', 'Jogue 250 partidas contra o computador.', '🏃', 'epico', 'Computador', meta((s) => s.partidas, 250)),
  n('incansavel', 'Incansável', 'Jogue 500 partidas contra o computador.', '♾', 'lendario', 'Computador', meta((s) => s.partidas, 500)),
  n('primeiro-xeque-mate', 'Primeiro Xeque-Mate', 'Vença o computador 1 vez.', '🏆', 'comum', 'Computador', meta((s) => s.vitorias, 1)),
  n('vencedor-nato', 'Vencedor Nato', 'Vença o computador 10 vezes.', '🥇', 'comum', 'Computador', meta((s) => s.vitorias, 10)),
  n('colecionador-de-vitorias', 'Colecionador de Vitórias', 'Vença o computador 25 vezes.', '🎁', 'raro', 'Computador', meta((s) => s.vitorias, 25)),
  n('conquistador', 'Conquistador', 'Vença o computador 50 vezes.', '🚩', 'raro', 'Computador', meta((s) => s.vitorias, 50)),
  n('invicto-de-ferro', 'Invicto de Ferro', 'Vença o computador 100 vezes.', '🦾', 'epico', 'Computador', meta((s) => s.vitorias, 100)),
  n('imperador-das-vitorias', 'Imperador das Vitórias', 'Vença o computador 250 vezes.', '👑', 'lendario', 'Computador', meta((s) => s.vitorias, 250)),
  // ---- Stockfish: um título por nível ----
  n('domador-de-maquinas', 'Domador de Máquinas', 'Vença o Computador nível 1 (Iniciante).', '🤖', 'comum', 'Computador', venceu('sf1')),
  n('quebra-circuitos', 'Quebra-Circuitos', 'Vença o Computador nível 2 (Fácil).', '🔌', 'comum', 'Computador', venceu('sf2')),
  n('hacker-do-tabuleiro', 'Hacker do Tabuleiro', 'Vença o Computador nível 3 (Médio).', '💻', 'raro', 'Computador', venceu('sf3')),
  n('desligador-de-robos', 'Desligador de Robôs', 'Vença o Computador nível 4 (Difícil).', '🔋', 'raro', 'Computador', venceu('sf4')),
  n('cacador-de-silicio', 'Caçador de Silício', 'Vença o Computador nível 5 (Forte).', '🧲', 'epico', 'Computador', venceu('sf5')),
  n('algoz-do-stockfish', 'Algoz do Stockfish', 'Vença o Stockfish Avançado (nível 6).', '⚔', 'epico', 'Computador', venceu('sf6')),
  n('exterminador-de-motores', 'Exterminador de Motores', 'Vença o Stockfish Expert (nível 7).', '☄', 'lendario', 'Computador', venceu('sf7')),
  n('rei-das-maquinas', 'Rei das Máquinas', 'Vença o Stockfish Máximo (nível 8).', '🌋', 'mitico', 'Computador', venceu('sf8')),
  // ---- Bots com personalidade e bots humanos ----
  n('baba-do-pipo', 'Babá do Pipo', 'Vença o bot Pipo.', '🐣', 'comum', 'Bots', venceu('bot-pipo')),
  n('quebra-escudos', 'Quebra-Escudos', 'Vença a bot Dora, a defensiva.', '🛡', 'comum', 'Bots', venceu('bot-dora')),
  n('domador-de-dinossauros', 'Domador de Dinossauros', 'Vença o bot Rex, o agressivo.', '🦖', 'raro', 'Bots', venceu('bot-rex')),
  n('navegador-estrategico', 'Navegador Estratégico', 'Vença a bot Lia, a posicional.', '🧭', 'raro', 'Bots', venceu('bot-lia')),
  n('mais-rapido-que-o-raio', 'Mais Rápido que o Raio', 'Vença o bot Nico, o tático.', '⚡', 'epico', 'Bots', venceu('bot-nico')),
  n('destronador', 'Destronador', 'Vença a bot Vera, a clássica.', '👑', 'lendario', 'Bots', venceu('bot-vera')),
  n('leitor-de-mentes', 'Leitor de Mentes', 'Vença o bot humano 1100.', '🧑', 'comum', 'Bots', venceu('maia1100')),
  n('psicologo-do-tabuleiro', 'Psicólogo do Tabuleiro', 'Vença o bot humano 1500.', '🧑‍⚕️', 'raro', 'Bots', venceu('maia1500')),
  n('vidente-do-xadrez', 'Vidente do Xadrez', 'Vença o bot humano 1900.', '🔭', 'epico', 'Bots', venceu('maia1900')),
  // ---- Online (partidas com pessoas) ----
  n('viajante-online', 'Viajante Online', 'Jogue 1 partida online.', '🌍', 'comum', 'Online', meta((s) => s.onlinePartidas, 1)),
  n('frequentador-da-arena', 'Frequentador da Arena', 'Jogue 10 partidas online.', '🎟', 'comum', 'Online', meta((s) => s.onlinePartidas, 10)),
  n('gladiador', 'Gladiador', 'Jogue 50 partidas online.', '🏟', 'raro', 'Online', meta((s) => s.onlinePartidas, 50)),
  n('habitante-da-arena', 'Habitante da Arena', 'Jogue 100 partidas online.', '🏘', 'epico', 'Online', meta((s) => s.onlinePartidas, 100)),
  n('primeira-conquista-online', 'Primeira Conquista Online', 'Vença 1 partida online.', '✨', 'comum', 'Online', meta((s) => s.onlineVitorias, 1)),
  n('desafiante', 'Desafiante', 'Vença 5 partidas online.', '🤺', 'comum', 'Online', meta((s) => s.onlineVitorias, 5)),
  n('duelista', 'Duelista', 'Vença 10 partidas online.', '⚔', 'raro', 'Online', meta((s) => s.onlineVitorias, 10)),
  n('campeao-da-arena', 'Campeão da Arena', 'Vença 25 partidas online.', '🏆', 'raro', 'Online', meta((s) => s.onlineVitorias, 25)),
  n('senhor-da-guerra', 'Senhor da Guerra', 'Vença 50 partidas online.', '🐉', 'epico', 'Online', meta((s) => s.onlineVitorias, 50)),
  n('conquistador-global', 'Conquistador Global', 'Vença 100 partidas online.', '🗺', 'lendario', 'Online', meta((s) => s.onlineVitorias, 100)),
  n('lenda-viva', 'Lenda Viva', 'Vença 250 partidas online.', '🌠', 'mitico', 'Online', meta((s) => s.onlineVitorias, 250)),
  n('estrela-em-ascensao', 'Estrela em Ascensão', 'Chegue a 1200 de rating online.', '⭐', 'comum', 'Online', meta((s) => s.ratingOnline, 1200)),
  n('tatico-de-elite', 'Tático de Elite', 'Chegue a 1400 de rating online.', '🎯', 'raro', 'Online', meta((s) => s.ratingOnline, 1400)),
  n('estrategista', 'Estrategista', 'Chegue a 1600 de rating online.', '♟', 'raro', 'Online', meta((s) => s.ratingOnline, 1600)),
  n('candidato-a-mestre', 'Candidato a Mestre', 'Chegue a 1800 de rating online.', '🎗', 'epico', 'Online', meta((s) => s.ratingOnline, 1800)),
  n('mestre-da-arena', 'Mestre da Arena', 'Chegue a 2000 de rating online.', '🏵', 'lendario', 'Online', meta((s) => s.ratingOnline, 2000)),
  n('tita-do-metchess', 'Titã do Metchess', 'Chegue a 2200 de rating online.', '🗻', 'mitico', 'Online', meta((s) => s.ratingOnline, 2200)),
  // ---- Estilo de jogo ----
  n('mao-firme', 'Mão Firme', 'Termine uma partida com 80% de precisão.', '✋', 'comum', 'Estilo', meta((s) => Math.round(s.melhorPrecisao), 80)),
  n('precisao-cirurgica', 'Precisão Cirúrgica', 'Termine uma partida com 90% de precisão.', '🔬', 'raro', 'Estilo', meta((s) => Math.round(s.melhorPrecisao), 90)),
  n('maquina-humana', 'Máquina Humana', 'Termine uma partida com 95% de precisão.', '🦿', 'epico', 'Estilo', meta((s) => Math.round(s.melhorPrecisao), 95)),
  n('lado-sombrio', 'Lado Sombrio', 'Vença 1 partida de pretas contra o computador.', '🌑', 'comum', 'Estilo', meta((s) => s.vitoriasPretas, 1)),
  n('mestre-das-pretas', 'Mestre das Pretas', 'Vença 10 partidas de pretas contra o computador.', '🖤', 'raro', 'Estilo', meta((s) => s.vitoriasPretas, 10)),
  n('eclipse', 'Eclipse', 'Vença 50 partidas de pretas contra o computador.', '🌘', 'epico', 'Estilo', meta((s) => s.vitoriasPretas, 50)),
  n('relampago', 'Relâmpago', 'Vença o computador em até 20 lances.', '🌩', 'raro', 'Estilo', meta((s) => s.vitoriasRapidas, 1)),
  n('furacao', 'Furacão', 'Vença o computador em até 20 lances 10 vezes.', '🌪', 'epico', 'Estilo', meta((s) => s.vitoriasRapidas, 10)),
  n('diplomata', 'Diplomata', 'Empate 1 partida contra o computador.', '🤝', 'comum', 'Estilo', meta((s) => s.empates, 1)),
  n('pacificador', 'Pacificador', 'Empate 10 partidas contra o computador.', '🕊', 'raro', 'Estilo', meta((s) => s.empates, 10)),
  // ---- Coleção de títulos ----
  n('colecionador', 'Colecionador', 'Ganhe 10 títulos.', '🗃', 'raro', 'Coleção', meta((s) => s.titulos ?? 0, 10)),
  n('galeria-de-trofeus', 'Galeria de Troféus', 'Ganhe 50 títulos.', '🏺', 'lendario', 'Coleção', meta((s) => s.titulos ?? 0, 50)),
  n('imperador-do-metchess', 'Imperador do Metchess', 'Ganhe todos os outros 98 títulos.', '🌟', 'mitico', 'Coleção', meta((s) => s.titulos ?? 0, 98)),
];

/**
 * Títulos de LOJA (grupo à parte): comprados com moedas, não contam nos 100 de mérito nem no Imperador.
 * O id do título é o próprio id do item no servidor (`titulo-...`); o preço oficial vem do servidor.
 */
export interface TituloLoja extends Titulo { preco: number }
const tl = (id: string, nome: string, icone: string, raridade: Raridade, preco: number): TituloLoja => ({ id, nome, como: 'Disponível na Loja.', icone, raridade, grupo: 'Loja', prog: () => [0, 1], preco });
export const TITULOS_LOJA: TituloLoja[] = [
  tl('titulo-estrategista', 'Estrategista', '♟', 'raro', 800),
  tl('titulo-gambito-de-ouro', 'Gambito de Ouro', '♞', 'epico', 900),
  tl('titulo-xeque-mate', 'Xeque-mate', '♚', 'epico', 1000),
];

/** Títulos EXCLUSIVOS: não se ganham jogando nem se compram; só a administração dá (aparecem para quem recebeu). */
const ta = (id: string, nome: string, icone: string): Titulo => ({ id, nome, como: 'Exclusivo: só a administração dá.', icone, raridade: 'mitico', grupo: 'ADM', prog: () => [0, 1] });
export const TITULOS_ADM: Titulo[] = [ta('primeira-dama', 'Primeira Dama', '♛'), ta('tirano', 'Tirano', '⚔'), ta('lucas-demolidor', 'Lucas Demolidor', 'bolt'), ta('destruidor-de-betas', 'Destruidor De Betas', 'flame')];

/** Liga de Bots: um título "Venceu Fulano" por bot (grupo à parte; não conta nos 99 de mérito). */
const RAR_FAIXA: Raridade[] = ['comum', 'comum', 'raro', 'raro', 'epico', 'epico', 'lendario', 'lendario', 'mitico', 'mitico'];
export const TITULOS_BOTS: Titulo[] = BOTS_LIGA.map((b, i) => ({
  id: `venceu-${b.id}`, nome: `Venceu ${b.nome}`, como: `Vença o bot ${b.nome} (${b.rating}) na Liga de Bots.`, icone: b.avatar,
  raridade: RAR_FAIXA[Math.floor(i / 10)], grupo: 'Bots', prog: venceu(`bot-${b.id}`),
}));

const POR_ID = new Map<string, Titulo>([...TITULOS, ...TITULOS_LOJA, ...TITULOS_ADM, ...TITULOS_BOTS].map((t) => [t.id, t]));
export const tituloPorId = (id: string | undefined | null): Titulo | undefined => (id ? POR_ID.get(id) : undefined);

export interface StatusTitulo { t: Titulo; atual: number; meta: number; ganho: boolean }

/** Avalia os 100 (os de coleção contam os outros já ganhos). */
export function avaliarTitulos(s: StatsTitulos): StatusTitulo[] {
  const colecao = (t: Titulo) => t.grupo === 'Coleção';
  const base = TITULOS.filter((t) => !colecao(t)).map((t) => { const [a, m] = t.prog(s); return { t, atual: Math.min(a, m), meta: m, ganho: a >= m }; });
  let ganhos = base.filter((x) => x.ganho).length;
  const extras: StatusTitulo[] = [];
  // em ordem de meta: o Colecionador conta para a Galeria, e os dois contam para o Imperador
  for (const t of TITULOS.filter(colecao).sort((x, y) => x.prog(s)[1] - y.prog(s)[1])) {
    const [a, m] = t.prog({ ...s, titulos: ganhos });
    const st = { t, atual: Math.min(a, m), meta: m, ganho: a >= m };
    extras.push(st);
    if (st.ganho) ganhos++;
  }
  const todos = [...base, ...extras];
  return TITULOS.map((t) => todos.find((x) => x.t.id === t.id)!);
}

// ---- guardado no aparelho: título equipado e títulos já vistos (para o aviso "Novo título") ----
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const EQUIP_KEY = 'xt.titulo';
const VISTOS_KEY = 'xt.titulos.vistos';
export function lerEquipado(s: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): string | null {
  try { const v = s?.getItem(EQUIP_KEY) ?? null; return v && POR_ID.has(v) ? v : null; } catch { return null; }
}
export function salvarEquipado(id: string | null, s: KV | null = typeof localStorage === 'undefined' ? null : localStorage): void {
  try { if (id) s?.setItem(EQUIP_KEY, id); else (s as Storage | null)?.removeItem?.(EQUIP_KEY); } catch { /* sem storage */ }
}
/** Títulos ganhos que ainda não foram avisados (marca como vistos). Na 1ª vez só marca, sem avisar tudo de uma vez. */
export function novosTitulos(status: StatusTitulo[], s: KV | null = typeof localStorage === 'undefined' ? null : localStorage): Titulo[] {
  const ganhos = status.filter((x) => x.ganho).map((x) => x.t.id);
  let vistos: string[] | null = null;
  try { const v = JSON.parse(s?.getItem(VISTOS_KEY) ?? 'null'); vistos = Array.isArray(v) ? v : null; } catch { vistos = null; }
  try { s?.setItem(VISTOS_KEY, JSON.stringify(ganhos)); } catch { /* sem storage */ }
  if (!vistos) return [];
  const set = new Set(vistos);
  return ganhos.filter((id) => !set.has(id)).map((id) => POR_ID.get(id)!);
}
