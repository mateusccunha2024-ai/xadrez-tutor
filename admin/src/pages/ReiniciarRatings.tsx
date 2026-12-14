// "Reiniciar ratings": todos os ritmos de todas as contas voltam a 100 (RD 350).
// Dupla confirmação (digitar a frase + diálogo). Cada conta guarda cópia antes; "Desfazer" com o mesmo código volta tudo.
import { useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, Confirmacao, type PedidoConfirmacao } from '../ui';

const FRASE = 'REINICIAR RATINGS';
interface Pagina { feitas: number; repetidas: number; falhas: number; proximo: string | null }

export function ReiniciarRatings() {
  const [frase, setFrase] = useState('');
  const [lote, setLote] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  const [rodando, setRodando] = useState('');
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const loteOk = /^[\w-]{8,40}$/.test(lote);

  async function rodar(desfazer: boolean) {
    setErro(''); setOk('');
    const tot = { feitas: 0, repetidas: 0, falhas: 0 };
    let cursor: string | null = '';
    try {
      do {
        setRodando(`${desfazer ? 'Desfazendo' : 'Reiniciando'}… ${tot.feitas} conta(s)`);
        const r: Pagina = await req<Pagina>('POST', '/ratings/reiniciar', { confirmacao: FRASE, lote, desfazer, cursor });
        tot.feitas += r.feitas; tot.repetidas += r.repetidas; tot.falhas += r.falhas;
        cursor = r.proximo;
      } while (cursor);
      setOk(`${desfazer ? 'Desfeito' : 'Reiniciado'} em ${tot.feitas} conta(s).${tot.repetidas ? ` ${tot.repetidas} já estavam assim.` : ''}${tot.falhas ? ` ${tot.falhas} falharam: rode de novo com o mesmo código (quem já foi é pulado).` : ''} Guarde o código ${lote} para desfazer.`);
    } catch (x) { setErro(`${msgErro(x)} Rode de novo com o mesmo código: quem já foi é pulado.`); } finally { setRodando(''); setFrase(''); }
  }

  return (
    <Cartao titulo="Reiniciar ratings de todos" id="reiniciar-ratings">
      <p class="mudo">Todos os ritmos (Bullet, Blitz, Rápida, Diária) de todas as contas voltam a 100, como conta nova. Antes, cada conta guarda uma cópia do rating; “Desfazer” com o mesmo código devolve tudo.</p>
      <Aviso erro={erro} ok={ok} />
      <Campo rotulo="Código desta ação (guarde: serve para desfazer)">
        <span class="linha">
          <input type="text" maxLength={40} spellcheck={false} value={lote} onInput={(e) => setLote((e.target as HTMLInputElement).value.trim())} />
          <Botao variante="sec" onClick={() => setLote(`r-${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`)}>Gerar código</Botao>
        </span>
      </Campo>
      <Campo rotulo={`1ª confirmação: digite ${FRASE}`}>
        <input type="text" spellcheck={false} autocomplete="off" value={frase} onInput={(e) => setFrase((e.target as HTMLInputElement).value)} />
      </Campo>
      <div class="linha">
        <Botao variante="perigo" desabilitado={frase !== FRASE || !loteOk || !!rodando}
          onClick={() => setConf({ titulo: 'Reiniciar todos os ratings?', texto: `2ª confirmação: o rating de TODAS as contas volta a 100 em todos os ritmos. Código para desfazer: ${lote}.`, confirmar: 'Reiniciar todos', acao: () => rodar(false) })}>Reiniciar ratings…</Botao>
        <Botao variante="sec" desabilitado={frase !== FRASE || !loteOk || !!rodando}
          onClick={() => setConf({ titulo: 'Desfazer o reinício?', texto: `Volta o rating de antes em todas as contas reiniciadas com o código ${lote}.`, confirmar: 'Desfazer', acao: () => rodar(true) })}>Desfazer…</Botao>
      </div>
      {rodando && <p class="mudo" role="status">{rodando}</p>}
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </Cartao>
  );
}
