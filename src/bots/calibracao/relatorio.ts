// Relatório em Markdown dos resultados da calibração. Lógica pura (quem grava o arquivo é o script).
import type { Agregado, ResumoBot } from './torneio';

export interface MetaRelatorio {
  titulo: string;
  data: string;
  semente: number;
  jogosPorPar: number;
  vizinhos: number;
  profundidadeRef: number;
  motor: string;
  observacoes?: string[];
}

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const n0 = (x: number): string => String(Math.round(x));
const sinal = (x: number): string => `${x >= 0 ? '+' : ''}${Math.round(x)}`;

export function tabelaBots(bots: readonly ResumoBot[]): string {
  const l = ['| Bot | Anunciado | Elo relativo | IC 95% | Desvio | V/E/D | Pontos | Perda média (cp) | Erros graves | Penduradas/partida | Ilegais |', '|---|---:|---:|---|---:|---|---:|---:|---:|---:|---:|'];
  for (const b of [...bots].sort((x, y) => x.anunciado - y.anunciado || x.id.localeCompare(y.id)))
    l.push(`| ${b.nome} | ${b.anunciado} | ${n0(b.elo)} | ${n0(b.elo - 1.96 * b.erro)}–${n0(b.elo + 1.96 * b.erro)} | ${sinal(b.desvio)} | ${b.vitorias}/${b.empates}/${b.derrotas} | ${pct(b.pontuacao)} | ${b.perdaMedia.toFixed(0)} | ${pct(b.pctGraves)} | ${b.penduradasPorPartida.toFixed(2)} | ${b.ilegais} |`);
  return l.join('\n');
}

export function gerarRelatorio(meta: MetaRelatorio, ag: Agregado): string {
  const nome = new Map(ag.bots.map((b) => [b.id, b.nome]));
  const ilegais = ag.bots.reduce((s, b) => s + b.ilegais, 0);
  const brancas = ag.brancas.jogos ? ag.brancas.pontos / ag.brancas.jogos : 0;
  const L: string[] = [];
  L.push(`# ${meta.titulo}`, '');
  L.push(`Gerado em ${meta.data}. Semente ${meta.semente}; ${ag.partidas} partidas (${meta.jogosPorPar} por par, cada bot contra os ${meta.vizinhos} seguintes na ordem do rating anunciado); motor ${meta.motor}; referência de qualidade em profundidade ${meta.profundidadeRef}.`, '');
  L.push('> **Como ler.** O "Elo relativo" vem só destas partidas entre os próprios bots e foi deslocado para ter a mesma média dos ratings anunciados. Ele diz quem é mais forte que quem e por quanto; **não é rating oficial** nem equivale a Elo de jogadores humanos. Com poucas partidas por par o erro é grande (coluna IC 95%): só diferenças bem maiores que isso são confiáveis. Repita com mais partidas antes de mudar qualquer rating exibido.', '');
  L.push('## Resultado por bot', '', tabelaBots(ag.bots), '');
  L.push('Desvio = Elo relativo − rating anunciado. Erro grave = lance que perde ≥ 300 cp segundo o motor de referência; "penduradas" = lances que deixaram uma peça nova atacada sem defesa ou por peça menor.', '');

  L.push('## Níveis vizinhos', '', 'O bot mais forte (pelo anunciado) vence o vizinho de baixo com folga? "Sim" = limite inferior do intervalo de 95% acima de 50%.', '');
  L.push('| Mais fraco | Mais forte | Partidas | Pontos do mais forte | IC 95% | Diferença (Elo) | Distingue? |', '|---|---|---:|---:|---|---:|---|');
  for (const a of ag.adjacentes) L.push(`| ${nome.get(a.menor)} | ${nome.get(a.maior)} | ${a.jogos} | ${pct(a.pontosDoMaior)} | ${pct(a.ic95[0])}–${pct(a.ic95[1])} | ${sinal(a.diffElo)} | ${a.jogos === 0 ? '—' : a.distingue ? 'sim' : 'não'} |`);
  L.push('');

  const inv = ag.pares.filter((x) => x.inversao), ind = ag.pares.filter((x) => x.indistinguivel);
  L.push('## Inconsistências entre pares (todos contra todos)', '', `Pares com amostra: ${ag.pares.length}. Inversões (o de rating menor vence com folga, IC 95%): **${inv.length}**. Pares ≥ 200 pontos distantes e sem diferença estatística (≥ 20 partidas): **${ind.length}**.`, '');
  if (inv.length || ind.length) {
    L.push('| Tipo | Menor | Maior | Partidas | Pontos do maior | IC 95% |', '|---|---|---|---:|---:|---|');
    for (const x of [...inv.map((v) => ['inversão', v] as const), ...ind.map((v) => ['indistinguível', v] as const)]) L.push(`| ${x[0]} | ${nome.get(x[1].menor)} | ${nome.get(x[1].maior)} | ${x[1].jogos} | ${pct(x[1].pontosDoMaior)} | ${pct(x[1].ic95[0])}–${pct(x[1].ic95[1])} |`);
    L.push('');
  }
  L.push('## Efeito da abertura', '', 'Pontos das brancas por abertura (as aberturas são sorteadas igualmente e as cores alternam; desvios grandes apontam abertura que favorece um lado).', '', '| Abertura | Partidas | Pontos das brancas | IC 95% |', '|---|---:|---:|---|');
  for (const a of ag.aberturas) L.push(`| ${a.abertura} | ${a.jogos} | ${pct(a.pontosBrancas)} | ${pct(a.ic95[0])}–${pct(a.ic95[1])} |`);
  L.push('', `Tempo total de escolha de lances: ${(ag.msTotal / 3600000).toFixed(2)} h de CPU neste ambiente. Tempo médio por lance (ms): ${[...ag.bots].sort((x, y) => x.anunciado - y.anunciado).map((b) => `${b.nome} ${b.msPorLance.toFixed(0)}`).join('; ')}.`, '');
  L.push('## Por fase da partida', '', 'Perda média (cp) por lance e % de erros graves em cada fase.', '');
  L.push('| Bot | Abertura | Meio-jogo | Final |', '|---|---|---|---|');
  for (const b of [...ag.bots].sort((x, y) => x.anunciado - y.anunciado)) L.push(`| ${b.nome} | ${b.porFase.abertura.perdaMedia.toFixed(0)} (${pct(b.porFase.abertura.pctGraves)}) | ${b.porFase.meio.perdaMedia.toFixed(0)} (${pct(b.porFase.meio.pctGraves)}) | ${b.porFase.final.perdaMedia.toFixed(0)} (${pct(b.porFase.final.pctGraves)}) |`);
  L.push('');

  L.push('## Brancas e pretas', '', `No total as brancas fizeram ${pct(brancas)} dos pontos em ${ag.brancas.jogos} partidas (vantagem normal do xadrez: ~52–55%).`, '');
  L.push('| Bot | Com brancas | Com pretas |', '|---|---:|---:|');
  for (const b of [...ag.bots].sort((x, y) => x.anunciado - y.anunciado)) L.push(`| ${b.nome} | ${b.comBrancas.jogos ? pct(b.comBrancas.pontos / b.comBrancas.jogos) : '—'} (${b.comBrancas.jogos}) | ${b.comPretas.jogos ? pct(b.comPretas.pontos / b.comPretas.jogos) : '—'} (${b.comPretas.jogos}) |`);
  L.push('');

  L.push('## Integridade', '', `- Lances ilegais devolvidos pelos bots: **${ilegais}** (cada um foi trocado pelo primeiro lance legal para a partida continuar).`, `- Términos: ${Object.entries(ag.motivos).map(([k, v]) => `${k} ${v}`).join(', ')}.`, `- Média de ${(ag.plies / Math.max(1, ag.partidas)).toFixed(0)} meios-lances por partida.`, '');
  if (meta.observacoes?.length) L.push('## Observações', '', ...meta.observacoes.map((o) => `- ${o}`), '');
  return L.join('\n');
}
