// Atualiza a cópia local da carteira (saldo + inventário) a partir do servidor. Falha de rede nunca derruba nada.
import { lerConta } from './api';
import { economia, normalizarCarteira, temConta, type Carteira } from './economia';
import { guardarPosse } from './posse';

// Vários cartões da Início pedem a carteira ao mesmo tempo: uma ida ao servidor serve a todos.
let emVoo: Promise<Carteira | null> | null = null;

export function atualizarCarteira(): Promise<Carteira | null> {
  const token = lerConta()?.token;
  if (!temConta() || !token) return Promise.resolve(null);
  if (emVoo) return emVoo;
  emVoo = (async () => {
    try {
      const c = normalizarCarteira(await economia.carteira(token));
      if (c) guardarPosse({ moedas: c.moedas, moedasGanhas: c.moedasGanhas, inventario: c.inventario });
      return c;
    } catch { return null; } finally { emVoo = null; }
  })();
  return emVoo;
}
