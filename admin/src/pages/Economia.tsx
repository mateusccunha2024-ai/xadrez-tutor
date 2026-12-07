import { useEffect, useState } from 'preact/hooks';
import { ErroApi, req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, Confirmacao, dataHora, deInputData, paraInputData, useCarga, type PedidoConfirmacao } from '../ui';

const TIPOS_ITEM = ['tabuleiro', 'pecas', 'tema', 'acessorio', 'efeito', 'moldura', 'titulo'];
const TIPOS_EVENTO = ['licao', 'exercicio', 'prova', 'puzzle', 'partida', 'vitoria', 'sequencia', 'bot', 'botv', 'perfeita'];
interface Item { id: string; tipo: string; nome: string; preco: number; ativo: boolean }
interface Pacote { productId: string; nome: string; moedas: number; ativo: boolean }
interface Missao { id: string; texto: string; meta: number; evento: string; moedas: number; xp: number }
interface Evento { nome: string; multiplicador: number; de?: number; ate: number }
interface Eco {
  itens: Item[]; pacotes: Pacote[]; missoesDiarias: Missao[]; missoesSemanais: Missao[]; qtdDiarias: number; qtdSemanais: number;
  limites: Record<string, { porChamada: number; porDia: number; intervaloSeg?: number }>; tetoMoedasDia: number; nivel: { base: number; passo: number }; evento: Evento | null;
}
interface RespEco { efetiva: Eco; personalizada: unknown; padrao: Eco; valida: boolean; erros: string[] }

/** Campo vazio vira NaN (o input mostra vazio) e trava o Salvar, em vez de virar 0 em silêncio. */
const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
const temVazio = (x: unknown): boolean => JSON.stringify(x, (_k, v: unknown) => (typeof v === 'number' && !Number.isFinite(v) ? '\u0000vazio' : v)).includes('\u0000vazio');
/** Forma mínima para o editor não quebrar; o servidor valida o resto. */
function pareceEco(x: unknown): x is Eco {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const e = x as Record<string, unknown>;
  return ['itens', 'pacotes', 'missoesDiarias', 'missoesSemanais'].every((k) => Array.isArray(e[k]))
    && typeof e.nivel === 'object' && e.nivel !== null && typeof e.limites === 'object' && e.limites !== null;
}

export function Economia() {
  const c = useCarga(() => req<RespEco>('GET', '/economia'), []);
  const [ed, setEd] = useState<Eco | null>(null);
  const [errosSrv, setErrosSrv] = useState<string[]>([]);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  const [json, setJson] = useState('');
  useEffect(() => { if (c.dados) { setEd(structuredClone(c.dados.efetiva)); setJson(JSON.stringify(c.dados.efetiva, null, 2)); } }, [c.dados]);

  if (c.carregando && !ed) return <p class="mudo" role="status">Carregando…</p>;
  if (!ed || !c.dados) return <Aviso erro={c.erro} />;
  const mudou = JSON.stringify(ed) !== JSON.stringify(c.dados.efetiva);
  const vazio = temVazio(ed);
  const set = (p: Partial<Eco>) => { const novo = { ...ed, ...p }; setEd(novo); setJson(JSON.stringify(novo, null, 2)); setOk(''); };

  async function salvar() {
    setOk(''); setErro(''); setErrosSrv([]);
    try { await req('POST', '/economia', { economia: ed }); setOk('Economia salva. Vale para todos agora.'); c.recarregar(); }
    catch (x) { setErro(msgErro(x)); if (x instanceof ErroApi && Array.isArray(x.extra.erros)) setErrosSrv(x.extra.erros as string[]); }
  }
  async function restaurar() {
    setOk(''); setErro(''); setErrosSrv([]);
    try { await req('POST', '/economia', { restaurar: true }); setOk('Voltou ao padrão do servidor.'); c.recarregar(); }
    catch (x) { setErro(msgErro(x)); }
  }
  const agora = Date.now();
  const doisx = (ms: number) => set({ evento: { nome: 'Moedas em dobro', multiplicador: 2, de: agora, ate: agora + ms } });
  const fimDeSemana = () => { const [de, ate] = proximoFimDeSemana(agora); set({ evento: { nome: 'Fim de semana em dobro', multiplicador: 2, de, ate } }); };

  return (
    <div>
      <h1>Economia e loja</h1>
      <Aviso erro={erro || c.erro} ok={ok} />
      {!c.dados.valida && <Aviso erro={`A economia personalizada guardada no servidor está inválida e foi ignorada (vale o padrão): ${c.dados.erros.join('; ')}`} />}
      {errosSrv.length > 0 && <div class="msg msg--erro" role="alert"><strong>O servidor recusou:</strong><ul>{errosSrv.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      <div class="barra" role="region" aria-label="Salvar">
        <Botao desabilitado={!mudou || vazio} onClick={() => void salvar()}>Salvar tudo</Botao>
        <Botao variante="sec" desabilitado={!mudou} onClick={() => { setEd(structuredClone(c.dados!.efetiva)); setJson(JSON.stringify(c.dados!.efetiva, null, 2)); setOk(''); }}>Descartar mudanças</Botao>
        <Botao variante="perigo" onClick={() => setConf({ titulo: 'Restaurar padrão', texto: 'Apagar a economia personalizada e voltar ao padrão do servidor (preços, itens, pacotes, missões e evento)?', confirmar: 'Restaurar padrão', acao: restaurar })}>Restaurar padrão…</Botao>
        {mudou && <span class="mudo">Há mudanças não salvas.</span>}
        {vazio && <span class="mudo" role="status">Há campo numérico vazio: preencha para salvar.</span>}
      </div>

      <Cartao titulo="Evento global (ex.: moedas em dobro)" id="ev">
        {ed.evento ? (
          <>
            <Campo rotulo="Nome"><input type="text" maxLength={60} value={ed.evento.nome} onInput={(e) => set({ evento: { ...ed.evento!, nome: (e.target as HTMLInputElement).value } })} /></Campo>
            <Campo rotulo="Multiplicador (1 a 10)"><input type="number" min={1} max={10} step="0.5" value={ed.evento.multiplicador} onInput={(e) => set({ evento: { ...ed.evento!, multiplicador: num((e.target as HTMLInputElement).value) } })} /></Campo>
            <Campo rotulo="Começa em"><input type="datetime-local" value={ed.evento.de ? paraInputData(ed.evento.de) : ''} onInput={(e) => { const v = deInputData((e.target as HTMLInputElement).value); set({ evento: { ...ed.evento!, de: v ?? undefined } }); }} /></Campo>
            <Campo rotulo="Termina em"><input type="datetime-local" value={paraInputData(ed.evento.ate)} onInput={(e) => { const v = deInputData((e.target as HTMLInputElement).value); if (v) set({ evento: { ...ed.evento!, ate: v } }); }} /></Campo>
            <p class="mudo">{ed.evento.ate <= agora ? 'Já terminou.' : ed.evento.de && ed.evento.de > agora ? `Agendado: começa ${dataHora(ed.evento.de)} e vai até ${dataHora(ed.evento.ate)}.` : `Valendo agora, até ${dataHora(ed.evento.ate)}.`} Só moedas ganhas (missões) são multiplicadas; compras não.</p>
            <Botao variante="sec" onClick={() => set({ evento: null })}>Encerrar evento</Botao>
          </>
        ) : (
          <>
            <p class="mudo">Nenhum evento configurado.</p>
            <div class="linha">
              <Botao onClick={() => doisx(24 * 3600_000)}>Dobro por 24 h</Botao>
              <Botao variante="sec" onClick={() => doisx(3 * 24 * 3600_000)}>Dobro por 3 dias</Botao>
              <Botao variante="sec" onClick={() => doisx(7 * 24 * 3600_000)}>Dobro por 7 dias</Botao>
              <Botao variante="sec" onClick={fimDeSemana}>Agendar o próximo fim de semana</Botao>
            </div>
          </>
        )}
      </Cartao>

      <Cartao titulo="Itens da loja (preços)" id="itens">
        <div class="rolagem"><table>
          <caption class="sr-only">Itens da loja</caption>
          <thead><tr><th scope="col">ID</th><th scope="col">Tipo</th><th scope="col">Nome</th><th scope="col">Preço</th><th scope="col">À venda</th><th scope="col"><span class="sr-only">Remover</span></th></tr></thead>
          <tbody>{ed.itens.map((it, i) => {
            const up = (p: Partial<Item>) => set({ itens: ed.itens.map((x, j) => (j === i ? { ...x, ...p } : x)) });
            return (
              <tr key={i}>
                <td><input aria-label="ID do item" value={it.id} onInput={(e) => up({ id: (e.target as HTMLInputElement).value })} /></td>
                <td><select aria-label="Tipo" value={it.tipo} onChange={(e) => up({ tipo: (e.target as HTMLSelectElement).value })}>{TIPOS_ITEM.map((t) => <option key={t}>{t}</option>)}</select></td>
                <td><input aria-label="Nome" value={it.nome} onInput={(e) => up({ nome: (e.target as HTMLInputElement).value })} /></td>
                <td><input aria-label="Preço" type="number" min={0} value={it.preco} onInput={(e) => up({ preco: num((e.target as HTMLInputElement).value) })} /></td>
                <td><input aria-label="À venda" type="checkbox" checked={it.ativo} onChange={(e) => up({ ativo: (e.target as HTMLInputElement).checked })} /></td>
                <td><Botao variante="sec" rotulo={`Remover item ${it.nome}`} onClick={() => set({ itens: ed.itens.filter((_, j) => j !== i) })}>Remover</Botao></td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <Botao variante="sec" onClick={() => set({ itens: [...ed.itens, { id: `item-${ed.itens.length + 1}`, tipo: 'tabuleiro', nome: 'Novo item', preco: 100, ativo: true }] })}>Adicionar item</Botao>
      </Cartao>

      <Cartao titulo="Pacotes de moedas" id="pacotes">
        <p class="mudo">O ID do produto precisa existir na Play Console.</p>
        <div class="rolagem"><table>
          <caption class="sr-only">Pacotes de moedas</caption>
          <thead><tr><th scope="col">ID do produto</th><th scope="col">Nome</th><th scope="col">Moedas</th><th scope="col">À venda</th><th scope="col"><span class="sr-only">Remover</span></th></tr></thead>
          <tbody>{ed.pacotes.map((p, i) => {
            const up = (q: Partial<Pacote>) => set({ pacotes: ed.pacotes.map((x, j) => (j === i ? { ...x, ...q } : x)) });
            return (
              <tr key={i}>
                <td><input aria-label="ID do produto" value={p.productId} onInput={(e) => up({ productId: (e.target as HTMLInputElement).value })} /></td>
                <td><input aria-label="Nome" value={p.nome} onInput={(e) => up({ nome: (e.target as HTMLInputElement).value })} /></td>
                <td><input aria-label="Moedas" type="number" min={1} value={p.moedas} onInput={(e) => up({ moedas: num((e.target as HTMLInputElement).value) })} /></td>
                <td><input aria-label="À venda" type="checkbox" checked={p.ativo} onChange={(e) => up({ ativo: (e.target as HTMLInputElement).checked })} /></td>
                <td><Botao variante="sec" rotulo={`Remover pacote ${p.nome}`} onClick={() => set({ pacotes: ed.pacotes.filter((_, j) => j !== i) })}>Remover</Botao></td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <Botao variante="sec" onClick={() => set({ pacotes: [...ed.pacotes, { productId: `moedas_${ed.pacotes.length + 1}`, nome: 'Novo pacote', moedas: 100, ativo: false }] })}>Adicionar pacote</Botao>
      </Cartao>

      <Missoes titulo="Missões diárias" campo="missoesDiarias" lista={ed.missoesDiarias} qtd={ed.qtdDiarias} onQtd={(n) => set({ qtdDiarias: n })} onLista={(l) => set({ missoesDiarias: l })} prefixo="d" />
      <Missoes titulo="Missões semanais" campo="missoesSemanais" lista={ed.missoesSemanais} qtd={ed.qtdSemanais} onQtd={(n) => set({ qtdSemanais: n })} onLista={(l) => set({ missoesSemanais: l })} prefixo="s" />

      <Cartao titulo="Outros ajustes" id="outros">
        <Campo rotulo="Teto diário de moedas vindas de missões"><input type="number" min={0} value={ed.tetoMoedasDia} onInput={(e) => set({ tetoMoedasDia: num((e.target as HTMLInputElement).value) })} /></Campo>
        <Campo rotulo="Curva de nível: XP base"><input type="number" min={1} value={ed.nivel.base} onInput={(e) => set({ nivel: { ...ed.nivel, base: num((e.target as HTMLInputElement).value) } })} /></Campo>
        <Campo rotulo="Curva de nível: passo"><input type="number" min={0} value={ed.nivel.passo} onInput={(e) => set({ nivel: { ...ed.nivel, passo: num((e.target as HTMLInputElement).value) } })} /></Campo>
        <details>
          <summary>Avançado: JSON completo (inclui limites por tipo de evento)</summary>
          <Campo rotulo="Economia (JSON)"><textarea rows={14} spellcheck={false} value={json} onInput={(e) => setJson((e.target as HTMLTextAreaElement).value)} /></Campo>
          <Botao variante="sec" onClick={() => {
            let novo: unknown;
            try { novo = JSON.parse(json); } catch { setErro('JSON ilegível.'); return; }
            if (!pareceEco(novo)) { setErro('JSON sem a forma da economia (precisa de itens, pacotes, missoesDiarias, missoesSemanais, nivel e limites).'); return; }
            setEd(novo); setErro(''); setOk('JSON aplicado ao editor. Falta salvar.');
          }}>Aplicar ao editor</Botao>
          <p class="mudo">O JSON acompanha o que está nos campos acima.</p>
        </details>
      </Cartao>
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </div>
  );
}

function Missoes({ titulo, campo, lista, qtd, onQtd, onLista, prefixo }: { titulo: string; campo: string; lista: Missao[]; qtd: number; onQtd(n: number): void; onLista(l: Missao[]): void; prefixo: string }) {
  return (
    <Cartao titulo={titulo} id={campo}>
      <Campo rotulo="Quantas valem por vez (sorteio pela data)"><input type="number" min={0} max={10} value={qtd} onInput={(e) => onQtd(num((e.target as HTMLInputElement).value))} /></Campo>
      <div class="rolagem"><table>
        <caption class="sr-only">{titulo}</caption>
        <thead><tr><th scope="col">ID</th><th scope="col">Texto</th><th scope="col">Evento</th><th scope="col">Meta</th><th scope="col">Moedas</th><th scope="col">XP</th><th scope="col"><span class="sr-only">Remover</span></th></tr></thead>
        <tbody>{lista.map((m, i) => {
          const up = (p: Partial<Missao>) => onLista(lista.map((x, j) => (j === i ? { ...x, ...p } : x)));
          return (
            <tr key={i}>
              <td><input aria-label="ID" value={m.id} onInput={(e) => up({ id: (e.target as HTMLInputElement).value })} /></td>
              <td><input aria-label="Texto" value={m.texto} onInput={(e) => up({ texto: (e.target as HTMLInputElement).value })} /></td>
              <td><select aria-label="Evento" value={m.evento} onChange={(e) => up({ evento: (e.target as HTMLSelectElement).value })}>{TIPOS_EVENTO.map((t) => <option key={t}>{t}</option>)}</select></td>
              <td><input aria-label="Meta" type="number" min={1} value={m.meta} onInput={(e) => up({ meta: num((e.target as HTMLInputElement).value) })} /></td>
              <td><input aria-label="Moedas" type="number" min={0} value={m.moedas} onInput={(e) => up({ moedas: num((e.target as HTMLInputElement).value) })} /></td>
              <td><input aria-label="XP" type="number" min={0} value={m.xp} onInput={(e) => up({ xp: num((e.target as HTMLInputElement).value) })} /></td>
              <td><Botao variante="sec" rotulo={`Remover missão ${m.texto}`} onClick={() => onLista(lista.filter((_, j) => j !== i))}>Remover</Botao></td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <Botao variante="sec" onClick={() => onLista([...lista, { id: `${prefixo}-nova-${lista.length + 1}`, texto: 'Nova missão', meta: 1, evento: 'licao', moedas: 10, xp: 10 }])}>Adicionar missão</Botao>
    </Cartao>
  );
}

/** Próximo sábado 00:00 até segunda 00:00, no horário de Brasília (UTC-3, sem horário de verão). Se já é fim de semana, vale este. */
export function proximoFimDeSemana(agora: number): [number, number] {
  const BR = 3 * 3600_000;
  const local = new Date(agora - BR);
  const dow = local.getUTCDay(); // 0 domingo … 6 sábado
  const meiaNoite = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + BR;
  const ate6 = dow === 6 ? 0 : dow === 0 ? -1 : 6 - dow;
  const de = meiaNoite + ate6 * 86_400_000;
  return [Math.max(de, agora), de + 2 * 86_400_000];
}
