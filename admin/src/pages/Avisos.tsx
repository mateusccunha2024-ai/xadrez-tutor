import { useEffect, useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, Confirmacao, dataHora, deInputData, paraInputData, useCarga, type PedidoConfirmacao } from '../ui';

interface AvisoGlobal { texto: string; ate: number; em?: number }

export function Avisos() {
  const c = useCarga(() => req<{ aviso: AvisoGlobal | null }>('GET', '/aviso'), []);
  const [texto, setTexto] = useState('');
  const [ate, setAte] = useState(paraInputData(Date.now() + 24 * 3600_000));
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  useEffect(() => { if (c.dados?.aviso) { setTexto(c.dados.aviso.texto); setAte(paraInputData(c.dados.aviso.ate)); } }, [c.dados]);

  const ateMs = deInputData(ate);
  const valido = texto.trim().length >= 1 && texto.length <= 300 && ateMs !== null && ateMs > Date.now() && ateMs <= Date.now() + 90 * 86_400_000;
  async function gravar(corpo: unknown, msg: string) {
    setOk(''); setErro('');
    try { await req('POST', '/aviso', corpo); setOk(msg); c.recarregar(); } catch (x) { setErro(msgErro(x)); }
  }
  const atual = c.dados?.aviso;
  return (
    <div>
      <h1>Aviso global</h1>
      <Aviso erro={erro || c.erro} ok={ok} />
      <Cartao titulo="No ar agora" id="agora">
        {atual ? <><p>“{atual.texto}”</p><p class="mudo">Até {dataHora(atual.ate)}.</p>
          <Botao variante="perigo" onClick={() => setConf({ titulo: 'Tirar aviso', texto: 'Tirar o aviso do ar para todos?', confirmar: 'Tirar do ar', acao: () => gravar({ remover: true }, 'Aviso removido.') })}>Tirar do ar…</Botao></>
          : <p class="mudo">Nenhum aviso.</p>}
      </Cartao>
      <Cartao titulo={atual ? 'Trocar aviso' : 'Novo aviso'} id="novo">
        <form onSubmit={(e) => { e.preventDefault(); if (valido) void gravar({ texto: texto.trim(), ate: ateMs }, 'Aviso publicado.'); }}>
          <Campo rotulo="Texto (até 300 letras)" dica={`${texto.length}/300`}><textarea rows={3} maxLength={300} value={texto} onInput={(e) => setTexto((e.target as HTMLTextAreaElement).value)} /></Campo>
          <Campo rotulo="Mostrar até" dica="No máximo 90 dias."><input type="datetime-local" value={ate} onInput={(e) => setAte((e.target as HTMLInputElement).value)} /></Campo>
          <Botao tipo="submit" desabilitado={!valido}>Publicar</Botao>
        </form>
      </Cartao>
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </div>
  );
}
