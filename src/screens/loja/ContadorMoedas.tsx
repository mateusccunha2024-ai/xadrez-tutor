// Contador de moedas (reutilizável). Mostra o saldo da cópia local (atualizada do servidor) e é o alvo do "+moedas" que voa
// (missões e baú): o seletor é `#xt-moedas`. Sem conta, vira só um atalho "Loja". Só pode existir um por tela (id único).
import { useEffect, useState } from 'preact/hooks';
import { Contador, Icone } from '../../ui';
import { temConta } from '../../online/economia';
import { escutarPosse, saldoLocal } from '../../online/posse';
import { atualizarCarteira } from '../../online/carteiraSync';
import './loja.css';

export const ID_MOEDAS = 'xt-moedas';

export function useSaldo(atualizar = true): number | null {
  const [s, setS] = useState<number | null>(() => saldoLocal());
  useEffect(() => {
    setS(saldoLocal());
    const off = escutarPosse(() => setS(saldoLocal()));
    if (atualizar && temConta()) void atualizarCarteira();
    return off;
  }, []);
  return s;
}

/** `semLink`: só o número (dentro da Loja). Padrão: toque abre a Loja. */
export function ContadorMoedas({ semLink = false, class: cls = '' }: { semLink?: boolean; class?: string }) {
  const conta = temConta();
  const saldo = useSaldo(!semLink);
  if (!conta || saldo === null) {
    if (semLink) return null;
    return <a class={`lj-moedas lj-moedas--link ${cls}`} href="#/loja" aria-label="Abrir a Loja"><Icone de="star-fill" size={16} class="ico-inline" /> Loja</a>;
  }
  const conteudo = <><Icone de="star-fill" size={16} class="ico-inline" /> <Contador valor={saldo} /></>;
  const rotulo = `${saldo} moedas`;
  return semLink
    ? <span class={`lj-moedas ${cls}`} id={ID_MOEDAS} role="status" aria-label={rotulo}>{conteudo}</span>
    : <a class={`lj-moedas lj-moedas--link ${cls}`} id={ID_MOEDAS} href="#/loja" aria-label={`${rotulo}. Abrir a Loja`}>{conteudo}</a>;
}
