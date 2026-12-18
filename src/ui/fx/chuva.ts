// Lógica pura da "chuva de moedas" (Gold voando até o saldo): quantas moedas, onde cada uma nasce e quando sai.
// Sem DOM: testável. O desenho está em ChuvaMoedas.ts.
import type { Ponto } from '../motion';

/** Quantas moedas voam para um ganho: poucas para pouco, até 10 para muito. */
export function quantasMoedas(qtd: number): number {
  if (!(qtd > 0)) return 0;
  return Math.max(3, Math.min(10, Math.round(Math.log2(qtd + 1) * 1.5)));
}

/** Espalha as moedas num leque ao redor da origem (determinístico: a mesma moeda nasce sempre no mesmo lugar). */
export function espalhar(i: number, n: number, raio = 46): Ponto {
  if (n <= 1) return { x: 0, y: 0 };
  const ang = (-Math.PI / 2) + (i / n) * Math.PI * 2 + (i % 2 ? 0.35 : 0);
  const r = raio * (0.55 + ((i * 37) % 45) / 100);
  return { x: Math.round(Math.cos(ang) * r), y: Math.round(Math.sin(ang) * r * 0.7) };
}

/** Atraso de saída de cada moeda (ms): o estouro abre o leque, depois elas partem uma atrás da outra. */
export function atrasoMoeda(i: number): number {
  return 220 + i * 70;
}

/** Quanto tempo o saldo fica parado esperando a primeira moeda chegar (com folga). */
export function tempoSegurar(duracaoVoo: number): number {
  return atrasoMoeda(0) + duracaoVoo;
}
