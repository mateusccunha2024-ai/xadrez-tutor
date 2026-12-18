import { COLECOES, type SlotHist } from './historia';

/**
 * Baús de skins: catálogo, chances e preços. PURO: o servidor sorteia com estes dados e o app
 * mostra os mesmos números (botão "Chances"). O id é o do inventário da conta.
 */
export const RARIDADES_SKIN = ['comum', 'raro', 'epico', 'mitico', 'lendario'] as const;
export type RaridadeSkin = (typeof RARIDADES_SKIN)[number];
export const NOME_RARIDADE: Record<RaridadeSkin, string> = { comum: 'Comum', raro: 'Raro', epico: 'Épico', mitico: 'Mítico', lendario: 'Lendário' };
/** Moedas quando o item sorteado já é da conta. */
export const MOEDAS_REPETIDO: Record<RaridadeSkin, number> = { comum: 20, raro: 50, epico: 120, mitico: 300, lendario: 800 };

/** Do mais simples ao mais raro. A ordem é a da tela. */
export const TIPOS_BAU = ['madeira', 'prata', 'real', 'mestre'] as const;
export type TipoBau = (typeof TIPOS_BAU)[number];
export const ehTipoBau = (v: unknown): v is TipoBau => typeof v === 'string' && (TIPOS_BAU as readonly string[]).includes(v);
/** Chances em décimos de por cento (somam 1000). `preco` só se paga com moedas GANHAS no jogo. */
export const BAUS: Record<TipoBau, { nome: string; preco: number; chances: Record<RaridadeSkin, number> }> = {
  madeira: { nome: 'Baú de Madeira', preco: 150, chances: { comum: 700, raro: 220, epico: 65, mitico: 12, lendario: 3 } },
  prata: { nome: 'Baú de Prata', preco: 250, chances: { comum: 550, raro: 300, epico: 120, mitico: 25, lendario: 5 } },
  real: { nome: 'Baú Real', preco: 400, chances: { comum: 400, raro: 350, epico: 180, mitico: 55, lendario: 15 } },
  mestre: { nome: 'Baú do Grande Mestre', preco: 1000, chances: { comum: 0, raro: 350, epico: 420, mitico: 170, lendario: 60 } },
};
/** Depois de tantos baús seguidos sem Épico ou melhor, o próximo garante um. */
/** Baús por vez num presente da administração. */
export const MAX_PRESENTE = 10;
export const GARANTIA_EPICO = 10;
/** Baús grátis por dia (baú diário, vitórias e missões do dia). Semanais e Liga não contam. */
export const LIMITE_GRATIS_DIA = 3;
export const VITORIAS_POR_BAU = 3;
/** A cada tantos baús diários abertos (não precisa ser seguido) vem um Baú Real. */
export const DIAS_POR_BAU_REAL = 7;

export type TipoSkin = 'tabuleiro' | 'pecas' | 'fundo' | 'hans';
export interface Skin { id: string; tipo: TipoSkin; ref: string; nome: string; r: RaridadeSkin; /** Coleção histórica (ausente = originais). */ col?: string; slot?: SlotHist; saiba?: string }

const R: Record<string, RaridadeSkin> = { c: 'comum', r: 'raro', e: 'epico', m: 'mitico', l: 'lendario' };
const grupo = (tipo: TipoSkin, prefixo: string, itens: string): Skin[] =>
  itens.split(';').map((s) => s.trim().split(':')).map(([ref, r, nome]) => ({ id: `${prefixo}${ref}`, tipo, ref, nome, r: R[r] }));

/** Itens das coleções históricas. `bx-` mantém a regra do app para liberar tabuleiro/peças/fundo pelo inventário. */
const HISTORICOS: Skin[] = COLECOES.flatMap((c) => {
  const item = (tipo: TipoSkin, prefixo: string, ref: string, r: string, nome: string, saiba: string, slot?: SlotHist): Skin =>
    ({ id: `${prefixo}${ref}`, tipo, ref, nome, r: R[r], col: c.id, saiba, ...(slot ? { slot } : {}) });
  return [
    ...c.tabuleiros.map((x) => item('tabuleiro', 'tab-', `bx-${c.id}-${x[0]}`, x[1], x[2], x[7])),
    ...c.pecas.map((x) => item('pecas', 'pecas-', `bx-${c.id}-${x[0]}`, x[1], x[2], x[9])),
    ...c.fundos.map((x) => item('fundo', 'fundo-', `bx-${c.id}-${x[0]}`, x[1], x[2], x[8])),
    ...c.molduras.map((x) => item('hans', 'skin-', `mold-${c.id}-${x[0]}`, x[1], x[2], x[6])),
    ...c.hans.map((x) => item('hans', 'acc-', `${c.id}-${x[0]}`, x[1], x[2], x[7], x[3])),
  ];
});

export const SKINS: Skin[] = [
  ...grupo('tabuleiro', 'tab-', `bx-menta:c:Menta; bx-pessego:c:Pêssego; bx-oliva:c:Oliveira; bx-jeans:c:Jeans; bx-cafe:c:Café com leite; bx-lavanda:c:Lavanda;
    bx-xadrez:r:Toalha xadrez; bx-ondas:r:Ondas; bx-pontilhado:r:Pontilhado; bx-circuito:r:Circuito;
    bx-vitral:e:Vitral; bx-favo:e:Favo de mel; bx-aurora:m:Aurora boreal; bx-ouro-vivo:l:Ouro vivo`),
  ...grupo('pecas', 'pecas-', `bx-argila:c:Argila; bx-oceano:c:Maré; bx-bosque:c:Bosque; bx-ameixa:c:Ameixa;
    bx-cobre:r:Cobre; bx-gelo:r:Gelo polar; bx-doce:r:Algodão-doce;
    bx-lava:e:Lava; bx-ametista:e:Ametista; bx-esmeralda:e:Esmeralda; bx-prisma:m:Prisma; bx-solar:l:Solar`),
  ...grupo('fundo', 'fundo-', `bx-colinas:c:Colinas; bx-pastilhas:c:Pastilhas; bx-ziguezague:c:Zigue-zague; bx-dunas:c:Dunas; bx-confete:c:Confete;
    bx-chuva:r:Noite de chuva; bx-coral:r:Recife; bx-montanhas:r:Montanhas; bx-nebulosa:e:Nebulosa; bx-auroras:m:Céu de auroras`),
  ...grupo('hans', 'acc-', `bone:c:Boné; redondos:c:Óculos redondos; lenco:c:Lenço; bigode:r:Bigode; louros:e:Coroa de louros; viseira:e:Viseira futurista; manto:m:Manto real`),
  ...grupo('hans', 'skin-', `mold-madeira:c:Moldura de madeira; mold-xadrez:c:Moldura xadrez; mold-prata:r:Moldura de prata; mold-chamas:e:Moldura de chamas; mold-real:l:Moldura do Rei;
    fx-estrelas:r:Efeito estrelas; fx-folhas:r:Efeito folhas; fx-raios:e:Efeito faíscas; fx-galaxia:m:Efeito galáxia`),
  ...HISTORICOS,
];
/** Prêmio de coleção completa (uma Moldura de Mestre por coleção histórica). Não sai de baú, vitrine, forja nem Trilha. */
export const exclusivoDe = (col: string) => `skin-mold-${col}-mestre`;
export const EXCLUSIVOS: Skin[] = COLECOES.map((c) => ({
  id: exclusivoDe(c.id), tipo: 'hans' as const, ref: `mold-${c.id}-mestre`, nome: 'Moldura de Mestre', r: 'lendario' as const, col: c.id,
  saiba: `Prêmio de quem completou a coleção ${c.nome}. Não sai de baú nem vai para o Leilão.`,
}));
export const skinPorId = (id: string): Skin | undefined => SKINS.find((s) => s.id === id) ?? EXCLUSIVOS.find((s) => s.id === id);
