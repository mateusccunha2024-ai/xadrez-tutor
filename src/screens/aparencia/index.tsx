import { useEffect, useState } from 'preact/hooks';
import { Card, Icone, Skeleton } from '../../ui';
import { BOARDS, boardCss } from '../../ui/boards';
import { FUNDOS } from '../../ui/fundos';
import { THEMES, boardImage, corDeDestaque, getTheme, type Theme } from '../../ui/themes';
import { ESTILOS, type Estilo } from '../../ui/estilos';
import { LOJA_PECAS, LOJA_TABULEIROS, PIECE_SETS, REWARDS, earnedPrizes, unlockedBoards, unlockedPieces } from '../../ui/collection';
import { temaLiberado } from '../../online/posse';
import { usePosse } from '../loja/usePosse';
import { getProgress } from '../../services';
import { getSettings, loadSnapshot } from '../../platform';
import { squarePos } from '../../ui/board-logic';
import { useLocation } from '../../app/router';
import type { Settings } from '../../platform/settings';
import '../profile/profile.css';
import './aparencia.css';

const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

/** Posição de exemplo da prévia (casa → arquivo da peça). */
export const PREVIA: Record<string, string> = { e1: 'wK', d1: 'wQ', c3: 'wN', f2: 'wP', a1: 'wR', g4: 'wB', e8: 'bK', d8: 'bQ', f6: 'bN', e7: 'bP', h8: 'bR', c5: 'bB' };

/** Último lance de exemplo (cavalo b1→c3) e casas para onde ele pode ir na prévia. */
export const PREVIA_ULTIMO = ['b1', 'c3'] as const;
export const PREVIA_PONTOS = ['a2', 'a4', 'b1', 'b5', 'd5', 'e2', 'e4'] as const;

/** O que a prévia desenha por cima do tabuleiro, conforme as 3 opções do tabuleiro. */
export function marcasDaPrevia(s: Pick<Settings, 'coordenadas' | 'ultimoLance' | 'lancesPossiveis'>) {
  return {
    coordenadas: s.coordenadas,
    ultimo: s.ultimoLance ? [...PREVIA_ULTIMO] : [],
    pontos: s.lancesPossiveis ? [...PREVIA_PONTOS] : [],
  };
}

export function comoLiberar(kind: 'board' | 'pieces', id: string, naLoja: boolean): string {
  const r = REWARDS.find((x) => x.prize.kind === kind && x.prize.id === id)?.como;
  return r ?? (naLoja ? 'Compre na Loja' : id.startsWith('bx-') ? 'Sai nos baús' : '');
}

/** Escolher um estilo aplica junto o tema que combina com ele (dá para trocar as cores depois). */
export const mudancaDeEstilo = (e: Estilo) => (e.temaPar ? { estilo: e.id, tema: e.temaPar, destaque: e.temaPar } : { estilo: e.id });

function Switch({ label, dica, checked, onChange }: { label: string; dica?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div class="ap-sw">
      <span aria-hidden="true">{label}{dica && <small>{dica}</small>}</span>
      <button type="button" role="switch" class="pf-switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
    </div>
  );
}

export default function Aparencia() {
  const store = getSettings();
  const [s, setS] = useState(store.get());
  const [games, setGames] = useState<Parameters<typeof earnedPrizes>[0]>([]);
  const [pronto, setPronto] = useState(false);
  const [categoriaFundo, setCategoriaFundo] = useState('Todos');
  const { inventario } = usePosse();
  useEffect(() => store.subscribe(() => setS(store.get())), []);
  useEffect(() => { loadSnapshot(getProgress()).then((sn) => setGames(sn.games)).catch(() => {}).finally(() => setPronto(true)); }, []);
  // #/aparencia?sec=pecas (atalho do painel "Mais" da barra): rola até a seção e põe o foco nela.
  const { query } = useLocation();
  useEffect(() => {
    const el = query.sec ? document.getElementById(`ap-${query.sec}`) : null;
    if (!el) return;
    const id = requestAnimationFrame(() => {
      el.tabIndex = -1;
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [query.sec, pronto]);

  const earned = earnedPrizes(games);
  const boards = unlockedBoards(earned, inventario);
  const pieces = unlockedPieces(earned, inventario);
  const categoriasFundos = ['Todos', ...Array.from(new Set(FUNDOS.map((f) => f.categoria).filter((v): v is string => !!v)))];
  const categoriaCurta = (categoria?: string): string => ({ Cinematográficos: 'Cinema', Minimalistas: 'Minimalismo', Colecionáveis: 'Coleção', Atmosferas: 'Atmosfera', Futuristas: 'Futurismo', Clássicos: 'Clássico' }[categoria ?? ''] ?? categoria ?? 'Original');
  const fundosVisiveis = FUNDOS.filter((f) => (!f.id.startsWith('bx-') || inventario.includes(`fundo-${f.id}`)) && (categoriaFundo === 'Todos' || f.categoria === categoriaFundo));
  const th = getTheme(s.tema).palette;
  const fundo = (id: string) => boardCss(id) ?? boardImage(th['board-light'], th['board-dark']);
  const marcas = marcasDaPrevia(s);
  const casa = (sq: string) => { const p = squarePos(sq, 'white'); return { left: `${p.left}%`, top: `${p.top}%` }; };

  const amostras = (campo: 'tema' | 'destaque', rotulo: string, cor: (t: Theme) => string) => (
    <div class="pf-themes" role="radiogroup" aria-label={rotulo}>
      {THEMES.map((t) => {
        const ok = temaLiberado(t.id, inventario);
        return (
          <button key={t.id} type="button" role="radio" aria-checked={s[campo] === t.id} class="pf-theme" disabled={!ok}
            aria-label={ok ? undefined : `${t.nome}: bloqueado, compre na Loja por ${t.preco} Gold ou Fragmentos`} onClick={() => store.update({ [campo]: t.id })}>
            <span class="pf-theme__sw ap-cor" aria-hidden="true" style={{ background: cor(t) }} />
            <span class="pf-theme__n">{t.nome}</span>
            {t.acesso === 'loja' && (ok ? <span class="pf-theme__loja">Seu (Loja)</span> : <span class="pf-theme__loja"><Icone de="lock" size={14} class="ico-inline" /> {t.preco}</span>)}
          </button>
        );
      })}
    </div>
  );

  return (
    <div class="stack ap">
      <h1 class="screen-title">Aparência</h1>
      <div class="ap-previa" aria-label="Prévia do tabuleiro e das peças">
        <div class="ap-previa__tab" aria-hidden="true" style={{ backgroundImage: fundo(s.tabuleiro) }}>
          {marcas.ultimo.map((sq) => <i key={`u${sq}`} class="ap-previa__ultimo" style={casa(sq)} />)}
          {Object.entries(PREVIA).map(([sq, f]) => <img key={sq} src={`${base}pieces/${s.pecas}/${f}.svg`} alt="" style={casa(sq)} />)}
          {marcas.pontos.map((sq) => <i key={`p${sq}`} class="ap-previa__ponto" style={casa(sq)} />)}
          {marcas.coordenadas && (
            <>
              {'abcdefgh'.split('').map((f) => <span key={f} class="ap-previa__coord ap-previa__coord--col" style={casa(`${f}1`)}>{f}</span>)}
              {'12345678'.split('').map((r) => <span key={r} class="ap-previa__coord ap-previa__coord--lin" style={casa(`a${r}`)}>{r}</span>)}
            </>
          )}
        </div>
        <div class="ap-previa__app" aria-hidden="true">
          <b>{getTheme(s.tema).nome} · {ESTILOS.find((e) => e.id === s.estilo)?.nome}</b>
          <span>Boa! Esse lance controla o centro.</span>
          <span class="chip">Botão</span>
        </div>
      </div>
      {!pronto && <Skeleton height="24px" label="Carregando seus desbloqueios" />}

      <nav class="ap-atalhos" aria-label="Ir para a seção">
        {([['fundo', 'Cores'], ['estilo', 'Estilo'], ['tabuleiro', 'Tabuleiro'], ['pecas', 'Peças'], ['opcoes', 'Opções']] as const).map(([id, rotulo]) => (
          <button key={id} type="button" class="chip" onClick={() => document.getElementById(`ap-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{rotulo}</button>
        ))}
      </nav>

      <Card id="ap-fundo" title="Fundo do app">
        {amostras('tema', 'Fundo do app', (t) => t.palette.bg)}
      </Card>

      <Card title={`Coleção de fundos · ${fundosVisiveis.length}`}>
        <div class="ap-fundos__categorias" role="group" aria-label="Filtrar fundos por categoria">
          {categoriasFundos.map((cat) => <button key={cat} type="button" class="chip" aria-pressed={categoriaFundo === cat} onClick={() => setCategoriaFundo(cat)}>{cat}</button>)}
        </div>
        <div class="pf-themes ap-fundos" role="radiogroup" aria-label="Desenho de fundo">
          {[null, ...fundosVisiveis].map((f) => {
            const id = f?.id ?? '';
            const selecionado = s.papel === id;
            const src = f ? (f.imagem ?? `data:image/svg+xml,${encodeURIComponent(f.svg())}`) : undefined;
            return (
              <button key={id || 'sem-desenho'} type="button" role="radio" aria-checked={selecionado} class={`pf-opt ap-fundo${selecionado ? ' is-selected' : ''}`} onClick={() => store.update({ papel: id })}>
                <span class="ap-fundo__visual" aria-hidden="true">{src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <span class="ap-fundo__vazio">Aa</span>}</span>
                <span class="pf-opt__n">{f?.nome ?? 'Sem desenho'}</span>
                <small class="ap-fundo__categoria">{categoriaCurta(f?.categoria)}</small>
                {selecionado && <small class="ap-fundo__ativo">Selecionado</small>}
              </button>
            );
          })}
        </div>
        <Switch label="Caixas transparentes" dica="Os painéis ficam quase transparentes e o fundo aparece por trás" checked={s.caixasVidro} onChange={(v) => store.update({ caixasVidro: v })} />
      </Card>

      <Card title="Cor da interface">
        {amostras('destaque', 'Cor da interface', corDeDestaque)}
        <p class="ap-nota">Misture como quiser: o contraste se ajusta sozinho. Tema comprado vale nas duas listas.</p>
        <a class="pf-lojalink" href="#/loja">Ver na Loja</a>
      </Card>

      <Card id="ap-estilo" title="Estilo">
        <div class="pf-estilos" role="radiogroup" aria-label="Estilo visual do app">
          {ESTILOS.map((e) => (
            <button key={e.id} type="button" role="radio" aria-checked={s.estilo === e.id} class="pf-estilo" data-previa={e.id} onClick={() => store.update(mudancaDeEstilo(e))}>
              <b>{e.nome}</b>
              <span>{e.descricao}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card id="ap-tabuleiro" title={`Tabuleiro · ${boards.length}/${BOARDS.length}`}>
        <div class="pf-themes" role="radiogroup" aria-label="Tabuleiro">
          {BOARDS.filter((b) => !b.id.startsWith('bx-') || boards.includes(b.id)).map((b) => {
            const ok = boards.includes(b.id);
            return (
              <button key={b.id} type="button" role="radio" aria-checked={s.tabuleiro === b.id} disabled={!ok} class="pf-opt" onClick={() => store.update({ tabuleiro: b.id })}>
                <span class="pf-prev" aria-hidden="true" style={{ backgroundImage: fundo(b.id), opacity: ok ? 1 : 0.4 }} />
                <span class="pf-opt__n">{b.nome}</span>
                {!ok && <span class="pf-lock"><Icone de="lock" size={14} class="ico-inline" /> {comoLiberar('board', b.id, LOJA_TABULEIROS.includes(b.id))}</span>}
              </button>
            );
          })}
        </div>
      </Card>

      <Card id="ap-pecas" title={`Peças · ${pieces.length}/${PIECE_SETS.length}`}>
        <div class="pf-themes" role="radiogroup" aria-label="Peças">
          {PIECE_SETS.filter((p) => !p.id.startsWith('bx-') || pieces.includes(p.id)).map((p) => {
            const ok = pieces.includes(p.id);
            return (
              <button key={p.id} type="button" role="radio" aria-checked={s.pecas === p.id} disabled={!ok} class="pf-opt" onClick={() => store.update({ pecas: p.id })}>
                <span class="pf-pieces" aria-hidden="true" style={{ opacity: ok ? 1 : 0.4 }}>
                  {['wK', 'wQ', 'bN', 'bP'].map((f) => <img key={f} src={`${base}pieces/${p.id}/${f}.svg`} alt="" width="26" height="26" loading="lazy" />)}
                </span>
                <span class="pf-opt__n">{p.nome}</span>
                {!ok && <span class="pf-lock"><Icone de="lock" size={14} class="ico-inline" /> {comoLiberar('pieces', p.id, LOJA_PECAS.includes(p.id))}</span>}
              </button>
            );
          })}
        </div>
        <a class="pf-lojalink" href="#/loja">Ver tabuleiros e peças na Loja</a>
      </Card>

      <Card id="ap-opcoes" title="Opções do tabuleiro">
        <div class="stack" style={{ gap: 'var(--s-2)' }}>
          <Switch label="Som dos lances" dica="Som de madeira ao mover as peças" checked={s.somLance !== 'off'} onChange={(v) => store.update({ somLance: v ? 'madeira' : 'off' })} />
          <Switch label="Animações" dica="Movimentos suaves nas telas e no tabuleiro" checked={s.animacoes} onChange={(v) => store.update({ animacoes: v })} />
          <Switch label="Peças em 3D" dica="Sombra nas peças e leve movimento ao inclinar o celular" checked={s.paralaxe} onChange={(v) => store.update({ paralaxe: v })} />
          <Switch label="Coordenadas" dica="Letras e números nas bordas do tabuleiro" checked={s.coordenadas} onChange={(v) => store.update({ coordenadas: v })} />
          <Switch label="Destacar o último lance" dica="Pinta as casas de saída e de chegada" checked={s.ultimoLance} onChange={(v) => store.update({ ultimoLance: v })} />
          <Switch label="Mostrar lances possíveis" dica="Pontos nas casas para onde a peça pode ir" checked={s.lancesPossiveis} onChange={(v) => store.update({ lancesPossiveis: v })} />
          <Switch label="Classificação dos lances no tabuleiro" dica="Exibe a faixa com os lances e suas avaliações durante a análise da partida" checked={s.mostrarLancesNoTabuleiro} onChange={(v) => store.update({ mostrarLancesNoTabuleiro: v })} />
          {!s.som && s.somLance !== 'off' && <small class="ap-nota">O som geral está desligado em Perfil &gt; Configurações &gt; Som e voz.</small>}
        </div>
      </Card>
    </div>
  );
}
