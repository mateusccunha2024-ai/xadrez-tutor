import { Chess, type Color, type Square } from 'chess.js';
import { hangingPieces, materialBalance, mateThreat, type MoveReview, type TacticalFact } from '../analysis';
import { CHECAGENS, corNome, descPeca, PECAS, PORQUES, REGRAS, frase, listar, oposta, pick, sanPt, type Dono, type Tema } from './persona';
import type { CoachMessage, Seta, TipoFala } from './types';

export interface FactCtx {
  /** Lado do aluno ("seu cavalo" = peça deste lado). */
  aluno: Color;
  /** 'posicao' fala no presente; 'melhor' fala no passado ("o melhor lance fazia..."). */
  modo?: 'posicao' | 'melhor';
  /** Quem executa garfo/mate (padrão: o aluno). */
  agente?: Color;
  seed?: number;
}

const dono = (peca: Color, aluno: Color): Dono => (peca === aluno ? 'meu' : 'adv');

/** Fala + visual de um fato tático. Só cita lances presentes no próprio fato. */
export function explainFact(f: TacticalFact, ctx: FactCtx): CoachMessage {
  const past = ctx.modo === 'melhor';
  const agente = ctx.agente ?? ctx.aluno;
  switch (f.tipo) {
    case 'pecaPendurada': {
      const quem = descPeca(f.peca, f.casas[0], dono(f.cor, ctx.aluno));
      const cap = quem.charAt(0).toUpperCase() + quem.slice(1);
      const o = PECAS[f.peca].fem ? 'a' : 'o';
      const setas: Seta[] = f.atacantes.slice(0, 2).map((a) => ({ de: a, para: f.casas[0], cor: 'vermelho' }));
      const fala =
        f.motivo === 'sem-defesa'
          ? `${cap} ${past ? 'estava' : 'está'} atacad${o} e sem defesa.`
          : `${cap} ${past ? 'estava' : 'está'} atacad${o} por uma peça de menor valor.`;
      return { fala, setas, destaque: [f.casas[0], ...f.atacantes.slice(0, 2)] };
    }
    case 'captura': {
      const quem = descPeca(f.peca, f.casas[0], dono(f.cor, ctx.aluno));
      const fala = `${past ? 'Dava para capturar' : 'Dá para capturar'} ${quem}.`;
      return {
        fala,
        setas: f.atacantes.slice(0, 1).map((a) => ({ de: a, para: f.casas[0], cor: 'verde' as const })),
        destaque: [f.casas[0], ...f.atacantes.slice(0, 1)],
      };
    }
    case 'garfo': {
      const alvos = f.alvos.map((a) => descPeca(a.peca, a.casa));
      const sujeito = descPeca(f.peca, f.casas[0], dono(agente, ctx.aluno));
      const fala = past
        ? `${sanPt(f.lance)} fazia um garfo: ${sujeito} atacava ${listar(alvos)} ao mesmo tempo.`
        : `${sanPt(f.lance)} faz um garfo: ${sujeito} ataca ${listar(alvos)} ao mesmo tempo.`;
      return {
        fala,
        setas: f.alvos.map((a) => ({ de: f.casas[0], para: a.casa, cor: 'amarelo' as const })),
        destaque: f.casas,
      };
    }
    case 'cravada': {
      const cravada = descPeca(f.peca, f.casas[1], dono(f.cor, ctx.aluno));
      const alvo = f.absoluta ? 'o rei' : `${descPeca(f.alvo, f.casas[2])}`;
      const fala = f.absoluta
        ? `${cravada.charAt(0).toUpperCase()}${cravada.slice(1)} está cravad${PECAS[f.peca].fem ? 'a' : 'o'} contra o rei e não pode sair.`
        : `${cravada.charAt(0).toUpperCase()}${cravada.slice(1)} está cravad${PECAS[f.peca].fem ? 'a' : 'o'}: se sair, ${alvo} fica exposto.`;
      return { fala, setas: [{ de: f.casas[0], para: f.casas[2], cor: 'amarelo' }], destaque: [f.casas[1]] };
    }
    case 'mateEm1': {
      const quem = descPeca(f.peca, f.casas[0], dono(agente, ctx.aluno));
      const fala = past
        ? `Havia mate em 1: ${sanPt(f.lance)}. ${quem.charAt(0).toUpperCase()}${quem.slice(1)} dava o mate.`
        : `Tem mate em 1: ${sanPt(f.lance)}. ${quem.charAt(0).toUpperCase()}${quem.slice(1)} dá o mate.`;
      return { fala, setas: [{ de: f.casas[0], para: f.casas[1], cor: 'verde' }], destaque: [f.casas[1]] };
    }
    case 'material': {
      if (f.saldo === 0) return { fala: 'O material está igual dos dois lados.' };
      const lider: Color = f.saldo > 0 ? 'w' : 'b';
      const pts = Math.abs(f.saldo);
      const quem = lider === ctx.aluno ? 'Você está' : `As ${corNome(lider)} estão`;
      return { fala: `${quem} ${pts} ponto${pts > 1 ? 's' : ''} à frente em material.` };
    }
  }
}

const CLASSE_FRASE = {
  brilhante: 'otimo',
  otimo: 'otimo',
  bom: 'bom',
  imprecisao: 'imprecisao',
  erro: 'erro',
  capivarada: 'capivarada',
} as const;

function uciToSetas(uci: string, cor: Seta['cor']): Seta[] {
  return [{ de: uci.slice(0, 2) as Square, para: uci.slice(2, 4) as Square, cor }];
}

const TIPO_CLASSE: Record<MoveReview['classificacao'], TipoFala> = {
  brilhante: 'elogio',
  otimo: 'elogio',
  bom: 'elogio',
  imprecisao: 'observar',
  erro: 'erro',
  capivarada: 'erro',
};

/** Tema principal do lance: define porquê, regra e mini-checagem. */
export function temaDoReview(r: MoveReview): Tema {
  const sinal = r.cor === 'w' ? 1 : -1;
  if (r.mateBefore !== null && sinal * r.mateBefore > 0) return 'mate';
  if (r.fatos.deixouPendurado.length) return 'pendurada';
  const g = r.fatos.melhorLanceGanhava;
  if (g.some((f) => f.tipo === 'mateEm1')) return 'mate';
  if (g.some((f) => f.tipo === 'garfo')) return 'garfo';
  if (g.some((f) => f.tipo === 'cravada')) return 'cravada';
  if (g.some((f) => f.tipo === 'captura')) return 'captura';
  return 'generico';
}

/** Porquê (consequência), regra para levar e mini-checagem de um tema. */
export function fechoDidatico(tema: Tema): CoachMessage[] {
  return [
    { fala: PORQUES[tema], tipo: 'porque' },
    { fala: `${frase('regraIntro')} ${REGRAS[tema]}`, tipo: 'regra' },
    { fala: `${frase('checagemIntro')} ${CHECAGENS[tema]}`, tipo: 'checagem' },
  ];
}

/**
 * Explica um lance revisado seguindo o roteiro: observar (classificação e fatos) → porquê → regra → mini-checagem.
 * Lance ótimo/bom: só o elogio.
 */
export function explainReview(r: MoveReview, seed = 0): CoachMessage[] {
  const aluno = r.cor;
  const out: CoachMessage[] = [];
  out.push({ fala: `${frase(CLASSE_FRASE[r.classificacao], seed)} (${sanPt(r.san)})`, tipo: TIPO_CLASSE[r.classificacao] });
  if (r.classificacao === 'brilhante' || r.classificacao === 'otimo' || r.classificacao === 'bom') return out;

  const sinal = r.cor === 'w' ? 1 : -1;
  if (r.mateBefore !== null && sinal * r.mateBefore > 0 && r.bestMoveSan) {
    out.push({
      fala: `Você tinha mate forçado. O lance era ${sanPt(r.bestMoveSan)}.`,
      setas: r.bestMoveUci ? uciToSetas(r.bestMoveUci, 'verde') : undefined,
      tipo: 'observar',
    });
  }
  for (const f of r.fatos.deixouPendurado.slice(0, 2)) {
    const m = explainFact(f, { aluno, seed });
    out.push({ ...m, fala: `Depois de ${sanPt(r.san)}: ${m.fala.charAt(0).toLowerCase()}${m.fala.slice(1)}`, tipo: 'observar' });
  }
  if (r.bestMoveSan) {
    const ganhos = r.fatos.melhorLanceGanhava;
    out.push({
      fala: `O melhor era ${sanPt(r.bestMoveSan)}.`,
      setas: r.bestMoveUci ? uciToSetas(r.bestMoveUci, 'verde') : undefined,
      destaque: r.bestMoveUci ? [r.bestMoveUci.slice(0, 2) as Square, r.bestMoveUci.slice(2, 4) as Square] : undefined,
      tipo: 'observar',
    });
    for (const f of ganhos.slice(0, 2)) {
      out.push({ ...explainFact(f, { aluno, modo: 'melhor', seed }), tipo: 'observar' });
    }
  }
  out.push(...fechoDidatico(temaDoReview(r)));
  return out;
}

/** Fatos de uma posição (sem lance): mate em 1, peças soltas, material. */
export function explainPosition(fen: string, aluno?: Color, seed = 0): CoachMessage[] {
  const turno = new Chess(fen).turn();
  const eu = aluno ?? turno;
  const out: CoachMessage[] = [];
  const mates = mateThreat(fen);
  if (mates.length && turno === eu) out.push(explainFact(mates[0], { aluno: eu, agente: turno, seed }));
  for (const f of hangingPieces(fen, eu).slice(0, 2)) out.push(explainFact(f, { aluno: eu, seed }));
  for (const f of hangingPieces(fen, oposta(eu)).slice(0, 2)) out.push(explainFact(f, { aluno: eu, seed }));
  out.push(explainFact(materialBalance(fen), { aluno: eu, seed }));
  return out.length ? out : [{ fala: pick(['Posição tranquila. Sem nada urgente.'], seed) }];
}
