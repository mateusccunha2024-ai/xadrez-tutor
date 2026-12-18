import { describe, expect, it } from 'vitest';
import { analisarCor } from '../src/online/fair';
import { GameCore, novoEstado, type Cor, type GameState, type Hooks } from '../src/online/game-core';
import { atualizar, C, esperado, faixaFila, glicko, INICIAL, PERIODO_MS, previsao, rdComTempo, RD_MIN } from '../src/online/glicko';
import type { Ritmo } from '../src/online/protocol';
import { DIA_MS, TEMPO } from '../src/online/config';
import { ehDiaria, grupoDoRitmo, poolDoRitmo, RITMOS } from '../src/online/protocol';
import { chaveApelido, idDaConta, ofensivo, validarApelido } from '../src/online/nick';

describe('Glicko (Glicko-1)', () => {
  it('reproduz o exemplo numérico do artigo de Glickman (1500/200 → 1464/151,4)', () => {
    const r = glicko({ rating: 1500, rd: 200 }, [
      { rating: 1400, rd: 30, score: 1 },
      { rating: 1550, rd: 100, score: 0 },
      { rating: 1700, rd: 300, score: 0 },
    ]);
    expect(Math.round(r.rating)).toBe(1464);
    expect(r.rd).toBeCloseTo(151.4, 1);
  });
  it('c do artigo: RD 50 volta a 350 em 100 períodos; o RD sobe com o tempo sem jogar e tem teto', () => {
    expect(Math.sqrt((350 ** 2 - 50 ** 2) / 100)).toBeCloseTo(C, 1);
    expect(rdComTempo(50, 100 * PERIODO_MS)).toBeCloseTo(350, 0);
    expect(rdComTempo(50, 4 * PERIODO_MS)).toBeCloseTo(Math.sqrt(2500 + 4 * C * C), 5);
    expect(rdComTempo(300, 1000 * PERIODO_MS)).toBe(350);
    expect(rdComTempo(80, 0)).toBe(80);
  });
  it('piso de 100, RD mínimo e conta nova anda rápido (provisório)', () => {
    expect(atualizar({ ...INICIAL }, [{ rating: 900, rd: 50, score: 0 }]).rating).toBe(100);
    let p = { rating: 1500, rd: 30, vol: 0.06 };
    for (let i = 0; i < 50; i++) p = atualizar(p, [{ rating: 1500, rd: 30, score: 0.5 }]);
    expect(p.rd).toBe(RD_MIN);
    const novo = previsao(INICIAL, { rating: 100, rd: 60 });
    const velho = previsao({ rating: 100, rd: 60 }, { rating: 100, rd: 60 });
    expect(novo.vitoria).toBeGreaterThan(velho.vitoria * 3);
    expect(velho.vitoria).toBeGreaterThan(0);
    expect(velho.derrota).toBeLessThanOrEqual(0);
  });
  it('vitória sobe, derrota desce, RD diminui; esperado é simétrico', () => {
    const base = { ...INICIAL, rating: 1500 };
    const a = atualizar(base, [{ rating: 1500, rd: 350, score: 1 }]);
    const b = atualizar(base, [{ rating: 1500, rd: 350, score: 0 }]);
    expect(a.rating).toBeGreaterThan(1500);
    expect(b.rating).toBeLessThan(1500);
    expect(a.rd).toBeLessThan(350);
    expect(esperado(INICIAL, INICIAL)).toBeCloseTo(0.5, 5);
  });
  it('faixa da fila cresce com a espera e tem teto', () => {
    expect(faixaFila(0)).toBe(100);
    expect(faixaFila(30_000)).toBe(250);
    expect(faixaFila(10 * 60_000)).toBe(500);
  });
});

describe('apelidos', () => {
  it('aceita nomes normais e recusa formato inválido', () => {
    expect(validarApelido('Mateus_10').ok).toBe(true);
    expect(validarApelido('João').ok).toBe(true);
    for (const x of ['ab', 'a'.repeat(17), 'com espaço', '_abc', 'abc_', 'a__b', 'x<script>', 42, '']) expect(validarApelido(x).ok).toBe(false);
  });
  it('filtra ofensivos, inclusive disfarçados, sem pegar palavras inocentes', () => {
    for (const x of ['Pu7aria', 'p0rr4', 'N4zista', 'f.d.p', 'xX_viado_Xx', 'hitler99']) expect(ofensivo(x)).toBe(true);
    for (const x of ['computador', 'cubo', 'Saturno', 'Torre_Forte', 'Dama2']) expect(ofensivo(x)).toBe(false);
    expect(validarApelido('Admin')).toEqual({ ok: false, codigo: 'apelido_ofensivo' });
  });
  it('unicidade ignora maiúscula, acento e separadores', async () => {
    expect(chaveApelido('Mestre_1')).toBe(chaveApelido('MESTRE.1'));
    expect(await idDaConta('João')).toBe(await idDaConta('joao'));
    expect(await idDaConta('joao')).not.toBe(await idDaConta('joana'));
  });
});

// ---------- partida (núcleo) com dois clientes simulados ----------
function mk(ritmo: Ritmo = '3+2', valendo = false) {
  const t0 = 1_000_000;
  const init = {
    id: 'g1', ritmo, valendo, criadoEm: t0,
    brancas: { id: 'A', apelido: 'Ana', rating: 1500, rd: 350, vol: 0.06 },
    pretas: { id: 'B', apelido: 'Beto', rating: 1500, rd: 350, vol: 0.06 },
  };
  const env = { s: novoEstado(init), t: t0, alarme: null as number | null, fimChamado: 0, bloqueios: new Set<string>(), livre: { textoLivre: false, amigos: false } };
  const msgs: Record<Cor, any[]> = { b: [], p: [] };
  const h: Hooks = {
    send: (c, m) => { msgs[c].push(m); },
    salvar: async (s: GameState) => { env.s = JSON.parse(JSON.stringify(s)); },
    agendar: async (q) => { env.alarme = q; },
    aoTerminar: async () => { env.fimChamado++; return undefined; },
    criarRevanche: async () => 'novo-jogo',
    bloqueou: async (r, e) => env.bloqueios.has(`${r}>${e}`),
    chatLivre: async () => env.livre,
  };
  // uma instância só, como o Durable Object (o estado também é gravado a cada operação)
  const unico = new GameCore(env.s, h);
  const core = () => unico;
  const enviar = async (cor: Cor, m: object, dt = 0) => { env.t += dt; await core().mensagem(cor, JSON.stringify(m), env.t); };
  const conectar = async (cor: Cor) => core().conectar(cor, env.t);
  const ultimo = (cor: Cor, t = 'estado') => [...msgs[cor]].reverse().find((m) => m.t === t);
  return { env, msgs, core, enviar, conectar, ultimo, h };
}

async function iniciar(g: ReturnType<typeof mk>) {
  await g.conectar('b');
  await g.conectar('p');
}

describe('partida online: núcleo do servidor', () => {
  it('partida completa (mate do pastor... do bobo) com relógio e incremento', async () => {
    const g = mk('3+2');
    await iniciar(g);
    expect(g.ultimo('b').relogio).toEqual({ b: 180_000, p: 180_000 });
    await g.enviar('b', { t: 'lance', uci: 'f2f3' }, 3000);
    expect(g.ultimo('p', 'lance').relogio.b).toBe(179_000); // 180 - 3 + 2
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 1000);
    await g.enviar('b', { t: 'lance', uci: 'g2g4' }, 1000);
    await g.enviar('p', { t: 'lance', uci: 'd8h4' }, 1000);
    const e = g.ultimo('b');
    expect(e.fim).toEqual({ resultado: '0-1', motivo: 'xeque-mate' });
    expect(e.pgn).toContain('Qh4#');
    expect(g.env.fimChamado).toBe(1);
    expect(g.env.alarme).toBeNull();
    await g.enviar('b', { t: 'lance', uci: 'a2a3' });
    expect(g.ultimo('b', 'erro').msg).toBe('partida_terminada');
  });

  it('lance ilegal, fora da vez e mal formado são recusados e a posição é reenviada', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'lance', uci: 'e2e5' });
    expect(g.ultimo('b', 'erro').msg).toBe('lance_ilegal');
    await g.enviar('p', { t: 'lance', uci: 'e7e5' });
    expect(g.ultimo('p', 'erro').msg).toBe('nao_e_sua_vez');
    await g.enviar('b', { t: 'lance', uci: 'e2e9' });
    expect(g.ultimo('b', 'erro').msg).toBe('lance_invalido');
    await g.enviar('b', { t: 'lance', uci: 'e2e4' });
    expect(g.env.s.lances).toHaveLength(1);
    await g.enviar('b', { t: 'foo' });
    expect(g.ultimo('b', 'erro').msg).toBe('mensagem_invalida');
  });

  it('o relógio só corre depois que os dois entraram', async () => {
    const g = mk();
    await g.conectar('b');
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 30_000);
    expect(g.ultimo('b', 'erro').msg).toBe('aguarde_adversario');
    g.env.t += 20_000;
    await g.conectar('p');
    expect(g.ultimo('p').relogio.b).toBe(180_000);
  });

  it('tempo esgotado: o servidor dá a vitória ao outro (pelo lance e pelo alarme)', async () => {
    const g = mk('1+0');
    await iniciar(g);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 1000);
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 1000);
    expect(g.env.alarme).toBe(g.env.t + 59_000); // brancas têm 59 s
    g.env.t += 60_000;
    await g.core().alarme(g.env.t);
    expect(g.ultimo('p').fim).toEqual({ resultado: '0-1', motivo: 'tempo' });
    expect(g.ultimo('p').relogio.b).toBe(0);
  });

  it('lance enviado depois do tempo conta como tempo esgotado', async () => {
    const g = mk('1+0');
    await iniciar(g);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 500);
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 500);
    await g.enviar('b', { t: 'lance', uci: 'd2d4' }, 61_000);
    expect(g.ultimo('b').fim?.motivo).toBe('tempo');
    expect(g.env.s.lances).toHaveLength(2);
  });

  it('tempo esgotado é sempre derrota (mesmo contra material insuficiente)', async () => {
    const g = mk('1+0');
    await iniciar(g);
    // posição só com reis e um cavalo preto: brancas perdem no tempo, mas pretas não têm como dar mate
    const c = g.core();
    c.s.lances.push({ uci: 'e2e4', san: 'e4', ms: 1, legais: 20 }, { uci: 'e7e5', san: 'e5', ms: 1, legais: 20 });
    (c as any).chess.load('8/8/8/4k3/8/8/n7/4K3 w - - 0 1');
    c.s.relogioTs = g.env.t;
    g.env.t += 61_000;
    await c.tick(g.env.t);
    expect(c.s.fim).toEqual({ resultado: '0-1', motivo: 'tempo' });
  });

  it('reconexão: volta ao jogo com o estado certo; some por mais de 60 s = abandono', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 1000);
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 1000);
    await g.core().desconectar('p', g.env.t);
    expect(g.env.alarme).toBe(g.env.t + 60_000);
    g.env.t += 20_000;
    await g.conectar('p');
    expect(g.ultimo('p').pgn).toContain('1. e4 e5');
    expect(g.env.s.desde.p).toBeNull();
    expect(g.env.s.fim).toBeUndefined();
    // some de novo e não volta
    await g.core().desconectar('p', g.env.t);
    g.env.t += 61_000;
    await g.core().alarme(g.env.t);
    expect(g.ultimo('b').fim).toEqual({ resultado: '1-0', motivo: 'abandono' });
  });

  it('abandono antes de 2 lances aborta a partida (sem rating)', async () => {
    const g = mk('3+2', true);
    await iniciar(g);
    await g.core().desconectar('p', g.env.t);
    g.env.t += 61_000;
    await g.core().alarme(g.env.t);
    expect(g.ultimo('b').fim).toEqual({ resultado: '1/2-1/2', motivo: 'abortada' });
  });

  it('quem nunca entra: partida abortada depois de 60 s', async () => {
    const g = mk();
    await g.conectar('b');
    g.env.t += 61_000;
    await g.core().alarme(g.env.t);
    expect(g.env.s.fim?.motivo).toBe('abortada');
  });

  it('desistir, empate combinado e oferta ignorada ao mover', async () => {
    const a = mk();
    await iniciar(a);
    await a.enviar('b', { t: 'lance', uci: 'e2e4' }, 500);
    await a.enviar('p', { t: 'lance', uci: 'e7e5' }, 500);
    await a.enviar('b', { t: 'empate' });
    expect(a.ultimo('p', 'empate')).toEqual({ t: 'empate', de: 'b' });
    expect(a.ultimo('p').empate).toBe('b');
    await a.enviar('b', { t: 'lance', uci: 'g1f3' }); // mover recusa a oferta
    expect(a.env.s.ofertaEmpate).toBeNull();
    await a.enviar('p', { t: 'empate' });
    await a.enviar('b', { t: 'empate' });
    expect(a.ultimo('b').fim).toEqual({ resultado: '1/2-1/2', motivo: 'empate-acordado' });

    const d = mk();
    await iniciar(d);
    await d.enviar('b', { t: 'lance', uci: 'e2e4' }, 500);
    await d.enviar('p', { t: 'lance', uci: 'e7e5' }, 500);
    await d.enviar('p', { t: 'desistir' });
    expect(d.ultimo('b').fim).toEqual({ resultado: '1-0', motivo: 'desistencia' });
  });

  it('empate automático por afogamento e por repetição tripla', async () => {
    const g = mk();
    await iniciar(g);
    const c = g.core();
    (c as any).chess.load('7k/5Q2/8/8/8/8/8/K7 w - - 0 1');
    c.s.relogioTs = g.env.t;
    await c.mensagem('b', JSON.stringify({ t: 'lance', uci: 'f7f7' }), g.env.t); // inválido
    await c.mensagem('b', JSON.stringify({ t: 'lance', uci: 'f7g6' }), g.env.t + 10);
    expect(c.s.fim).toEqual({ resultado: '1/2-1/2', motivo: 'afogamento' });

    const r = mk();
    await iniciar(r);
    for (const uci of ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']) await r.enviar(r.core().vez, { t: 'lance', uci }, 100);
    expect(r.env.s.fim).toEqual({ resultado: '1/2-1/2', motivo: 'repeticao' });
  });

  it('revanche: só sai com os dois pedindo; ambos recebem o novo jogo', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'revanche' });
    expect(g.ultimo('b', 'erro').msg).toBe('partida_em_andamento');
    await g.enviar('b', { t: 'lance', uci: 'f2f3' }, 100);
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 100);
    await g.enviar('b', { t: 'lance', uci: 'g2g4' }, 100);
    await g.enviar('p', { t: 'lance', uci: 'd8h4' }, 100);
    await g.enviar('b', { t: 'revanche' });
    expect(g.ultimo('p').revanche).toEqual(['b']);
    expect(g.ultimo('b', 'revanche')).toBeUndefined();
    await g.enviar('p', { t: 'revanche' });
    expect(g.ultimo('b', 'revanche')).toEqual({ t: 'revanche', jogoId: 'novo-jogo' });
    expect(g.ultimo('p', 'revanche')).toEqual({ t: 'revanche', jogoId: 'novo-jogo' });
  });

  it('frases prontas: só ids conhecidos, sem limite, e bloqueio impede a entrega', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'msg', id: 'boa-sorte' }, 5000);
    expect(g.ultimo('p', 'msg')).toEqual({ t: 'msg', de: 'b', id: 'boa-sorte' });
    for (let i = 0; i < 500; i++) await g.enviar('b', { t: 'msg', id: 'gg' }); // sem limite
    expect(g.msgs.p.filter((m) => m.t === 'msg')).toHaveLength(501);
    expect(g.ultimo('b', 'erro')).toBeUndefined();
    await g.enviar('b', { t: 'msg', id: 'texto livre aqui' }, 5000);
    expect(g.ultimo('b', 'erro').msg).toBe('frase_invalida');
    g.env.bloqueios.add('p>b'); // Beto bloqueou Ana
    const antes = g.msgs.p.length;
    await g.enviar('b', { t: 'msg', id: 'gg' }, 5000);
    expect(g.msgs.p.length).toBe(antes);
  });

  it('reações: só ids conhecidos, no máximo uma a cada 1,5 s, e bloqueio impede a entrega', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'reacao', id: 'uau' }, 5000);
    expect(g.ultimo('p', 'reacao')).toEqual({ t: 'reacao', de: 'b', id: 'uau' });
    await g.enviar('b', { t: 'reacao', id: 'boa' }, 500); // rápido demais: some sem erro
    expect(g.msgs.p.filter((m) => m.t === 'reacao')).toHaveLength(1);
    expect(g.ultimo('b', 'erro')).toBeUndefined();
    await g.enviar('b', { t: 'reacao', id: 'boa' }, 1100);
    expect(g.ultimo('p', 'reacao')).toEqual({ t: 'reacao', de: 'b', id: 'boa' });
    await g.enviar('p', { t: 'reacao', id: 'gg' }); // cada cor tem seu tempo
    expect(g.ultimo('b', 'reacao')).toEqual({ t: 'reacao', de: 'p', id: 'gg' });
    await g.enviar('b', { t: 'reacao', id: '<script>' }, 2000);
    expect(g.ultimo('b', 'erro').msg).toBe('reacao_invalida');
    g.env.bloqueios.add('p>b');
    const antes = g.msgs.p.length;
    await g.enviar('b', { t: 'reacao', id: 'fogo' }, 5000);
    expect(g.msgs.p.length).toBe(antes);
  });

  it('chat livre: só com textoLivre (13+), palavrão mascarado, sem limite e bloqueio', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'texto', texto: 'oi Beto' }, 5000);
    expect(g.ultimo('b', 'erro').msg).toBe('so_frases');
    (g.core() as unknown as { s: { textoLivre?: boolean } }).s.textoLivre = true;
    await g.enviar('b', { t: 'texto', texto: '  boa   sorte, merda!  ' }, 5000);
    expect(g.ultimo('p', 'texto')).toEqual({ t: 'texto', de: 'b', texto: 'boa sorte, ******' });
    for (let i = 0; i < 500; i++) await g.enviar('b', { t: 'texto', texto: `m${i}` }); // sem limite
    expect(g.ultimo('p', 'texto')).toEqual({ t: 'texto', de: 'b', texto: 'm499' });
    await g.enviar('b', { t: 'texto', texto: 'x'.repeat(201) }, 5000);
    expect(g.ultimo('b', 'erro').msg).toBe('texto_invalido');
    g.env.bloqueios.add('p>b');
    const antes = g.msgs.p.length;
    await g.enviar('b', { t: 'texto', texto: 'oi' }, 5000);
    expect(g.msgs.p.length).toBe(antes);
  });

  it('chat livre: confirmou 13+ durante a partida → libera e a mensagem chega igual', async () => {
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'chat' }, 5000);
    expect(g.core().s.textoLivre).toBeUndefined();
    g.env.livre = { textoLivre: true, amigos: false };
    await g.enviar('p', { t: 'chat' }, 5000);
    expect(g.ultimo('b', 'estado').textoLivre).toBe(true);
    expect(g.ultimo('p', 'estado').textoLivre).toBe(true);
    await g.enviar('b', { t: 'texto', texto: 'Que abertura é essa? 😄' }, 5000);
    expect(g.ultimo('p', 'texto')).toEqual({ t: 'texto', de: 'b', texto: 'Que abertura é essa? 😄' });
  });

  it('figurinha: só amigos 13+, só WebP/PNG/GIF até 200 KB, sem limite', async () => {
    const png = (n: number) => { const u = new Uint8Array(n); u.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]); return Buffer.from(u).toString('base64'); };
    const g = mk();
    await iniciar(g);
    await g.enviar('b', { t: 'figurinha', img: png(100) }, 5000);
    expect(g.ultimo('b', 'erro').msg).toBe('so_amigos');
    (g.core() as unknown as { s: { textoLivre?: boolean; amigos?: boolean } }).s.textoLivre = true;
    await g.enviar('b', { t: 'figurinha', img: png(100) }, 5000);
    expect(g.ultimo('b', 'erro').msg).toBe('so_amigos'); // 13+ mas não amigos
    (g.core() as unknown as { s: { amigos?: boolean } }).s.amigos = true;
    await g.enviar('b', { t: 'figurinha', img: png(100) }, 5000);
    expect(g.ultimo('p', 'figurinha')).toMatchObject({ t: 'figurinha', de: 'b' });
    for (let i = 0; i < 50; i++) await g.enviar('b', { t: 'figurinha', img: png(100) }); // sem limite
    expect(g.msgs.p.filter((m) => m.t === 'figurinha')).toHaveLength(51);
    await g.enviar('b', { t: 'figurinha', img: png(201 * 1024) }, 9000);
    expect(g.ultimo('b', 'erro').msg).toBe('figurinha_invalida');
    await g.enviar('b', { t: 'figurinha', img: Buffer.from(new Uint8Array(100).fill(1)).toString('base64') }, 9000);
    expect(g.ultimo('b', 'erro').msg).toBe('figurinha_invalida'); // não é imagem
    await g.enviar('b', { t: 'figurinha', img: '!!!' }, 9000);
    expect(g.ultimo('b', 'erro').msg).toBe('figurinha_invalida');
  });

  it('limite de taxa de mensagens por conexão e mensagem gigante', async () => {
    const g = mk();
    await iniciar(g);
    for (let i = 0; i < 45; i++) await g.enviar('b', { t: 'lance', uci: 'a1a1' });
    expect(g.ultimo('b', 'erro').msg).toBe('devagar');
    await g.core().mensagem('p', 'x'.repeat(600), g.env.t + 60_000);
    expect(g.ultimo('p', 'erro').msg).toBe('mensagem_grande');
  });
});

describe('Fair Play: marcação para revisão', () => {
  it('marca tempo uniforme e lances muito rápidos em posições complexas; humano normal não', () => {
    const robo = Array.from({ length: 40 }, (_, i) => ({ cor: (i % 2 === 0 ? 'b' : 'p') as Cor, ms: 2000 + (i % 3) * 20, legais: 30 }));
    expect(analisarCor(robo, 'b').sinais).toContain('tempo-uniforme');
    const rapido = Array.from({ length: 40 }, (_, i) => ({ cor: (i % 2 === 0 ? 'b' : 'p') as Cor, ms: 300 + (i % 5) * 50 + (i % 7) * 400 * (i % 2 === 0 ? 0 : 1), legais: 32 }));
    expect(analisarCor(rapido, 'b').sinais).toContain('rapido-complexas');
    const humano = Array.from({ length: 40 }, (_, i) => ({ cor: (i % 2 === 0 ? 'b' : 'p') as Cor, ms: [800, 5200, 2300, 14_000, 1500, 7400, 3300][i % 7] * (1 + (i % 4)), legais: 30 }));
    expect(analisarCor(humano, 'b').sinais).toEqual([]);
    expect(analisarCor([], 'b').sinais).toEqual([]);
  });
});

describe('K3: ritmos', () => {
  it('todos os ritmos têm tempo; os antigos continuam iguais', () => {
    expect(RITMOS).toHaveLength(15);
    for (const r of RITMOS) expect(TEMPO[r].base).toBeGreaterThan(0);
    expect(TEMPO['3+2']).toMatchObject({ base: 180_000, inc: 2000, dias: 0 });
    expect(TEMPO['15+10']).toMatchObject({ base: 900_000, inc: 10_000 });
    expect(TEMPO['30+20']).toMatchObject({ base: 1_800_000, inc: 20_000 });
    expect(TEMPO['1d']).toMatchObject({ base: DIA_MS, inc: 0, dias: 1 });
    expect(TEMPO['3d'].dias).toBe(3);
  });
  it('grupos e pools de rating', () => {
    expect(grupoDoRitmo('2+1')).toBe('bullet');
    expect(grupoDoRitmo('5+3')).toBe('blitz');
    expect(grupoDoRitmo('15+10')).toBe('rapida');
    expect(grupoDoRitmo('30+0')).toBe('classica');
    expect(grupoDoRitmo('2d')).toBe('diaria');
    expect(poolDoRitmo('30+20')).toBe('rapida');
    expect(poolDoRitmo('1+1')).toBe('bullet');
    expect(poolDoRitmo('3d')).toBe('diaria');
    expect(ehDiaria('2d')).toBe(true);
    expect(ehDiaria('5+0')).toBe(false);
  });
  it('incremento de 3 s em 5+3', async () => {
    const g = mk('5+3');
    await iniciar(g);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 10_000);
    expect(g.ultimo('p', 'lance').relogio.b).toBe(293_000);
  });
});

describe('K3: lance compacto e ordem da transmissão', () => {
  it('o lance sai para os dois ANTES de gravar; traz uci, ply e relógios', async () => {
    const g = mk('3+2');
    await iniciar(g);
    const log: string[] = [];
    const send = g.h.send;
    g.h.send = (c, m, l) => { log.push(`send:${m.t}:${c}`); send(c, m, l); };
    const salvar = g.h.salvar;
    g.h.salvar = async (s) => { log.push('salvar'); await salvar(s); };
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 2000);
    expect(log).toEqual(['send:lance:b', 'send:lance:p', 'salvar']);
    expect(g.ultimo('p', 'lance')).toMatchObject({ t: 'lance', uci: 'e2e4', ply: 1, vez: 'p', relogio: { b: 180_000, p: 180_000 } });
  });
  it('xeque-mate: lance compacto primeiro, depois o estado completo com fim', async () => {
    const g = mk('3+2');
    await iniciar(g);
    for (const [c, u] of [['b', 'f2f3'], ['p', 'e7e5'], ['b', 'g2g4']] as const) await g.enviar(c, { t: 'lance', uci: u }, 1000);
    const log: string[] = [];
    const send = g.h.send;
    g.h.send = (c, m, l) => { if (c === 'b') log.push(m.t); send(c, m, l); };
    await g.enviar('p', { t: 'lance', uci: 'd8h4' }, 1000);
    expect(log).toEqual(['lance', 'estado']);
    expect(g.ultimo('b').fim?.motivo).toBe('xeque-mate');
    expect(g.ultimo('b').ply).toBe(4);
  });
  it('ping responde pong com a mesma marca; sync só reenvia o estado se o ply difere', async () => {
    const g = mk('3+2');
    await iniciar(g);
    await g.enviar('b', { t: 'ping', c: 1234, rtt: 80 }, 10);
    expect(g.ultimo('b', 'pong')).toMatchObject({ c: 1234 });
    const n = g.msgs.b.length;
    await g.enviar('b', { t: 'sync', ply: 0 });
    expect(g.msgs.b.length).toBe(n);
    await g.enviar('b', { t: 'sync', ply: 5 });
    expect(g.ultimo('b').ply).toBe(0);
    expect(g.msgs.b.length).toBe(n + 1);
  });
  it('compensa a latência informada (metade do RTT, no máximo 300 ms)', async () => {
    const g = mk('3+2');
    await iniciar(g);
    await g.enviar('b', { t: 'ping', c: 1, rtt: 400 }, 0);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 3000);
    expect(g.ultimo('p', 'lance').relogio.b).toBe(180_000 - 3000 + 200 + 2000);
  });
  it('pré-lance custa no máximo 100 ms se chega em uma ida e volta; atrasado, paga o tempo real', async () => {
    const g = mk('3+2');
    await iniciar(g);
    await g.enviar('b', { t: 'ping', c: 1, rtt: 400 }, 0);
    await g.enviar('b', { t: 'lance', uci: 'e2e4', pre: true }, 450);
    expect(g.ultimo('p', 'lance').relogio.b).toBe(180_000 - 100 + 2000);
    await g.enviar('p', { t: 'lance', uci: 'e7e5', pre: true }, 5000);
    expect(g.ultimo('b', 'lance').relogio.p).toBe(180_000 - 5000 + 2000);
  });
});

describe('K3: partidas diárias', () => {
  it('prazo por lance, sem relógio correndo; jogador joga sem o adversário conectado', async () => {
    const g = mk('2d');
    await g.conectar('b');
    expect(g.core().proximoPrazo()).toBe(g.env.s.criadoEm + 2 * DIA_MS);
    const est = g.ultimo('b');
    expect(est.prazo).toBe(g.env.s.criadoEm + 2 * DIA_MS);
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 3600_000);
    const t = g.env.t;
    expect(g.ultimo('p', 'lance')).toMatchObject({ prazo: t + 2 * DIA_MS, vez: 'p' });
    expect(g.env.alarme).toBe(t + 2 * DIA_MS);
    expect(g.env.s.relogioTs).toBeNull();
  });
  it('não há abandono por desconexão nem aborto por falta de conexão', async () => {
    const g = mk('1d');
    await g.conectar('b');
    await g.core().desconectar('b', g.env.t);
    g.env.t += 3600_000 * 5;
    await g.core().alarme(g.env.t);
    expect(g.core().s.fim).toBeUndefined();
  });
  it('alarme no prazo: quem estava na vez perde por tempo (com 2+ lances)', async () => {
    const g = mk('1d');
    await g.conectar('b');
    await g.enviar('b', { t: 'lance', uci: 'e2e4' }, 1000);
    await g.enviar('p', { t: 'lance', uci: 'e7e5' }, 1000);
    const prazo = g.env.alarme as number;
    await g.core().alarme(prazo - 1);
    expect(g.core().s.fim).toBeUndefined();
    await g.core().alarme(prazo);
    expect(g.core().s.fim).toMatchObject({ resultado: '0-1', motivo: 'tempo' });
    expect(g.ultimo('b').fim?.motivo).toBe('tempo');
    expect(g.env.fimChamado).toBe(1);
  });
  it('sem lances suficientes o prazo estourado aborta a partida', async () => {
    const g = mk('1d');
    await g.core().alarme(g.env.s.criadoEm + DIA_MS + 1);
    expect(g.core().s.fim).toMatchObject({ motivo: 'abortada' });
  });
  it('chama o gancho de diária (lista + push) a cada lance', async () => {
    const g = mk('3d');
    const vistos: number[] = [];
    g.h.aoLanceDiaria = async (s) => { vistos.push(s.lances.length); };
    await g.conectar('b');
    await g.enviar('b', { t: 'lance', uci: 'd2d4' }, 1000);
    await g.enviar('p', { t: 'lance', uci: 'd7d5' }, 1000);
    expect(vistos).toEqual([1, 2]);
  });
});

describe('avatar do adversário na partida', () => {
  it('o estado leva os avatares das duas cores (foto vem por GET /online/avatar/:id)', async () => {
    const { jogadorDe } = await import('../src/online/jogos');
    const b = jogadorDe({ id: 'a', apelido: 'Ana', rating: 1500, rd: 350, vol: 0.06, avatar: 'f:abc123' } as never);
    const p = jogadorDe({ id: 'b', apelido: 'Bia', rating: 1500, rd: 350, vol: 0.06, avatar: 'p:rei-azul' } as never);
    const g = new GameCore(novoEstado({ id: 'x'.repeat(24), ritmo: '5+0' as Ritmo, valendo: false, brancas: b, pretas: p } as never), {} as Hooks);
    expect(g.estado(0).avatares).toEqual({ b: 'f:abc123', p: 'p:rei-azul' });
  });
});
