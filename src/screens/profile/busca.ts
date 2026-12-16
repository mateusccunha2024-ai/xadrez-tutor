// Seções da tela de Configurações e a busca no topo (texto puro, testável).
import type { NomeIcone } from '../../ui';

export const SECOES: { id: string; nome: string; desc: string; ic: NomeIcone; chaves: string }[] = [
  { id: 'tabuleiro', nome: 'Tabuleiro e peças', desc: 'Peças, casas, coordenadas', ic: 'knight', chaves: 'coordenadas último lance possíveis peças em 3d notação figuras aparência' },
  { id: 'jogo', nome: 'Estilo de jogo', desc: 'Sons e o que aparece na partida', ic: 'bolt', chaves: 'som lances rating títulos distintivos puzzle modo clássico' },
  { id: 'perfil', nome: 'Perfil', desc: 'Meta diária e seu nome', ic: 'people', chaves: 'meta diária minutos nome avatar apelido' },
  { id: 'interface', nome: 'Interface', desc: 'Cores, modo escuro e fundo', ic: 'settings', chaves: 'modo escuro claro tema cor fundo do app imagem sequência de dias' },
  { id: 'inicio', nome: 'Página inicial', desc: 'Quais cartões aparecem', ic: 'graduation', chaves: 'início cartões puzzle do dia aula liga missões semana jogar continuar' },
  { id: 'barra', nome: 'Barra de navegação', desc: 'Ordem e itens do Mais', ic: 'repeat', chaves: 'barra menu reordenar arrastar esconder mais abas' },
  { id: 'social', nome: 'Social', desc: 'Amigos, chat e figurinhas', ic: 'handshake', chaves: 'amigos chat desconhecidos figurinhas mensagens' },
  { id: 'professor', nome: 'Professor (Hans)', desc: 'Voz e comentários', ic: 'mic', chaves: 'clever hans voz comentários depois da partida' },
  { id: 'notif', nome: 'Notificações', desc: 'Avisos e lembrete diário', ic: 'bell', chaves: 'alertas avisos lances amizade popup mensagens vibrar vibração lembrete estatísticas' },
  { id: 'conta', nome: 'Conta', desc: 'Entrar e sincronizar', ic: 'diamond', chaves: 'conta login senha entrar sair' },
  { id: 'acesso', nome: 'Acessibilidade', desc: 'Letra, tamanho e animações', ic: 'book', chaves: 'tamanho da letra fonte layout animações contraste' },
  { id: 'ajuda', nome: 'Como funciona', desc: 'Guias do app e tutorial', ic: 'graduation', chaves: 'ajuda tutorial guia rever liga rating baús missões xp escola aberturas pré-lance presencial' },
  { id: 'premium', nome: 'Premium', desc: 'Recursos extras', ic: 'diamond', chaves: 'assinatura' },
  { id: 'backup', nome: 'Backup e dados', desc: 'Salvar e restaurar progresso', ic: 'book', chaves: 'backup restaurar exportar progresso' },
  { id: 'atualizacao', nome: 'Atualização e sobre', desc: 'Versão e novidades', ic: 'repeat', chaves: 'versão atualizar' },
];

const limpar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function buscarSecoes(q: string): typeof SECOES {
  const t = limpar(q);
  return t ? SECOES.filter((s) => limpar(`${s.nome} ${s.desc} ${s.chaves}`).includes(t)) : SECOES;
}

/** 'menu' (ou vazio/desconhecido) = lista de seções; no tablet/PC a lista fica sempre ao lado. 'geral' e 'som' eram os nomes antigos. */
export function secaoValida(s: string | undefined): string | null {
  const id = s === 'geral' ? 'interface' : s === 'som' ? 'jogo' : s;
  return SECOES.some((x) => x.id === id) ? (id as string) : null;
}
