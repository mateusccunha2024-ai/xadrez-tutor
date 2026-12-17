// Textos do tutorial, na voz do Clever Hans. Só baixa quando um guia abre (e nos testes).
// Regras conferidas no código: server/src/ranking/liga.ts e pontos.ts, server/src/economia/{catalogo,skins}.ts,
// src/progress/{glicko,caminho,jornada}.ts, src/screens/aberturas, src/ui/premoveQueue.ts. Mudou a regra, mude o texto.
import type { GuiaId } from './logica';

export interface PassoGuia {
  titulo: string;
  texto: string;
  /** Seletores do elemento a destacar: vale o primeiro que estiver visível. Sem nenhum, o balão fica no centro. */
  alvos?: string[];
}
export interface Guia { passos: PassoGuia[] }

const aba = (href: string) => [`.bnav a[href="${href}"]`, `.sb a[href="${href}"]`, '.bnav button'];

export const GUIAS: Record<GuiaId, Guia> = {
  tour: { passos: [
    { titulo: 'Este é o Início', texto: 'Aqui você continua de onde parou, vê o puzzle do dia, suas missões e a Liga. Eu te mostro o resto em menos de um minuto.', alvos: ['.hn-topo'] },
    { titulo: 'Jogar', texto: 'Partida online, contra os bots ou presencial: duas pessoas no mesmo aparelho.', alvos: aba('#/play') },
    { titulo: 'Escola e Puzzles', texto: 'Em Treinar ficam a Escola, com lições e faixas como no caratê, e os Puzzles, para achar o melhor lance.', alvos: aba('#/train') },
    { titulo: 'Rankings e Liga', texto: 'Estudar e jogar dá pontos. Toda semana os melhores do seu grupo sobem de liga.', alvos: aba('#/rankings') },
    { titulo: 'Coleção e baús', texto: 'Os baús trazem tabuleiros, peças, fundos e roupas para mim. Eu aceito chapéus.', alvos: aba('#/colecao') },
    { titulo: 'Amigos e chat', texto: 'No Perfil você acha Amigos, o chat e as Configurações. Esqueceu algo? Toque no “?” das telas ou abra Configurações › Como funciona.', alvos: aba('#/profile') },
  ] },
  liga: { passos: [
    { titulo: 'Como ganhar pontos', texto: 'Lição da Escola: 10 (+5 sem errar). Prova aprovada: 15. Puzzle certo: 2. Exercício: 1. Vitória online ou contra bot: 5. Partida terminada: 1.' },
    { titulo: 'Bônus do dia', texto: 'O primeiro ponto de cada dia traz +5 na Liga. Precisa estar com a conta conectada para os pontos contarem.' },
    { titulo: 'Limite diário', texto: 'Contam até 300 puzzles por dia. Passou disso, pode continuar treinando, só não soma mais até amanhã. Eu aviso quando bater o limite.' },
    { titulo: 'Subir e cair', texto: 'São seis ligas: Peão, Cavalo, Bispo, Torre, Dama e Rei. No fim da semana os 7 primeiros do grupo sobem e os 5 últimos descem.' },
    { titulo: 'Sem sustos', texto: 'Ninguém cai do Peão, quem não jogou não cai e grupo com menos de 10 pessoas não rebaixa. Pontuar em 3 dias da semana pode render um escudo (1 por mês), que segura uma queda.' },
  ] },
  rating: { passos: [
    { titulo: 'O que é rating', texto: 'É um número que estima a sua força. Ganhar de alguém forte sobe mais; perder de alguém mais fraco desce mais. O cálculo se chama Glicko.' },
    { titulo: 'Um para cada ritmo', texto: 'Bullet, Blitz, Rápida e Diária têm ratings separados. Ir mal no Bullet não mexe na sua Rápida.' },
    { titulo: 'O “?” do lado', texto: 'Quer dizer provisório: ainda estou conhecendo o seu jogo, então o número muda bastante. Jogue mais e ele firma. Se você passar muito tempo sem jogar, o “?” pode voltar.' },
  ] },
  baus: { passos: [
    { titulo: 'Como ganhar baús', texto: 'Abrindo o baú do dia e vencendo partidas (a cada 3 vitórias), até 3 baús grátis por dia. A Liga também dá baú, e a cada 7 baús diários vem um Baú Real.' },
    { titulo: 'Cinco raridades', texto: 'Comum, Raro, Épico, Mítico e Lendário. O Baú Real tem chances melhores; o botão “Chances” mostra os números. Depois de 10 baús sem Épico ou melhor, o próximo garante um.' },
    { titulo: 'Item repetido', texto: 'Se vier algo que você já tem, ele fica como cópia extra na Coleção, e você pode desmanchar a cópia por Gold.' },
    { titulo: 'Nunca com dinheiro real', texto: 'Baú só se compra com Gold, a moeda que você ganha jogando. Fragmentos não abrem baú. E os itens são só visuais: ninguém joga melhor por ter um.' },
  ] },
  missoes: { passos: [
    { titulo: 'Missões', texto: 'Você recebe 3 missões por dia e 3 por semana, como resolver puzzles ou vencer uma partida. Cada uma paga Gold e XP.' },
    { titulo: 'XP e nível', texto: 'Lições, provas, puzzles e partidas dão XP, e o XP sobe o seu nível. Acertos seguidos fazem combo e rendem mais.' },
    { titulo: 'Sem maratona', texto: 'Existe um teto de XP por dia. Estudar um pouco todo dia ensina mais do que dez horas no domingo. Palavra de professor.' },
  ] },
  escola: { passos: [
    { titulo: 'As faixas', texto: 'São 8 faixas: Branca, Amarela, Laranja, Verde, Azul, Roxa, Marrom e Preta. Cada uma é um nível do currículo.' },
    { titulo: 'Lições e prova', texto: 'Faça as lições da sua faixa em ordem. Passando na prova, você libera a faixa seguinte.' },
    { titulo: 'Por onde começo?', texto: 'Pelo botão de continuar: ele leva direto à próxima lição. Errar faz parte, pode tentar de novo.' },
  ] },
  aberturas: { passos: [
    { titulo: 'Escolha uma abertura', texto: 'Abertura é o começo da partida. Procure uma, escolha a variante e treine em três modos.' },
    { titulo: 'Aprender', texto: 'Eu mostro cada lance e você acompanha no tabuleiro. Comece por aqui.' },
    { titulo: 'Bot perfeito', texto: 'Agora você joga de memória e o bot segue exatamente a linha. Se errar, ela volta para você revisar.' },
    { titulo: 'Bot variado', texto: 'O bot escolhe respostas diferentes da teoria, como um adversário de verdade. Quando a teoria acaba, a partida continua contra o computador.' },
  ] },
  premove: { passos: [
    { titulo: 'Pré-lance', texto: 'Na vez do adversário, você já pode mover a sua peça. O lance fica marcado e sai sozinho quando chegar a sua vez, se ainda for possível.' },
    { titulo: 'Fila de até 5', texto: 'Dá para preparar até 5 lances em sequência. Para cancelar, toque numa casa vazia (no PC, clique direito).' },
    { titulo: 'Ligar ou desligar', texto: 'Em Configurações › Estilo de jogo. Lá você também escolhe se o peão promove sempre para dama.' },
  ] },
  presencial: { passos: [
    { titulo: 'Modo presencial', texto: 'Para jogar com alguém do seu lado: em Jogar, escolha “Amigo no mesmo aparelho”. Vocês se revezam no mesmo tabuleiro.' },
    { titulo: 'É só pela diversão', texto: 'Essa partida não vale rating. Não precisa de internet nem de outra conta.' },
  ] },
};
