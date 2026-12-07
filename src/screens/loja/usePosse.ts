import { useEffect, useState } from 'preact/hooks';
import { escutarPosse, lerPosse } from '../../online/posse';
import { temConta } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';

/** Saldo e inventário da conta (cópia local, atualizada do servidor ao montar). Sem conta: vazio. */
export function usePosse(atualizar = true): { moedas: number | null; inventario: string[]; conta: boolean } {
  const [p, setP] = useState(() => lerPosse());
  useEffect(() => {
    setP(lerPosse());
    const off = escutarPosse(() => setP(lerPosse()));
    if (atualizar && temConta()) void atualizarCarteira();
    return off;
  }, []);
  return { moedas: p?.moedas ?? null, inventario: p?.inventario ?? [], conta: temConta() };
}
