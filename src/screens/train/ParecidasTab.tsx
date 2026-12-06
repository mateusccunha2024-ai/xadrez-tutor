import { useState } from 'preact/hooks';
import { Button, Card, Skeleton } from '../../ui';
import { LESSONS } from '../../content/lessons';
import { themeName } from '../../content/puzzles';
import { getPuzzles } from '../../services';
import { acharParecidas, fenValida, type Candidata, type Parecida } from './similares';

const GLIFO: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const PALETA = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];
const INICIAL = '4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3';

function paraGrade(tab: string): string[] {
  const out: string[] = [];
  for (const ch of tab) { if (ch === '/') continue; if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(''); else out.push(ch); }
  while (out.length < 64) out.push('');
  return out.slice(0, 64);
}
function deGrade(g: string[]): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let s = '', vazias = 0;
    for (let c = 0; c < 8; c++) { const p = g[r * 8 + c]; if (!p) vazias++; else { if (vazias) s += vazias; vazias = 0; s += p; } }
    if (vazias) s += vazias;
    rows.push(s);
  }
  return rows.join('/');
}

/** Editor simples: toque numa peça da paleta e depois numa casa (toque de novo na mesma peça para apagar). */
export default function ParecidasTab() {
  const [grade, setGrade] = useState<string[]>(() => paraGrade(INICIAL));
  const [vez, setVez] = useState<'w' | 'b'>('w');
  const [peca, setPeca] = useState<string>('P');
  const [res, setRes] = useState<Parecida[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const fen = `${deGrade(grade)} ${vez} - - 0 1`;

  function toca(i: number) {
    const g = grade.slice();
    g[i] = g[i] === peca ? '' : peca === 'x' ? '' : peca;
    setGrade(g); setRes(null);
  }
  async function procurar() {
    setErro('');
    if (!fenValida(fen)) { setErro('Posição inválida: precisa de um rei de cada cor, sem peões na primeira ou última linha.'); return; }
    setBusy(true);
    try {
      const puzzles = await getPuzzles();
      const pool: Candidata[] = [
        ...puzzles.map((p) => ({ id: p.id, fen: p.fen, temas: p.themes, tipo: 'puzzle' as const, titulo: `Puzzle ${p.rating} · ${p.themes.slice(0, 2).map(themeName).join(', ')}` })),
        ...LESSONS.flatMap((l) => l.exercises.map((e) => ({ id: l.id, fen: e.fen, tipo: 'licao' as const, titulo: `Lição: ${l.title}` }))),
      ];
      await new Promise((r) => setTimeout(r, 20)); // deixa a tela respirar antes do cálculo
      setRes(acharParecidas(fen, pool, 8));
    } catch (e) { setErro(e instanceof Error ? e.message : 'Erro ao procurar'); } finally { setBusy(false); }
  }

  return (
    <div class="stack">
      <Card>
        <p class="muted">Monte uma posição e veja os puzzles e lições mais parecidos (material, peões e padrões).</p>
        <div class="editor" role="grid" aria-label="Editor de posição">
          {grade.map((p, i) => (
            <button key={i} type="button" role="gridcell" class={`editor__sq ${(Math.floor(i / 8) + i) % 2 ? 'editor__sq--d' : ''}`} aria-label={`Casa ${'abcdefgh'[i % 8]}${8 - Math.floor(i / 8)}${p ? `, ${p}` : ''}`} onClick={() => toca(i)}>{GLIFO[p] ?? ''}</button>
          ))}
        </div>
        <div class="chips" role="radiogroup" aria-label="Peça">
          {PALETA.map((p) => <button key={p} type="button" role="radio" class="chip" aria-pressed={peca === p} aria-checked={peca === p} onClick={() => setPeca(p)}>{GLIFO[p]}</button>)}
          <button type="button" class="chip" aria-pressed={peca === 'x'} onClick={() => setPeca('x')}>Apagar</button>
        </div>
        <div class="actions">
          <Button variant="secondary" onClick={() => { setVez(vez === 'w' ? 'b' : 'w'); setRes(null); }}>Vez: {vez === 'w' ? 'brancas' : 'pretas'}</Button>
          <Button variant="secondary" onClick={() => { setGrade(paraGrade('8/8/8/8/8/8/8/8')); setRes(null); }}>Limpar</Button>
          <Button onClick={() => void procurar()} disabled={busy}>Achar parecidos</Button>
        </div>
        {erro && <p class="muted" role="alert">{erro}</p>}
      </Card>
      {busy && <Skeleton />}
      {res && (res.length === 0 ? <p class="muted">Nada parecido encontrado.</p> : (
        <ul class="lesson-list" aria-label="Mais parecidos">
          {res.map((r) => (
            <li key={`${r.tipo}-${r.id}-${r.fen}`}>
              <a class="lesson-row" href={`#/train?aba=${r.tipo === 'puzzle' ? 'puzzles' : 'licoes'}&id=${r.id}`}>
                <span>{r.titulo}</span><strong style={{ marginLeft: 'auto' }}>{Math.round(r.nota * 100)}%</strong>
              </a>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
