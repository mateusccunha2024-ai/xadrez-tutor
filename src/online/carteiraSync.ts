// Atualiza a cópia local da carteira (saldo + inventário) a partir do servidor. Falha de rede nunca derruba nada.
import { lerConta } from './api';
import { economia, normalizarCarteira, temConta, type Carteira } from './economia';
import { guardarPosse } from './posse';

export async function atualizarCarteira(): Promise<Carteira | null> {
  const token = lerConta()?.token;
  if (!temConta() || !token) return null;
  try {
    const c = normalizarCarteira(await economia.carteira(token));
    if (c) guardarPosse({ moedas: c.moedas, moedasGanhas: c.moedasGanhas, inventario: c.inventario });
    return c;
  } catch { return null; }
}
