import { useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao } from '../ui';
import { RARIDADE_NOME, TITULOS_ADM } from '../../../src/progress/titulos';
import type { ResumoUsuario } from './Usuarios';
import { Icone } from '../../../src/ui/icons';

/** Presentes: títulos exclusivos que só a administração dá (Primeira Dama, Tirano, Lucas Demolidor, Destruidor De Betas). */
export function Presentes() {
  const [q, setQ] = useState('');
  const [achados, setAchados] = useState<ResumoUsuario[] | null>(null);
  const [sel, setSel] = useState<{ id: string; apelido: string; dados: string[] } | null>(null);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function rodar(f: () => Promise<void>) {
    setOk(''); setErro(''); setOcupado(true);
    try { await f(); } catch (x) { setErro(msgErro(x)); } finally { setOcupado(false); }
  }
  const buscar = () => rodar(async () => {
    const termo = q.trim();
    if (!termo) return;
    const r = await req<{ usuarios: ResumoUsuario[] }>('GET', `/usuarios?${new URLSearchParams({ q: termo, limite: '50' })}`);
    setAchados(r.usuarios);
    if (r.usuarios.length === 1) await escolher(r.usuarios[0].id);
  });
  async function escolher(id: string) {
    const u = await req<{ id: string; apelido: string; dados?: string[] }>('GET', `/usuarios/${id}`);
    setSel({ id: u.id, apelido: u.apelido, dados: u.dados ?? [] });
  }
  const mudar = (tid: string, nome: string, dar: boolean) => rodar(async () => {
    if (!sel) return;
    const r = await req<{ dados: string[] }>('POST', `/usuarios/${sel.id}/dados`, { item: `t:${tid}`, dar });
    setSel({ ...sel, dados: r.dados });
    setOk(dar ? `${nome} dado a ${sel.apelido}.` : `${nome} tirado de ${sel.apelido}.`);
  });

  return (
    <div>
      <h1>Presentes</h1>
      <p class="mudo">Títulos exclusivos: não se ganham jogando nem se compram. Só a administração dá.</p>
      <Cartao titulo="Títulos exclusivos" id="exclusivos">
        <ul class="lista lista--cards">
          {TITULOS_ADM.map((t) => <li key={t.id}><span><span aria-hidden="true"><Icone de={t.icone} size={18} /></span> <strong>{t.nome}</strong></span> <span class="selo">{RARIDADE_NOME[t.raridade]}</span></li>)}
        </ul>
      </Cartao>
      <Cartao titulo="Dar ou tirar" id="dar">
        <form class="linha" role="search" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
          <Campo rotulo="Apelido do jogador"><input type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></Campo>
          <Botao tipo="submit" desabilitado={ocupado || !q.trim()}>Buscar</Botao>
        </form>
        {achados && achados.length === 0 && <p class="mudo">Ninguém encontrado com esse apelido.</p>}
        {achados && achados.length > 1 && (
          <ul class="lista">{achados.map((u) => <li key={u.id}><span>{u.apelido}</span> <Botao variante="sec" onClick={() => void rodar(() => escolher(u.id))}>Escolher</Botao></li>)}</ul>
        )}
        <Aviso erro={erro} ok={ok} />
        {sel && (
          <>
            <h3>Jogador: <a href={`#/usuarios/${sel.id}`}>{sel.apelido}</a></h3>
            <ul class="lista lista--cards">
              {TITULOS_ADM.map((t) => {
                const tem = sel.dados.includes(`t:${t.id}`);
                return (
                  <li key={t.id}>
                    <span><span aria-hidden="true"><Icone de={t.icone} size={18} /></span> {t.nome} {tem && <span class="selo selo--ok">tem</span>}</span>
                    {tem
                      ? <Botao variante="sec" desabilitado={ocupado} rotulo={`Tirar ${t.nome} de ${sel.apelido}`} onClick={() => void mudar(t.id, t.nome, false)}>Tirar</Botao>
                      : <Botao desabilitado={ocupado} rotulo={`Dar ${t.nome} a ${sel.apelido}`} onClick={() => void mudar(t.id, t.nome, true)}>Dar</Botao>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Cartao>
    </div>
  );
}
