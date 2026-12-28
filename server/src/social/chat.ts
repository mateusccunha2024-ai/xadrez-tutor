import { rotaBackupDO } from '../online/backup';
import type { Env } from '../types';
import { agora } from '../online/config';
import { jsonRes, lerJson, type DOState2, type WsLike } from '../online/do';
import { limparTexto, nomeGrupoValido } from './filtro';
import { midiaValida } from './midia';
import { readBytesLimited } from '../body';
import { gerarIceServers } from './turn';
import { corpoMensagem, notificarConta, type TipoPush } from '../push';
import {
  APAGAR_PARA_TODOS_MS, CHAMADA_TOCA_MS, DENUNCIA_COPIA, DENUNCIA_DIAS, DIGITANDO_MS, MAX_GRUPO, MAX_MIDIA_BYTES, MSG_POR_MIN, MAX_NOME_GRUPO, PAGINA_MAX, PAGINA_PADRAO,
  SOCIAL_FRASES, STUN, TEMPORARIAS_MS,
  type CodigoErroSocial, type Mensagem, type MembroInfo, type MsgSocialCliente, type MsgSocialServidor, type ResumoConversa, type Temporarias,
} from './protocol';

interface Membro { id: string; apelido: string; admin: boolean; maior13: boolean | null }
interface Chamada { de: string; video: boolean; estado: 'tocando' | 'ativa'; ini: number }
interface Meta {
  id: string;
  tipo: 'dm' | 'grupo';
  nome?: string;
  criador: string;
  membros: Membro[];
  temp: Temporarias;
  fechada: boolean;
  seq: number;
  lidos: Record<string, number>;
  limpo: Record<string, number>;
  chamada?: Chamada;
  criadoEm: number;
}
type Falha = { erro: CodigoErroSocial; status: number };
const falha = (erro: CodigoErroSocial, status = 400): Falha => ({ erro, status });
const MSG_ERRO: Partial<Record<CodigoErroSocial, string>> = {
  nao_membro: 'Você não faz parte desta conversa.',
  conversa_fechada: 'Esta conversa foi encerrada.',
  menor_restrito: 'Nesta conversa só são permitidas frases prontas.',
  texto_invalido: 'Mensagem vazia ou grande demais.',
  frase_invalida: 'Frase inválida.',
  muitas_requisicoes: 'Calma! Você está enviando rápido demais.',
  ligacao_invalida: 'Ligação indisponível nesta conversa.',
  sem_ligacao: 'Seu amigo não está online neste chat agora.',
  ligacao_em_curso: 'Já existe uma ligação em andamento.',
  prazo_apagar: 'Só dá para apagar para todos até 1 hora depois de enviar.',
  so_admin: 'Só administradores podem fazer isso.',
};

const pad = (n: number, w = 10) => String(n).padStart(w, '0');
const kMsg = (n: number) => `m:${pad(n)}`;
const kExp = (exp: number, tipo: string, ref: string) => `e:${pad(exp, 15)}:${tipo}:${ref}`;

/** Durable Object: uma conversa (1:1 ou grupo). Mensagens e mídia ficam aqui (SQLite do DO); WebSocket com hibernação. */
export class Chat {
  constructor(private state: DOState2, private env: Env) {}

  private meta: Meta | null | undefined;
  private digitou = new Map<string, number>();
  /** Anti-enxurrada: horários das últimas mensagens de cada conta nesta conversa (só em memória, sem custo). */
  private enviadas = new Map<string, number[]>();

  private get st() {
    return this.state.storage;
  }
  private async carregar(): Promise<Meta | null> {
    if (this.meta !== undefined) return this.meta;
    this.meta = (await this.st.get<Meta>('meta')) ?? null;
    return this.meta;
  }
  private async salvar(m: Meta) {
    this.meta = m;
    await this.st.put('meta', m);
  }
  private now() {
    return agora(this.env);
  }

  // ---------- util ----------
  private enviar(msg: MsgSocialServidor, para?: string) {
    const txt = JSON.stringify(msg);
    for (const ws of this.state.getWebSockets(para)) {
      try {
        ws.send(txt);
      } catch {
        // socket morrendo
      }
    }
  }
  private enviarMenos(msg: MsgSocialServidor, menos: string) {
    const txt = JSON.stringify(msg);
    for (const ws of this.state.getWebSockets()) {
      if ((ws.deserializeAttachment?.() as { conta?: string } | undefined)?.conta === menos) continue;
      try {
        ws.send(txt);
      } catch {
        // socket morrendo
      }
    }
  }
  private restrita(m: Meta) {
    return m.membros.some((x) => x.maior13 !== true);
  }
  private async resumo(m: Meta, eu: string): Promise<ResumoConversa> {
    const lido = m.lidos[eu] ?? 0;
    const limpo = m.limpo[eu] ?? 0;
    let naoLidas = 0;
    let ultima: Mensagem | undefined;
    const novas = await this.st.list!<Mensagem>({ prefix: 'm:', startAfter: kMsg(Math.max(lido, limpo)), limit: 100 });
    for (const x of novas.values()) if (x.de !== eu && x.tipo !== 'sistema') naoLidas++;
    const rev = await this.st.list!<Mensagem>({ prefix: 'm:', reverse: true, limit: 1 });
    for (const x of rev.values()) if (x.id > limpo) ultima = x;
    const lidos: Record<string, number> = {};
    for (const x of m.membros) if (x.id !== eu) lidos[x.id] = m.lidos[x.id] ?? 0;
    return {
      id: m.id, tipo: m.tipo, nome: m.nome, membros: m.membros.map(({ id, apelido, admin }): MembroInfo => ({ id, apelido, admin })), criador: m.criador,
      temporarias: m.temp, restrita: this.restrita(m), fechada: m.fechada, naoLidas, ultima, lidos,
    };
  }
  private async difundirResumo(m: Meta) {
    for (const mb of m.membros) {
      const r = await this.resumo(m, mb.id);
      this.enviar({ t: 'resumo', resumo: r }, mb.id);
    }
  }
  /** grava uma mensagem nova (já validada) e difunde. */
  private async adicionar(m: Meta, base: Omit<Mensagem, 'id' | 'em' | 'exp'>, difundir = true): Promise<Mensagem> {
    const t = this.now();
    m.seq++;
    const msg: Mensagem = { ...base, id: m.seq, em: t };
    const ms = TEMPORARIAS_MS[m.temp];
    if (ms > 0 && base.tipo !== 'sistema') {
      msg.exp = t + ms;
      await this.st.put(kExp(msg.exp, 'm', String(msg.id)), { k: 'm', ref: msg.id });
      await this.agendar(msg.exp);
    }
    await this.st.put(kMsg(msg.id), msg);
    await this.salvar(m);
    if (difundir) {
      this.enviar({ t: 'msg', m: msg });
      await this.avisarFora(m, msg);
    }
    return msg;
  }
  /** Push para todos os destinatários (inclusive com WebSocket vivo em segundo plano); FCM decide a entrega ao SO. */
  private async avisarFora(m: Meta, msg: Mensagem) {
    try {
      if (!msg.de || msg.tipo === 'sistema' || !this.env.FCM_SERVICE_ACCOUNT) return;
      if (msg.tipo === 'ligacao') {
        // só a ligação perdida vira aviso (para quem não atendeu)
        if (!msg.ligacao?.perdida) return;
        for (const mb of m.membros) {
          if (mb.id === msg.de) continue;
          await notificarConta(this.env, mb.id, 'msg', msg.de, { titulo: 'Ligação perdida', corpo: `${msg.apelido} te ligou${msg.ligacao.video ? ' (vídeo)' : ''}`, dados: { tipo: 'msg', conversa: m.id, de: msg.de, apelido: msg.apelido } });
        }
        return;
      }
      const tipo: TipoPush = msg.tipo === 'desafio' ? 'desafio' : msg.tipo === 'frase' ? 'frase' : 'msg';
      const { titulo, corpo } = corpoMensagem(msg, m.tipo === 'grupo' ? m.nome : undefined);
      const dados: Record<string, string> = { tipo: tipo === 'desafio' ? 'desafio' : 'msg', conversa: m.id, de: msg.de, apelido: msg.apelido };
      if (msg.desafio) Object.assign(dados, { codigo: msg.desafio.codigo, ritmo: msg.desafio.ritmo, valendo: msg.desafio.valendo ? '1' : '0' });
      for (const mb of m.membros) {
        if (mb.id === msg.de) continue;
        await notificarConta(this.env, mb.id, tipo, msg.de, { titulo, corpo, dados });
      }
    } catch {
      // push nunca atrapalha a mensagem
    }
  }
  private alarmeEm: number | null = null;
  private async agendar(quando: number) {
    if (this.alarmeEm !== null && this.alarmeEm <= quando && this.alarmeEm > this.now()) return;
    this.alarmeEm = Math.max(quando, this.now() + 1);
    await this.st.setAlarm(this.alarmeEm);
  }

  private membro(m: Meta, id: string) {
    return m.membros.find((x) => x.id === id);
  }
  private atualizarFlag(m: Meta, id: string, v: string | null) {
    const mb = this.membro(m, id);
    if (!mb || v === null) return false;
    const novo = v === '1' ? true : v === '0' ? false : null;
    if (novo === null || mb.maior13 === novo) return false;
    mb.maior13 = novo;
    return true;
  }

  // ---------- operações (compartilhadas por REST e WebSocket) ----------
  /** No máximo MSG_POR_MIN mensagens por minuto por conta: ninguém digitando chega perto; barra robô. */
  private dentroDoRitmo(conta: string): boolean {
    const t = this.now();
    const recentes = (this.enviadas.get(conta) ?? []).filter((x) => t - x < 60_000);
    const ok = recentes.length < MSG_POR_MIN;
    if (ok) recentes.push(t);
    this.enviadas.set(conta, recentes);
    return ok;
  }

  private async opEnviarTexto(m: Meta, eu: string, v: { texto?: unknown; frase?: unknown }): Promise<Mensagem | Falha> {
    const mb = this.membro(m, eu);
    if (!mb) return falha('nao_membro', 403);
    if (m.fechada) return falha('conversa_fechada', 403);
    if (!this.dentroDoRitmo(eu)) return falha('muitas_requisicoes', 429);
    if (v.frase !== undefined) {
      const f = SOCIAL_FRASES.find((x) => x.id === v.frase);
      if (!f) return falha('frase_invalida');
      return this.adicionar(m, { de: eu, apelido: mb.apelido, tipo: 'frase', frase: f.id, texto: f.texto });
    }
    if (this.restrita(m)) return falha('menor_restrito', 403);
    const texto = limparTexto(v.texto);
    if (texto === null) return falha('texto_invalido');
    return this.adicionar(m, { de: eu, apelido: mb.apelido, tipo: 'texto', texto });
  }
  private async opApagar(m: Meta, eu: string, id: unknown): Promise<{ id: number } | Falha> {
    if (!this.membro(m, eu)) return falha('nao_membro', 403);
    const msg = typeof id === 'number' ? await this.st.get<Mensagem>(kMsg(id)) : undefined;
    if (!msg || msg.de !== eu || msg.apagada || msg.tipo === 'sistema') return falha('mensagem_inexistente', 404);
    if (this.now() - msg.em > APAGAR_PARA_TODOS_MS) return falha('prazo_apagar', 403);
    await this.apagarMsg(msg);
    this.enviar({ t: 'apagada', id: msg.id });
    return { id: msg.id };
  }
  private async apagarMsg(msg: Mensagem) {
    if (msg.midia) await this.st.delete(`b:${msg.midia.id}`);
    const vazia: Mensagem = { id: msg.id, de: msg.de, apelido: msg.apelido, tipo: msg.tipo, em: msg.em, exp: msg.exp, apagada: true };
    await this.st.put(kMsg(msg.id), vazia);
  }
  private opLido(m: Meta, eu: string, ate: unknown): Promise<void> | Falha {
    if (!this.membro(m, eu)) return falha('nao_membro', 403);
    const n = typeof ate === 'number' && Number.isFinite(ate) ? Math.min(Math.floor(ate), m.seq) : 0;
    if (n <= (m.lidos[eu] ?? 0)) return Promise.resolve();
    m.lidos[eu] = n;
    this.enviarMenos({ t: 'lido', de: eu, ate: n }, eu);
    return this.salvar(m);
  }

  // ---------- ligação (sinalização WebRTC) ----------
  private async encerrarChamada(m: Meta, motivo: 'desligou' | 'perdida' | 'recusada' | 'saiu', quem: string) {
    const c = m.chamada;
    if (!c) return;
    delete m.chamada;
    const t = this.now();
    const atendida = c.estado === 'ativa';
    const dur = atendida ? Math.max(0, Math.round((t - c.ini) / 1000)) : 0;
    const autor = this.membro(m, c.de);
    this.enviar({ t: 'desligou', de: quem, motivo });
    await this.adicionar(m, { de: c.de, apelido: autor?.apelido ?? '', tipo: 'ligacao', ligacao: { video: c.video, dur, perdida: !atendida } });
  }
  private async opLigacao(m: Meta, eu: string, msg: MsgSocialCliente, ws?: WsLike): Promise<Falha | null> {
    const mb = this.membro(m, eu);
    if (!mb) return falha('nao_membro', 403);
    if (m.tipo !== 'dm' || m.fechada) return falha('ligacao_invalida', 403);
    if (this.restrita(m)) return falha('menor_restrito', 403);
    const outro = m.membros.find((x) => x.id !== eu);
    if (!outro) return falha('ligacao_invalida', 403);
    const c = m.chamada;
    switch (msg.t) {
      case 'chamar':
        if (c) return falha('ligacao_em_curso', 409);
        if (!this.state.getWebSockets(outro.id).length) {
          // o amigo não está com o chat aberto: avisa para ele abrir e ligar de volta
          if (this.env.FCM_SERVICE_ACCOUNT) {
            try {
              await notificarConta(this.env, outro.id, 'msg', eu, { titulo: `${mb.apelido} está te ligando`, corpo: 'Abra a conversa para atender ou ligar de volta.', dados: { tipo: 'msg', conversa: m.id, de: eu, apelido: mb.apelido } });
            } catch { /* push é melhor esforço */ }
          }
          return falha('sem_ligacao', 409);
        }
        m.chamada = { de: eu, video: msg.video === true, estado: 'tocando', ini: this.now() };
        await this.salvar(m);
        await this.st.put(kExp(m.chamada.ini + CHAMADA_TOCA_MS, 'c', String(m.chamada.ini)), { k: 'c', ref: m.chamada.ini });
        await this.agendar(m.chamada.ini + CHAMADA_TOCA_MS);
        // Uma única emissão por chamada, compartilhada entre os dois peers. STUN continua sendo o caminho preferido;
        // TURN só transporta mídia se o ICE selecionar um relay por falta de rota direta.
        const iceServers = await gerarIceServers(this.env);
        const temTurn = iceServers.some((server) => (Array.isArray(server.urls) ? server.urls : [server.urls]).some((url) => url.startsWith('turn:') || url.startsWith('turns:')));
        if (temTurn) {
          this.enviar({ t: 'ice-config', iceServers }, eu);
          this.enviar({ t: 'ice-config', iceServers }, outro.id);
        }
        this.enviar({ t: 'chamada', de: eu, video: m.chamada.video }, outro.id);
        return null;
      case 'aceitar':
        if (!c || c.estado !== 'tocando' || c.de === eu) return falha('ligacao_invalida', 409);
        c.estado = 'ativa';
        c.ini = this.now();
        await this.salvar(m);
        this.enviar({ t: 'aceitou', de: eu }, c.de);
        return null;
      case 'recusar':
        if (!c || c.estado !== 'tocando' || c.de === eu) return falha('ligacao_invalida', 409);
        await this.encerrarChamada(m, 'recusada', eu);
        return null;
      case 'desligar':
        if (!c) return falha('ligacao_invalida', 409);
        await this.encerrarChamada(m, c.estado === 'tocando' && c.de === eu ? 'perdida' : 'desligou', eu);
        return null;
      case 'oferta':
      case 'resposta':
      case 'ice': {
        if (!c) return falha('ligacao_invalida', 409);
        if (msg.t !== 'ice' && (typeof msg.sdp !== 'string' || msg.sdp.length > 20_000)) return falha('ligacao_invalida');
        if (msg.t === 'ice' && JSON.stringify(msg.candidato ?? null).length > 4000) return falha('ligacao_invalida');
        void ws;
        this.enviar(msg.t === 'ice' ? { t: 'ice', candidato: msg.candidato } : { t: msg.t, sdp: msg.sdp }, outro.id);
        return null;
      }
    }
    return null;
  }

  // ---------- HTTP interno (o Worker já autenticou a conta e passa x-conta / x-maior13) ----------
  async fetch(request: Request): Promise<Response> {
    const bk = await rotaBackupDO(request, this.state.storage, this.env);
    if (bk) { this.meta = undefined; return bk; }
    const url = new URL(request.url);
    const p = url.pathname;
    const eu = request.headers.get('x-conta') ?? '';
    const ehMidia = p === '/midia' && request.method === 'POST';
    const b: Record<string, any> | null = request.method === 'POST' && !ehMidia ? await lerJson(request) : {};
    if (b === null) return jsonRes({ codigo: 'corpo_invalido' }, 400);

    if (p === '/init') {
      // cria ou atualiza (reabre 1:1 depois de reamizade). b: {id, tipo, nome?, criador, membros:[{id,apelido,admin,maior13}]}
      let m = await this.carregar();
      const membros: Membro[] = (Array.isArray(b.membros) ? b.membros : []).map((x: any) => ({ id: String(x.id), apelido: String(x.apelido), admin: x.admin === true, maior13: x.maior13 === true ? true : x.maior13 === false ? false : null }));
      if (!m) {
        m = { id: String(b.id), tipo: b.tipo === 'grupo' ? 'grupo' : 'dm', nome: typeof b.nome === 'string' ? b.nome : undefined, criador: String(b.criador), membros, temp: 'off', fechada: false, seq: 0, lidos: {}, limpo: {}, criadoEm: this.now() };
      } else {
        m.fechada = false;
        for (const x of membros) {
          const ja = this.membro(m, x.id);
          if (ja) {
            ja.apelido = x.apelido;
            ja.maior13 = x.maior13;
          }
        }
      }
      await this.salvar(m);
      await this.difundirResumo(m);
      return jsonRes({ ok: true, resumo: await this.resumo(m, eu || membros[0]?.id || '') });
    }
    const m = await this.carregar();
    if (!m) return jsonRes({ codigo: 'conversa_inexistente' }, 404);
    const resp = (r: unknown | Falha, status = 200) => {
      if (r && typeof r === 'object' && 'erro' in r && 'status' in r) {
        const f = r as Falha;
        return jsonRes({ erro: MSG_ERRO[f.erro] ?? f.erro, codigo: f.erro }, f.status);
      }
      return jsonRes(r ?? { ok: true }, status);
    };
    if (this.atualizarFlag(m, eu, request.headers.get('x-maior13'))) {
      await this.salvar(m);
      await this.difundirResumo(m);
    }

    // --- internas do servidor (sem x-conta de membro) ---
    switch (p) {
      case '/adm/limpar': {
        // Rota interna chamada apenas pelo Worker após validar o JWT de ADM.
        const a = String(b.a ?? '');
        const outro = String(b.b ?? '');
        if (m.tipo !== 'dm' || !this.membro(m, a) || !this.membro(m, outro) || a === outro) return jsonRes({ codigo: 'conversa_inexistente' }, 404);
        if (m.chamada) await this.encerrarChamada(m, 'saiu', a);
        const todas = await this.st.list!<Mensagem>({ prefix: 'm:' });
        let removidas = 0;
        for (const [k, x] of todas) {
          if (x.midia) await this.st.delete(`b:${x.midia.id}`);
          await this.st.delete(k);
          this.enviar({ t: 'apagada', id: x.id });
          removidas++;
        }
        m.limpo[a] = m.seq;
        m.limpo[outro] = m.seq;
        m.lidos[a] = m.seq;
        m.lidos[outro] = m.seq;
        await this.salvar(m);
        await this.difundirResumo(m);
        return jsonRes({ ok: true, mensagensRemovidas: removidas });
      }
      case '/renomear': {
        // apelido novo de um membro (troca de nome na aba online)
        const mb = this.membro(m, String(b.id));
        if (mb && typeof b.apelido === 'string' && b.apelido) {
          mb.apelido = b.apelido.slice(0, 40);
          await this.salvar(m);
          await this.difundirResumo(m);
        }
        return jsonRes({ ok: true });
      }
      case '/anonimizar': {
        // conta excluída: apaga o que ela escreveu (e as mídias) e troca o nome; o id sai da conversa para não ser herdado
        const id = String(b.id);
        const nome = String(b.nome);
        const antigo = this.membro(m, id)?.apelido;
        const todas = await this.st.list!<Mensagem>({ prefix: 'm:' });
        for (const [k, x] of todas) {
          if (x.de === id) {
            if (x.midia) await this.st.delete(`b:${x.midia.id}`);
            await this.st.put(k, { id: x.id, de: 'excluida', apelido: nome, tipo: x.tipo, em: x.em, exp: x.exp, apagada: true } satisfies Mensagem);
          } else if (x.tipo === 'sistema' && antigo && x.texto?.startsWith(`${antigo} `)) {
            await this.st.put(k, { ...x, texto: nome + x.texto.slice(antigo.length) });
          }
        }
        if (m.chamada && this.membro(m, id)) await this.encerrarChamada(m, 'saiu', id);
        m.membros = m.tipo === 'grupo' ? m.membros.filter((x) => x.id !== id) : m.membros.map((x) => (x.id === id ? { ...x, id: 'excluida', apelido: nome, admin: false } : x));
        if (m.tipo === 'grupo' && m.membros.length && !m.membros.some((x) => x.admin)) m.membros[0].admin = true;
        if (m.tipo === 'dm') m.fechada = true;
        if (m.criador === id) m.criador = 'excluida';
        delete m.lidos[id];
        delete m.limpo[id];
        for (const ws of this.state.getWebSockets(id)) { try { ws.close(4002, 'expulso'); } catch { /* já fechado */ } }
        await this.salvar(m);
        await this.difundirResumo(m);
        return jsonRes({ ok: true });
      }
      case '/flag': {
        if (this.atualizarFlag(m, String(b.id), b.maior13 === true ? '1' : '0')) {
          await this.salvar(m);
          await this.difundirResumo(m);
        }
        return jsonRes({ ok: true });
      }
      case '/fechar': {
        m.fechada = b.fechada !== false;
        if (m.fechada && m.chamada) await this.encerrarChamada(m, 'saiu', '');
        await this.salvar(m);
        if (m.fechada) {
          this.enviar({ t: 'expulso', motivo: 'fechada' });
          for (const ws of this.state.getWebSockets()) {
            try {
              ws.close(4001, 'fechada');
            } catch {
              // já fechado
            }
          }
        }
        return jsonRes({ ok: true });
      }
      case '/expulsar': {
        const id = String(b.id);
        this.enviar({ t: 'expulso', motivo: b.motivo === 'removido' ? 'removido' : 'suspensa' }, id);
        for (const ws of this.state.getWebSockets(id)) {
          try {
            ws.close(4002, 'expulso');
          } catch {
            // já fechado
          }
        }
        if (m.chamada && this.membro(m, id)) await this.encerrarChamada(m, 'saiu', id);
        return jsonRes({ ok: true });
      }
      case '/sistema': {
        // mensagem do sistema/desafio gerada pelo Worker (já validada)
        if (b.desafio) {
          const mb = this.membro(m, String(b.de));
          if (!mb) return jsonRes({ codigo: 'nao_membro' }, 403);
          const d = b.desafio as { codigo: string; ritmo: string; valendo: boolean };
          return resp(await this.adicionar(m, { de: mb.id, apelido: mb.apelido, tipo: 'desafio', desafio: { codigo: String(d.codigo), ritmo: String(d.ritmo), valendo: d.valendo === true }, texto: 'Desafio de partida' }));
        }
        return resp(await this.adicionar(m, { de: '', apelido: '', tipo: 'sistema', texto: String(b.texto).slice(0, 200) }));
      }
      case '/copia': {
        // denúncia: copia as últimas 30 mensagens e preserva as mídias por 30 dias
        const rev = await this.st.list!<Mensagem>({ prefix: 'm:', reverse: true, limit: DENUNCIA_COPIA });
        const msgs = [...rev.values()].reverse();
        const rep = String(b.rep);
        const ate = this.now() + DENUNCIA_DIAS * 86_400_000;
        for (const x of msgs) {
          if (!x.midia) continue;
          const blob = await this.st.get<unknown>(`b:${x.midia.id}`);
          if (blob) {
            await this.st.put(`rb:${rep}:${x.midia.id}`, blob);
            await this.st.put(kExp(ate, 'r', `${rep}:${x.midia.id}`), { k: 'r', ref: `${rep}:${x.midia.id}` });
          }
        }
        await this.agendar(ate);
        return jsonRes({ mensagens: msgs, tipo: m.tipo, nome: m.nome ?? null });
      }
      case '/relatorio-midia': {
        const blob = await this.st.get<{ mime: string; dados: ArrayBuffer }>(`rb:${url.searchParams.get('rep')}:${url.searchParams.get('mid')}`);
        if (!blob) return jsonRes({ codigo: 'midia_inexistente' }, 404);
        return new Response(blob.dados, { headers: { 'content-type': blob.mime, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
      }
    }

    // --- daqui para baixo, só membros ---
    if (!this.membro(m, eu)) return resp(falha('nao_membro', 403));

    switch (p) {
      case '/resumo':
        return jsonRes(await this.resumo(m, eu));
      case '/ws': {
        if (request.headers.get('upgrade') !== 'websocket') return jsonRes({ codigo: 'precisa_websocket' }, 426);
        const pair = new (globalThis as any).WebSocketPair() as Record<number, WsLike>;
        await this.ligar(pair[1], eu);
        return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
      }
      case '/mensagens': {
        const antes = Number(url.searchParams.get('antes')) || m.seq + 1;
        const lim = Math.min(PAGINA_MAX, Math.max(1, Number(url.searchParams.get('limite')) || PAGINA_PADRAO));
        const limpo = m.limpo[eu] ?? 0;
        const l = await this.st.list!<Mensagem>({ prefix: 'm:', end: kMsg(antes), start: kMsg(limpo + 1), reverse: true, limit: lim + 1 });
        const todas = [...l.values()];
        const fim = todas.length <= lim;
        return jsonRes({ mensagens: todas.slice(0, lim).reverse(), fim });
      }
      case '/enviar':
        return resp(await this.opEnviarTexto(m, eu, b), 201);
      case '/lido': {
        const r = this.opLido(m, eu, b.ate);
        return resp(r instanceof Promise ? await r : r);
      }
      case '/apagar':
        return resp(await this.opApagar(m, eu, b.id));
      case '/limpar': {
        m.limpo[eu] = m.seq;
        m.lidos[eu] = m.seq;
        await this.salvar(m);
        return jsonRes({ ok: true });
      }
      case '/temporarias': {
        if (m.fechada) return resp(falha('conversa_fechada', 403));
        if (m.tipo === 'grupo' && !this.membro(m, eu)!.admin) return resp(falha('so_admin', 403));
        if (typeof b.opcao !== 'string' || !Object.hasOwn(TEMPORARIAS_MS, b.opcao)) return resp(falha('temporarias_invalido'));
        m.temp = b.opcao as Temporarias;
        await this.adicionar(m, { de: '', apelido: '', tipo: 'sistema', texto: m.temp === 'off' ? `${this.membro(m, eu)!.apelido} desligou as mensagens temporárias.` : `${this.membro(m, eu)!.apelido} ligou as mensagens temporárias (${m.temp}).` });
        await this.difundirResumo(m);
        return jsonRes({ temporarias: m.temp });
      }
      case '/midia': {
        if (m.fechada) return resp(falha('conversa_fechada', 403));
        if (this.restrita(m)) return resp(falha('menor_restrito', 403));
        const bytes = await readBytesLimited(request, MAX_MIDIA_BYTES);
        if (!bytes) return resp(falha('midia_grande', 413));
        const v = midiaValida(bytes, request.headers.get('x-tipo'), request.headers.get('x-dur'));
        if (!v.ok) return resp(falha(v.codigo, v.codigo === 'midia_grande' ? 413 : 400));
        const mid = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
        await this.st.put(`b:${mid}`, { mime: v.mime, dados: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
        const mb = this.membro(m, eu)!;
        return resp(await this.adicionar(m, { de: eu, apelido: mb.apelido, tipo: v.tipo, midia: { id: mid, mime: v.mime, bytes: bytes.byteLength, dur: v.dur } }), 201);
      }
      case '/baixar': {
        const id = url.searchParams.get('mid') ?? '';
        const limpo = m.limpo[eu] ?? 0;
        void limpo;
        const blob = /^[a-f0-9]{24}$/.test(id) ? await this.st.get<{ mime: string; dados: ArrayBuffer }>(`b:${id}`) : undefined;
        if (!blob) return resp(falha('midia_inexistente', 404));
        return new Response(blob.dados, { headers: { 'content-type': blob.mime, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline' } });
      }
      // ----- grupos -----
      case '/membros/add': {
        if (m.tipo !== 'grupo') return resp(falha('nao_e_grupo'));
        if (!this.membro(m, eu)!.admin) return resp(falha('so_admin', 403));
        if (m.fechada) return resp(falha('conversa_fechada', 403));
        const id = String(b.id);
        if (this.membro(m, id)) return jsonRes({ ok: true });
        if (m.membros.length >= MAX_GRUPO) return resp(falha('grupo_cheio'));
        m.membros.push({ id, apelido: String(b.apelido), admin: false, maior13: b.maior13 === true });
        m.limpo[id] = m.seq; // não vê o que foi dito antes de entrar
        m.lidos[id] = m.seq;
        await this.adicionar(m, { de: '', apelido: '', tipo: 'sistema', texto: `${String(b.apelido)} entrou no grupo.` });
        await this.difundirResumo(m);
        return jsonRes({ ok: true });
      }
      case '/membros/remover':
      case '/sair': {
        if (m.tipo !== 'grupo') return resp(falha('nao_e_grupo'));
        const sair = p === '/sair';
        const alvo = sair ? eu : String(b.id);
        const mbAlvo = this.membro(m, alvo);
        if (!mbAlvo) return resp(falha('membro_invalido', 404));
        if (!sair) {
          const eAdm = this.membro(m, eu)!.admin;
          if (!eAdm || (mbAlvo.admin && eu !== m.criador)) return resp(falha('so_admin', 403));
        }
        m.membros = m.membros.filter((x) => x.id !== alvo);
        this.enviar({ t: 'expulso', motivo: 'removido' }, alvo);
        for (const ws of this.state.getWebSockets(alvo)) {
          try {
            ws.close(4002, 'removido');
          } catch {
            // já fechado
          }
        }
        if (!m.membros.length) {
          await this.st.deleteAll();
          this.meta = null;
          return jsonRes({ ok: true, vazio: true });
        }
        if (!m.membros.some((x) => x.admin)) m.membros[0].admin = true;
        await this.adicionar(m, { de: '', apelido: '', tipo: 'sistema', texto: sair ? `${mbAlvo.apelido} saiu do grupo.` : `${mbAlvo.apelido} foi removido do grupo.` });
        await this.difundirResumo(m);
        return jsonRes({ ok: true });
      }
      case '/admin': {
        if (m.tipo !== 'grupo') return resp(falha('nao_e_grupo'));
        if (!this.membro(m, eu)!.admin) return resp(falha('so_admin', 403));
        const alvo = this.membro(m, String(b.id));
        if (!alvo) return resp(falha('membro_invalido', 404));
        alvo.admin = true;
        await this.salvar(m);
        await this.difundirResumo(m);
        return jsonRes({ ok: true });
      }
      case '/nome': {
        if (m.tipo !== 'grupo') return resp(falha('nao_e_grupo'));
        if (!this.membro(m, eu)!.admin) return resp(falha('so_admin', 403));
        const nome = nomeGrupoValido(b.nome, MAX_NOME_GRUPO);
        if (!nome) return resp(falha('nome_invalido'));
        m.nome = nome;
        await this.salvar(m);
        await this.difundirResumo(m);
        return jsonRes({ ok: true });
      }
    }
    return jsonRes({ codigo: 'nao_encontrado' }, 404);
  }

  /** Liga um WebSocket (separado de fetch() para ser testável). */
  async ligar(ws: WsLike, conta: string): Promise<void> {
    const m = await this.carregar();
    if (!m || !this.membro(m, conta)) return;
    this.state.acceptWebSocket(ws, [conta]);
    ws.serializeAttachment?.({ conta });
    const c = m.chamada;
    // TURN não é provisionado ao abrir o chat: só é gerado quando uma chamada realmente começa.
    ws.send(JSON.stringify({ t: 'oi', resumo: await this.resumo(m, conta), ligacao: c ? { video: c.video, de: c.de, estado: c.estado } : undefined, stun: STUN } satisfies MsgSocialServidor));
  }

  async webSocketMessage(ws: WsLike, raw: string | ArrayBuffer): Promise<void> {
    const conta = (ws.deserializeAttachment?.() as { conta?: string } | undefined)?.conta;
    const m = await this.carregar();
    if (!conta || !m || typeof raw !== 'string' || raw.length > 40_000) return;
    let msg: MsgSocialCliente;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const erro = (f: Falha) => {
      try {
        ws.send(JSON.stringify({ t: 'erro', codigo: f.erro, msg: MSG_ERRO[f.erro] ?? f.erro } satisfies MsgSocialServidor));
      } catch {
        // socket morrendo
      }
    };
    const falhou = (r: unknown): r is Falha => !!r && typeof r === 'object' && 'erro' in r && 'status' in r;
    switch (msg?.t) {
      case 'msg': {
        const r = await this.opEnviarTexto(m, conta, { texto: msg.texto });
        if (falhou(r)) erro(r);
        return;
      }
      case 'frase': {
        const r = await this.opEnviarTexto(m, conta, { frase: msg.frase });
        if (falhou(r)) erro(r);
        return;
      }
      case 'digitando': {
        const t = this.now();
        if (m.fechada || t - (this.digitou.get(conta) ?? 0) < DIGITANDO_MS / 2 || this.restrita(m)) return;
        this.digitou.set(conta, t);
        this.enviarMenos({ t: 'digitando', de: conta }, conta);
        return;
      }
      case 'lido': {
        const r = this.opLido(m, conta, msg.ate);
        if (r instanceof Promise) await r;
        else erro(r);
        return;
      }
      case 'apagar': {
        const r = await this.opApagar(m, conta, msg.id);
        if (falhou(r)) erro(r);
        return;
      }
      case 'chamar':
      case 'aceitar':
      case 'recusar':
      case 'desligar':
      case 'oferta':
      case 'resposta':
      case 'ice': {
        const r = await this.opLigacao(m, conta, msg, ws);
        if (r) erro(r);
        return;
      }
    }
  }

  async webSocketClose(ws: WsLike): Promise<void> {
    const conta = (ws.deserializeAttachment?.() as { conta?: string } | undefined)?.conta;
    const m = await this.carregar();
    if (!conta || !m?.chamada) return;
    const restam = this.state.getWebSockets(conta).filter((w) => w !== ws && (w.readyState === undefined || w.readyState === 1));
    if (restam.length) return;
    if (m.chamada.de === conta || this.membro(m, conta)) await this.encerrarChamada(m, 'saiu', conta);
  }

  async webSocketError(ws: WsLike): Promise<void> {
    await this.webSocketClose(ws);
  }

  /** Alarme: apaga mensagens temporárias vencidas, encerra chamada que ninguém atendeu e limpa mídia de denúncias antigas. */
  async alarm(): Promise<void> {
    this.alarmeEm = null;
    const m = await this.carregar();
    if (!m) return;
    const t = this.now();
    const vencidas = await this.st.list!<{ k: 'm' | 'c' | 'r'; ref: number | string }>({ prefix: 'e:', end: `e:${pad(t + 1, 15)}`, limit: 200 });
    const expirou: number[] = [];
    for (const [chave, e] of vencidas) {
      await this.st.delete(chave);
      if (e.k === 'm') {
        const msg = await this.st.get<Mensagem>(kMsg(Number(e.ref)));
        if (msg) {
          if (msg.midia) await this.st.delete(`b:${msg.midia.id}`);
          await this.st.delete(kMsg(msg.id));
          expirou.push(msg.id);
        }
      } else if (e.k === 'r') {
        await this.st.delete(`rb:${e.ref}`);
      } else if (e.k === 'c') {
        if (m.chamada?.estado === 'tocando' && m.chamada.ini === e.ref) await this.encerrarChamada(m, 'perdida', m.chamada.de);
      }
    }
    if (expirou.length) this.enviar({ t: 'expirou', ids: expirou });
    const prox = await this.st.list!<unknown>({ prefix: 'e:', limit: 1 });
    for (const chave of prox.keys()) await this.agendar(Number(chave.slice(2, 17)));
  }
}
