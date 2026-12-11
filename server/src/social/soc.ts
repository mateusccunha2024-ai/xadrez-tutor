import { jsonRes, type DOState2 } from '../online/do';
import { MAX_AMIGOS, MAX_PEDIDOS } from './protocol';

export interface Par { id: string; apelido: string }
export interface Pedido extends Par { em: number }
export interface SocRec {
  maior13: boolean | null;
  amigos: (Par & { desde: number })[];
  recebidos: Pedido[];
  enviados: Pedido[];
  conversas: { id: string; tipo: 'dm' | 'grupo' }[];
  codigo?: { c: string; ate: number };
}
const vazio = (): SocRec => ({ maior13: null, amigos: [], recebidos: [], enviados: [], conversas: [] });

/** Parte social do Durable Object `Conta` (rotas internas /soc/*). `bloqueados` = ids que esta conta bloqueou. */
export async function socFetch(state: DOState2, op: string, b: Record<string, any>, bloqueados: string[], agora: number): Promise<Response> {
  const s = (await state.storage.get<SocRec>('soc')) ?? vazio();
  const gravar = () => state.storage.put('soc', s);
  const id = typeof b.id === 'string' ? b.id : '';
  const apelido = typeof b.apelido === 'string' ? b.apelido : '';
  const sem = (lista: Par[]) => lista.filter((x) => x.id !== id);
  switch (op) {
    case 'get':
      return jsonRes(s);
    case 'idade': {
      if (typeof b.maior13 !== 'boolean') return jsonRes({ codigo: 'corpo_invalido' }, 400);
      // ADM (a pedido do responsável): muda para qualquer lado. `adm` só chega pelo ADM v2; a rota do jogador não repassa.
      if (b.adm === true) {
        s.maior13 = b.maior13;
        await gravar();
        return jsonRes({ maior13: s.maior13 });
      }
      // jogador: "sim" nunca volta a "não"; "não" para "sim" só pela administração (a criança não destrava o chat sozinha)
      if (s.maior13 === true) return jsonRes({ maior13: true });
      if (s.maior13 === false && b.maior13 === true) return jsonRes({ codigo: 'idade_travada' }, 403);
      if (s.maior13 === false && b.maior13 === false) return jsonRes({ maior13: false });
      s.maior13 = b.maior13;
      await gravar();
      return jsonRes({ maior13: s.maior13 });
    }
    case 'recebido': {
      // alguém pediu amizade a esta conta
      if (bloqueados.includes(id)) return jsonRes({ estado: 'enviado' }); // bloqueado não vê nada (e não descobre)
      if (s.amigos.some((x) => x.id === id)) return jsonRes({ estado: 'amigos' });
      if (s.enviados.some((x) => x.id === id)) {
        // os dois pediram: vira amizade
        s.enviados = sem(s.enviados) as Pedido[];
        s.amigos.push({ id, apelido, desde: agora });
        await gravar();
        return jsonRes({ estado: 'amigos' });
      }
      if (!s.recebidos.some((x) => x.id === id)) {
        if (s.recebidos.length >= MAX_PEDIDOS) return jsonRes({ estado: 'enviado' });
        s.recebidos.push({ id, apelido, em: agora });
        await gravar();
      }
      return jsonRes({ estado: 'enviado' });
    }
    case 'enviado': {
      // eu pedi (add) ou foi cancelado/recusado (add=false)
      s.enviados = sem(s.enviados) as Pedido[];
      if (b.add === true) {
        if (s.enviados.length >= MAX_PEDIDOS) return jsonRes({ codigo: 'limite_pedidos' }, 400);
        s.enviados.push({ id, apelido, em: agora });
      }
      await gravar();
      return jsonRes({ ok: true });
    }
    case 'amigo-add': {
      // confirma amizade (aceitei um pedido, ou aceitaram o meu)
      s.recebidos = sem(s.recebidos) as Pedido[];
      s.enviados = sem(s.enviados) as Pedido[];
      if (!s.amigos.some((x) => x.id === id)) {
        if (s.amigos.length >= MAX_AMIGOS) return jsonRes({ codigo: 'limite_amigos' }, 400);
        s.amigos.push({ id, apelido, desde: agora });
      }
      await gravar();
      return jsonRes({ ok: true });
    }
    case 'aceitar': {
      if (!s.recebidos.some((x) => x.id === id)) return jsonRes({ codigo: 'pedido_inexistente' }, 404);
      if (s.amigos.length >= MAX_AMIGOS) return jsonRes({ codigo: 'limite_amigos' }, 400);
      s.recebidos = sem(s.recebidos) as Pedido[];
      if (!s.amigos.some((x) => x.id === id)) s.amigos.push({ id, apelido, desde: agora });
      await gravar();
      return jsonRes({ ok: true });
    }
    case 'recusar':
    case 'remover': {
      // remove amizade e qualquer pedido pendente com esse id
      s.recebidos = sem(s.recebidos) as Pedido[];
      s.enviados = sem(s.enviados) as Pedido[];
      s.amigos = sem(s.amigos) as SocRec['amigos'];
      await gravar();
      return jsonRes({ ok: true });
    }
    case 'conversa': {
      s.conversas = s.conversas.filter((x) => x.id !== b.conversa);
      if (b.add === true) s.conversas.push({ id: String(b.conversa), tipo: b.tipo === 'grupo' ? 'grupo' : 'dm' });
      await gravar();
      return jsonRes({ ok: true });
    }
    case 'codigo': {
      s.codigo = { c: String(b.c), ate: Number(b.ate) };
      await gravar();
      return jsonRes({ ok: true });
    }
  }
  return jsonRes({ codigo: 'nao_encontrado' }, 404);
}
