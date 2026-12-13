// Ações de ADM usadas na ficha e na lista: dar baús e excluir conta.
import { useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo } from '../ui';

export function DarBaus({ ids, onFeito }: { ids: string[]; onFeito?(): void }) {
  const [bau, setBau] = useState<'madeira' | 'real'>('madeira');
  const [qtd, setQtd] = useState(1);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  async function dar() {
    setOk(''); setErro(''); setOcupado(true);
    let certos = 0;
    let falhas = 0;
    try {
      for (let i = 0; i < ids.length; i += 20) { // o servidor aceita 20 contas por pedido
        const r = await req<{ resultados: { estado: string }[] }>('POST', '/baus/dar', { ids: ids.slice(i, i + 20), bau, qtd, motivo: motivo.trim() });
        certos += r.resultados.filter((x) => x.estado === 'ok').length;
        falhas += r.resultados.filter((x) => x.estado !== 'ok').length;
      }
      setOk(`Baús entregues a ${certos} jogador(es)${falhas ? `; ${falhas} falharam` : ''}.`);
      onFeito?.();
    } catch (x) { setErro(`${msgErro(x)} (${certos} já receberam)`); } finally { setOcupado(false); }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void dar(); }}>
      <div class="linha">
        <Campo rotulo="Baú"><select value={bau} onChange={(e) => setBau((e.target as HTMLSelectElement).value as typeof bau)}><option value="madeira">Baú de Madeira</option><option value="real">Baú Real</option></select></Campo>
        <Campo rotulo="Quantidade"><input type="number" min={1} max={10} value={qtd} onInput={(e) => setQtd(Number((e.target as HTMLInputElement).value))} /></Campo>
        <Campo rotulo="Motivo (opcional)"><input type="text" maxLength={200} value={motivo} onInput={(e) => setMotivo((e.target as HTMLInputElement).value)} /></Campo>
      </div>
      <Botao tipo="submit" desabilitado={ocupado || !ids.length || !(qtd >= 1 && qtd <= 10)}>{ocupado ? 'Entregando…' : `Dar baús (${ids.length})`}</Botao>
      <Aviso erro={erro} ok={ok} />
    </form>
  );
}

/** Primeira confirmação: digitar o apelido. A segunda é o diálogo de quem chama. */
export function ExcluirConta({ apelido, onPedir }: { apelido: string; onPedir(motivo: string): void }) {
  const [nome, setNome] = useState('');
  const [motivo, setMotivo] = useState('');
  return (
    <>
      <p class="msg msg--erro">Não tem volta. Apaga perfil, e-mail, senha, progresso, foto, moedas, itens e rankings, e troca as mensagens dele nos chats por “Conta excluída”.</p>
      <Campo rotulo={`Digite o apelido (${apelido}) para liberar`}><input type="text" autocomplete="off" value={nome} onInput={(e) => setNome((e.target as HTMLInputElement).value)} /></Campo>
      <Campo rotulo="Motivo (obrigatório)"><input type="text" maxLength={200} value={motivo} onInput={(e) => setMotivo((e.target as HTMLInputElement).value)} /></Campo>
      <Botao variante="perigo" desabilitado={nome !== apelido || motivo.trim().length < 3} onClick={() => onPedir(motivo.trim())}>Excluir conta…</Botao>
    </>
  );
}
