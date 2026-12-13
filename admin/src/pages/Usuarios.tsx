import { useEffect, useRef, useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, quando } from '../ui';
import { DarBaus } from './Acoes';

export interface ResumoUsuario {
  id: string; apelido: string; visto: number | null; online: boolean; jogoId: string | null; atividade: { nivel: number; licao: string } | null;
  rating: number; partidas: number; suspensao: { ate: number | null } | null; titulo: string | null; moedas: number; xp: number; denuncias: number; temSenha: boolean;
}

export function Usuarios() {
  const [q, setQ] = useState('');
  const [termo, setTermo] = useState('');
  const [lista, setLista] = useState<ResumoUsuario[]>([]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [soOnline, setSoOnline] = useState(false);
  const [soSusp, setSoSusp] = useState(false);
  const [rodada, setRodada] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const ultimo = useRef(0);

  async function buscar(cursor?: string) {
    const meu = ++ultimo.current;
    setCarregando(true); setErro('');
    try {
      const p = new URLSearchParams({ limite: '50' });
      if (termo) p.set('q', termo);
      if (cursor) p.set('cursor', cursor);
      const r = await req<{ usuarios: ResumoUsuario[]; proximo: string | null }>('GET', `/usuarios?${p}`);
      if (meu !== ultimo.current) return; // resposta velha: outra busca já começou
      setLista((l) => (cursor ? [...l, ...r.usuarios] : r.usuarios));
      setProximo(r.proximo);
    } catch (x) { if (meu === ultimo.current) setErro(msgErro(x)); } finally { if (meu === ultimo.current) setCarregando(false); }
  }
  useEffect(() => { setLista([]); void buscar(); }, [termo, rodada]);

  const vistos = lista.filter((u) => (!soOnline || u.online) && (!soSusp || u.suspensao));
  return (
    <div>
      <h1>Usuários</h1>
      <form class="linha" role="search" onSubmit={(e) => { e.preventDefault(); setTermo(q.trim()); setRodada((n) => n + 1); }}>
        <Campo rotulo="Buscar por apelido"><input type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit">Buscar</Botao>
      </form>
      <div class="linha">
        <label class="check"><input type="checkbox" checked={soOnline} onChange={(e) => setSoOnline((e.target as HTMLInputElement).checked)} /> Só online agora</label>
        <label class="check"><input type="checkbox" checked={soSusp} onChange={(e) => setSoSusp((e.target as HTMLInputElement).checked)} /> Só banidos</label>
      </div>
      <Aviso erro={erro} />
      {sel.length > 0 && (
        <Cartao titulo={`Dar baús a ${sel.length} selecionado(s)`} id="dar-baus">
          <DarBaus ids={sel} />
          <Botao variante="sec" onClick={() => setSel([])}>Limpar seleção</Botao>
        </Cartao>
      )}
      <div class="rolagem">
        <table>
          <caption class="sr-only">Usuários</caption>
          <thead><tr>
            <th scope="col"><input type="checkbox" aria-label="Selecionar todos da lista" checked={vistos.length > 0 && vistos.every((u) => sel.includes(u.id))} onChange={(e) => setSel((e.target as HTMLInputElement).checked ? [...new Set([...sel, ...vistos.map((u) => u.id)])] : sel.filter((x) => !vistos.some((u) => u.id === x)))} /></th>
            <th scope="col">Apelido</th><th scope="col">Estado</th><th scope="col">Rating</th><th scope="col">Partidas</th><th scope="col">Moedas</th><th scope="col">XP</th><th scope="col">Denúncias</th></tr></thead>
          <tbody>
            {vistos.map((u) => (
              <tr key={u.id}>
                <td><input type="checkbox" aria-label={`Selecionar ${u.apelido}`} checked={sel.includes(u.id)} onChange={() => setSel((s) => (s.includes(u.id) ? s.filter((x) => x !== u.id) : [...s, u.id]))} /></td>
                <th scope="row"><a href={`#/usuarios/${u.id}`}>{u.apelido}</a></th>
                <td>{u.suspensao ? <span class="selo selo--perigo">banido</span> : u.online ? <span class="selo selo--ok">online</span> : quando(u.visto)}{u.jogoId ? ' · em partida' : ''}{u.atividade ? ` · Escola: ${u.atividade.licao}` : ''}</td>
                <td>{u.rating}</td><td>{u.partidas}</td><td>{u.moedas}</td><td>{u.xp}</td><td>{u.denuncias}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!carregando && vistos.length === 0 && !erro && <p class="mudo">Nenhum usuário encontrado nesta página.</p>}
      {carregando && <p class="mudo" role="status">Carregando…</p>}
      {proximo && !carregando && <Botao variante="sec" onClick={() => void buscar(proximo)}>Carregar mais</Botao>}
      {termo && proximo && <p class="mudo">A busca olha uma página do índice por vez: se não achou, carregue mais.</p>}
    </div>
  );
}
