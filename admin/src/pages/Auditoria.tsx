import { useEffect, useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, dataHora } from '../ui';

interface Registro { em: number; quem: string; alvo: string; acao: string; antes?: unknown; depois?: unknown }

export function Auditoria() {
  const [regs, setRegs] = useState<Registro[]>([]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  async function carregar(cursor?: string) {
    setCarregando(true); setErro('');
    try {
      const p = new URLSearchParams({ limite: '50' });
      if (cursor) p.set('cursor', cursor);
      const r = await req<{ registros: Registro[]; proximo: string | null }>('GET', `/auditoria?${p}`);
      setRegs((l) => (cursor ? [...l, ...r.registros] : r.registros)); setProximo(r.proximo);
    } catch (x) { setErro(msgErro(x)); } finally { setCarregando(false); }
  }
  useEffect(() => { void carregar(); }, []);
  return (
    <div>
      <h1>Auditoria</h1>
      <p class="mudo">Toda ação de administrador fica registrada (mais recentes primeiro).</p>
      <Botao variante="sec" onClick={() => void carregar()}>Atualizar</Botao>
      <Aviso erro={erro} />
      <div class="rolagem"><table>
        <caption class="sr-only">Registro de auditoria</caption>
        <thead><tr><th scope="col">Quando</th><th scope="col">Quem</th><th scope="col">Alvo</th><th scope="col">Ação</th><th scope="col">Antes → depois</th></tr></thead>
        <tbody>{regs.map((r, i) => (
          <tr key={i}>
            <td>{dataHora(r.em)}</td><td>{r.quem}</td><td>{r.alvo}</td><td><code>{r.acao}</code></td>
            <td><code class="quebra">{JSON.stringify(r.antes ?? null)} → {JSON.stringify(r.depois ?? null)}</code></td>
          </tr>
        ))}</tbody>
      </table></div>
      {!carregando && regs.length === 0 && !erro && <p class="mudo">Nada registrado ainda.</p>}
      {carregando && <p class="mudo" role="status">Carregando…</p>}
      {proximo && !carregando && <Botao variante="sec" onClick={() => void carregar(proximo)}>Carregar mais</Botao>}
    </div>
  );
}
