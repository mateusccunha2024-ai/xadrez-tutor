// Leilão: tela própria (fora da Loja) para comprar e vender itens entre jogadores com Gold, e fazer pedidos de compra.
// #/leilao abre em Comprar; ?aba=lances, ?aba=vender e ?aba=pedidos abrem direto na aba.
import { useState } from 'preact/hooks';
import { useLocation } from '../../app/router';
import { ContadorMoedas } from '../loja/ContadorMoedas';
import Mercado, { type AbaLeilao } from '../loja/Mercado';
import '../loja/loja.css';

const ABAS: AbaLeilao[] = ['comprar', 'lances', 'vender', 'pedidos'];

export default function Leilao() {
  const { query } = useLocation();
  const aba = ABAS.includes(query.aba as AbaLeilao) ? (query.aba as AbaLeilao) : 'comprar';
  const [msg, setMsg] = useState('');
  return (
    <div class="stack lj lj-leilao-tela">
      <div class="lj-topo">
        <h1 class="screen-title">Leilão</h1>
        <ContadorMoedas semLink />
      </div>
      <p class="lj-nota">Compre e venda itens com outros jogadores usando Gold. O jogo guarda o item enquanto ele está à venda, e a troca só acontece quando as duas partes estão certas.</p>
      <div class="sr-only" role="status" aria-live="polite">{msg}</div>
      {msg && <p class="lj-msg" aria-hidden="true">{msg}</p>}
      <Mercado avisar={setMsg} abaInicial={aba} />
      <p class="lj-nota">Trocar itens com amigos e enviar Gold ficam na <a href="#/loja">Loja</a>, em Entre jogadores.</p>
    </div>
  );
}
