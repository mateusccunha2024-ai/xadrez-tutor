import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { hangingPieces, type MoveReview, type TacticalFact } from '../analysis';
import { explainReview } from './explain';
import { corNome, descPeca, frase, oposta, rnd, sanPt } from './persona';
import type { CoachMessage, Opcao } from './types';

export type Etapa = 'ocioso' | 'pergunta' | 'dica' | 'revelado' | 'fim';

type Kind = 'ameaca' | 'melhor' | 'nenhuma';

const sq = (s: string): Square => s as Square;

/** Embaralha de forma determinística pela semente. */
function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(seed, i) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Máquina de estados: pergunta -> (dica) -> revelação. Determinística dada a semente. */
export class CoachDialog {
  private etapa: Etapa = 'ocioso';
  private review: MoveReview | null = null;
  private kind: Kind = 'nenhuma';
  private opcoes: (Opcao & { correta: boolean })[] = [];
  private erradas = new Set<string>();
  private pendente: TacticalFact | null = null;

  constructor(private readonly seed = 1) {}

  get estado(): Etapa {
    return this.etapa;
  }

  start(review: MoveReview): CoachMessage {
    this.review = review;
    this.erradas.clear();
    // Lance ótimo/bom: só elogio, sem pergunta.
    if (review.classificacao === 'otimo' || review.classificacao === 'bom') {
      this.kind = 'nenhuma';
      this.opcoes = [];
      this.pendente = null;
      this.etapa = 'fim';
      return { fala: frase(review.classificacao, this.seed), fim: true, tipo: 'elogio' };
    }
    this.opcoes = [];
    this.pendente = review.fatos.deixouPendurado[0] ?? null;
    if (this.pendente) {
      this.kind = 'ameaca';
      this.opcoes = this.opcoesAmeaca(review, this.pendente);
    } else if (review.bestMoveSan) {
      this.kind = 'melhor';
      this.opcoes = this.opcoesMelhor(review);
    } else {
      this.kind = 'nenhuma';
    }
    if (this.opcoes.length < 2) {
      this.kind = 'nenhuma';
      this.opcoes = [];
      this.etapa = 'revelado';
      return this.revelacao(undefined);
    }
    this.etapa = 'pergunta';
    return this.mensagemPergunta();
  }

  answer(optionId: string): CoachMessage {
    if (!this.review || (this.etapa !== 'pergunta' && this.etapa !== 'dica')) return this.atual();
    const op = this.opcoes.find((o) => o.id === optionId);
    if (!op || this.erradas.has(optionId)) return this.atual();
    if (op.correta) {
      this.etapa = 'revelado';
      return this.revelacao(true);
    }
    this.erradas.add(optionId);
    if (this.etapa === 'pergunta') {
      this.etapa = 'dica';
      return this.mensagemDica();
    }
    this.etapa = 'revelado';
    return this.revelacao(false);
  }

  next(): CoachMessage {
    switch (this.etapa) {
      case 'pergunta':
        this.etapa = 'dica';
        return this.mensagemDica();
      case 'dica':
        this.etapa = 'revelado';
        return this.revelacao(undefined);
      case 'revelado':
        this.etapa = 'fim';
        return { fala: frase('fechamento', this.seed), fim: true, tipo: 'elogio' };
      default:
        return this.atual();
    }
  }

  // ---------- geração de opções ----------

  private opcoesAmeaca(r: MoveReview, f: TacticalFact): (Opcao & { correta: boolean })[] {
    if (f.tipo !== 'pecaPendurada') return [];
    const chess = new Chess(r.fenAfter);
    const donos: Color = r.cor;
    const proprias: { casa: Square; tipo: PieceSymbol }[] = [];
    for (const row of chess.board())
      for (const p of row) if (p && p.color === donos && p.square !== f.casas[0]) proprias.push({ casa: p.square, tipo: p.type });
    // Distratores plausíveis: peças próprias reais que NÃO estão em perigo (menos valiosas primeiro não importa; determinístico).
    const emPerigo = new Set(hangingPieces(r.fenAfter, donos).map((h) => h.casas[0]));
    const seguras = proprias.filter((p) => !emPerigo.has(p.casa));
    const ordenadas = shuffle(seguras.sort((a, b) => a.casa.localeCompare(b.casa)), this.seed);
    const textos: { texto: string; correta: boolean }[] = [
      { texto: `Capturar ${descPeca(f.peca, f.casas[0], 'meu')}`, correta: true },
      ...ordenadas.slice(0, 2).map((p) => ({ texto: `Capturar ${descPeca(p.tipo, p.casa, 'meu')}`, correta: false })),
    ];
    if (textos.length < 3) textos.push({ texto: 'Nada: a posição está tranquila', correta: false });
    return this.rotular(textos);
  }

  private opcoesMelhor(r: MoveReview): (Opcao & { correta: boolean })[] {
    const chess = new Chess(r.fenBefore);
    const outros = chess
      .moves({ verbose: true })
      .filter((m) => m.san !== r.san && m.san !== r.bestMoveSan)
      .sort((a, b) => Number(!!b.captured || b.san.includes('+')) - Number(!!a.captured || a.san.includes('+')) || a.san.localeCompare(b.san));
    // Os 6 mais "plausíveis" (capturas/xeques primeiro), escolhidos pela semente.
    const pool = shuffle(outros.slice(0, 6), this.seed).slice(0, 2);
    const textos = [{ texto: sanPt(r.bestMoveSan as string), correta: true }, ...pool.map((m) => ({ texto: sanPt(m.san), correta: false }))];
    return this.rotular(textos);
  }

  private rotular(textos: { texto: string; correta: boolean }[]): (Opcao & { correta: boolean })[] {
    return shuffle(textos, this.seed + 17).map((t, i) => ({ id: `o${i + 1}`, texto: t.texto, correta: t.correta }));
  }

  // ---------- mensagens ----------

  private visiveis(): Opcao[] {
    return this.opcoes.filter((o) => !this.erradas.has(o.id)).map(({ id, texto }) => ({ id, texto }));
  }

  private mensagemPergunta(): CoachMessage {
    const r = this.review as MoveReview;
    const obs = frase('observar', this.seed);
    const fala =
      this.kind === 'ameaca'
        ? `${obs} Você jogou ${sanPt(r.san)}. O que as ${corNome(oposta(r.cor))} ameaçam depois desse lance?`
        : `${obs} Você jogou ${sanPt(r.san)}. Qual destes lances era melhor?`;
    return { fala, opcoes: this.visiveis(), tipo: 'pergunta' };
  }

  private mensagemDica(): CoachMessage {
    const r = this.review as MoveReview;
    const quase = frase('quase', this.seed);
    if (this.kind === 'ameaca' && this.pendente?.tipo === 'pecaPendurada') {
      const f = this.pendente;
      return {
        fala: `${quase} Procure uma peça sua que ninguém protege. As casas marcadas mostram quem a ataca.`,
        opcoes: this.visiveis(),
        destaque: [...f.atacantes],
        acertou: false,
        tipo: 'dica',
      };
    }
    const de = r.bestMoveUci?.slice(0, 2);
    return {
      fala: `${quase} O melhor lance sai da casa marcada. Pense no que ele ameaça.`,
      opcoes: this.visiveis(),
      destaque: de ? [sq(de)] : undefined,
      acertou: false,
      tipo: 'dica',
    };
  }

  private revelacao(acertou: boolean | undefined): CoachMessage {
    const r = this.review as MoveReview;
    const todas = explainReview(r, this.seed);
    const checagem = todas.find((m) => m.tipo === 'checagem')?.fala;
    const partes = todas.slice(1).filter((m) => m.tipo !== 'checagem');
    const abertura = acertou === true ? frase('acerto', this.seed) : frase('revela', this.seed);
    const msgs = partes.length ? partes : todas;
    const fala = [abertura, ...msgs.map((m) => m.fala)].join(' ');
    const setas = msgs.flatMap((m) => m.setas ?? []);
    const destaque = [...new Set(msgs.flatMap((m) => m.destaque ?? []))];
    return {
      fala,
      tipo: acertou === true ? 'acerto' : 'porque',
      ...(checagem ? { checagem } : {}),
      setas: setas.length ? setas : undefined,
      destaque: destaque.length ? destaque : undefined,
      ...(acertou === undefined ? {} : { acertou }),
    };
  }

  private atual(): CoachMessage {
    if (this.etapa === 'pergunta') return this.mensagemPergunta();
    if (this.etapa === 'dica') return this.mensagemDica();
    if (this.etapa === 'revelado') return this.revelacao(undefined);
    if (this.etapa === 'fim') return { fala: frase('fechamento', this.seed), fim: true, tipo: 'elogio' };
    return { fala: frase('saudacao', this.seed) };
  }
}
