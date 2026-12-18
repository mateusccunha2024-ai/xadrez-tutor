// Histórico de moedas (últimas movimentações da carteira do servidor). Só com conta; sem conta a seção some.
import { useEffect, useState } from 'preact/hooks';
import { Card } from '../../ui';
import { lerConta } from '../../online/api';
import { economia, normalizarCarteira, normalizarHistorico, rotuloMotivo, temConta, type MovMoeda } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { catalogoLocal } from '../loja/catalogo';
import '../loja/loja.css';

const NOMES = new Map(catalogoLocal().map((i) => [i.id, i.nome]));
export const dataCurta = (em: number): string => new Date(em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function HistoricoMoedas() {
  const conta = temConta();
  const [lista, setLista] = useState<MovMoeda[] | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    const token = lerConta()?.token;
    if (!conta || !token) return;
    let vivo = true;
    void (async () => {
      try {
        const c = normalizarCarteira(await economia.carteira(token));
        if (!vivo || !c) return;
        guardarPosse({ moedas: c.moedas, moedasGanhas: c.moedasGanhas, inventario: c.inventario });
        setLista(normalizarHistorico(c.historicoMoedas));
      } catch { if (vivo) setErro(true); }
    })();
    return () => { vivo = false; };
  }, []);
  if (!conta) return null;
  return (
    <Card title="Histórico de Gold e Fragmentos">
      {erro && <p class="lj-nota">Não deu para carregar agora. Tente abrir o Perfil de novo mais tarde.</p>}
      {!erro && lista === null && <p class="lj-nota" aria-busy="true">Carregando…</p>}
      {lista && lista.length === 0 && <p class="lj-nota">Nada por aqui ainda. Missões e o baú diário rendem o seu primeiro Gold.</p>}
      {lista && lista.length > 0 && (
        <ul class="lj-hist" aria-label="Últimas movimentações de Gold e Fragmentos">
          {lista.slice(0, 20).map((m, i) => (
            <li key={`${m.em}-${i}`}>
              <span>{rotuloMotivo(m.motivo, (id) => NOMES.get(id))}<small class="lj-hist__d">{dataCurta(m.em)}</small></span>
              <span class={`lj-hist__v${m.delta > 0 ? ' lj-hist__v--mais' : ''}`} aria-label={`${m.delta > 0 ? 'mais' : 'menos'} ${Math.abs(m.delta)}, saldo total ${m.saldo}`}>
                {m.delta > 0 ? '+' : '−'}{Math.abs(m.delta).toLocaleString('pt-BR')}<small class="lj-hist__s">saldo {m.saldo.toLocaleString('pt-BR')}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
