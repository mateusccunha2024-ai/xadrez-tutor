// Contador de Gold e Fragmentos (reutilizável). Mostra a cópia local (atualizada do servidor). O Gold é o alvo do "+Gold"
// que voa (missões e baú): o seletor é `#xt-moedas`. Fragmentos aparecem quando há algum (ou sempre, dentro da Loja).
// Sem conta, vira só um atalho "Loja". Só pode existir um por tela (id único).
import { useEffect, useState } from 'preact/hooks';
import { Contador, Icone, useGoldPendente } from '../../ui';
import { temConta } from '../../online/economia';
import { escutarPosse, saldoLocal, saldosLocais } from '../../online/posse';
import { atualizarCarteira } from '../../online/carteiraSync';
import './loja.css';

export const ID_MOEDAS = 'xt-moedas';

/** Gold = moeda ganha jogando (vale entre jogadores). Fragmentos = moeda comprada na Play (só na Loja do jogo). */
export const NOME_GOLD = 'Gold';
export const NOME_FRAG = 'Fragmentos';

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

export function useSaldos(atualizar = true): { gold: number; fragmentos: number } | null {
  const [s, setS] = useState(() => saldosLocais());
  useEffect(() => {
    setS(saldosLocais());
    const off = escutarPosse(() => setS(saldosLocais()));
    if (atualizar && temConta()) void atualizarCarteira();
    return off;
  }, []);
  return s;
}

/** Texto para leitor de tela, sem jargão: "120 Gold e 30 Fragmentos". */
export function rotuloSaldos(gold: number, fragmentos: number, comFrag = fragmentos > 0): string {
  const g = `${gold.toLocaleString('pt-BR')} ${NOME_GOLD}`;
  return comFrag ? `${g} e ${fragmentos.toLocaleString('pt-BR')} ${NOME_FRAG}` : g;
}

/** `semLink`: só os números (dentro da Loja). Padrão: toque abre a Loja. */
export function ContadorMoedas({ semLink = false, class: cls = '' }: { semLink?: boolean; class?: string }) {
  const conta = temConta();
  const s = useSaldos(!semLink);
  const voando = useGoldPendente(); // Gold que ainda está voando até aqui: o número sobe quando as moedas chegam
  if (!conta || s === null) {
    if (semLink) return null;
    return <a class={`lj-moedas lj-moedas--link ${cls}`} href="#/loja" aria-label="Abrir a Loja"><Icone de="star-fill" size={16} class="ico-inline" /> Loja</a>;
  }
  const comFrag = semLink || s.fragmentos > 0;
  const conteudo = (
    <>
      <span class="lj-moeda lj-moeda--gold" id={ID_MOEDAS}><Icone de="star-fill" size={16} class="ico-inline" /> <Contador valor={Math.max(0, s.gold - voando)} /><span class="lj-moeda__nome"> {NOME_GOLD}</span></span>
      {comFrag && <span class="lj-moeda lj-moeda--frag"><Icone de="diamond" size={16} class="ico-inline" /> <Contador valor={s.fragmentos} /><span class="lj-moeda__nome"> {NOME_FRAG}</span></span>}
    </>
  );
  const rotulo = rotuloSaldos(s.gold, s.fragmentos, comFrag);
  return semLink
    ? <span class={`lj-moedas ${cls}`} role="status" aria-label={rotulo}>{conteudo}</span>
    : <a class={`lj-moedas lj-moedas--link ${cls}`} href="#/loja" aria-label={`${rotulo}. Abrir a Loja`}>{conteudo}</a>;
}
