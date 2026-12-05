import { useEffect, useState } from 'preact/hooks';
import { Card } from '../../ui';
import { BOARDS, boardCss } from '../../ui/boards';
import { boardImage, getTheme } from '../../ui/themes';
import { PIECE_SETS, REWARDS, SONS_LANCE, earnedPrizes, unlockedBoards, unlockedPieces, type SomLance } from '../../ui/collection';
import { playMoveSound } from '../../platform/sound';
import { getSettings } from '../../platform/settings';
import type { GameSummary } from '../../progress';

const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

function comoGanhar(kind: 'board' | 'pieces', id: string): string {
  return REWARDS.find((r) => r.prize.kind === kind && r.prize.id === id)?.como ?? '';
}

/** Seção "Tabuleiro e peças": escolha com prévia; itens bloqueados mostram como ganhar. */
export default function Collection({ games }: { games: GameSummary[] }) {
  const store = getSettings();
  const [s, setS] = useState(store.get());
  useEffect(() => store.subscribe(() => setS(store.get())), []);
  const earned = earnedPrizes(games);
  const boards = unlockedBoards(earned);
  const pieces = unlockedPieces(earned);
  const th = getTheme(s.tema).palette;
  const total = BOARDS.length + PIECE_SETS.length;
  const tem = boards.length + pieces.length;
  const pv = (id: string) => boardCss(id) ?? boardImage(th['board-light'], th['board-dark']);

  return (
    <Card title={`Tabuleiro e peças · ${tem}/${total}`}>
      <div class="stack" style={{ gap: 'var(--s-3)' }}>
        <p class="pf-muted">Vença os bots para liberar novos modelos. Primeira vitória em cada nível libera um tabuleiro.</p>
        <span id="tab-l" class="pf-h">Tabuleiro</span>
        <div class="pf-themes" role="radiogroup" aria-labelledby="tab-l">
          {BOARDS.map((b) => {
            const ok = boards.includes(b.id);
            return (
              <button key={b.id} type="button" role="radio" aria-checked={s.tabuleiro === b.id} disabled={!ok} class="pf-opt" onClick={() => store.update({ tabuleiro: b.id })}>
                <span class="pf-prev" aria-hidden="true" style={{ backgroundImage: pv(b.id), opacity: ok ? 1 : 0.4 }} />
                <span class="pf-opt__n">{b.nome}</span>
                {!ok && <span class="pf-lock">Bloqueado · {comoGanhar('board', b.id)}</span>}
              </button>
            );
          })}
        </div>
        <span id="pec-l" class="pf-h">Peças</span>
        <div class="pf-themes" role="radiogroup" aria-labelledby="pec-l">
          {PIECE_SETS.map((p) => {
            const ok = pieces.includes(p.id);
            return (
              <button key={p.id} type="button" role="radio" aria-checked={s.pecas === p.id} disabled={!ok} class="pf-opt" onClick={() => store.update({ pecas: p.id })}>
                <span class="pf-pieces" aria-hidden="true" style={{ opacity: ok ? 1 : 0.4 }}>
                  {['wK', 'wQ', 'bN', 'bP'].map((f) => <img key={f} src={`${base}pieces/${p.id}/${f}.svg`} alt="" width="26" height="26" loading="lazy" />)}
                </span>
                <span class="pf-opt__n">{p.nome}</span>
                {!ok && <span class="pf-lock">Bloqueado · {comoGanhar('pieces', p.id)}</span>}
              </button>
            );
          })}
        </div>
        <span id="som-l" class="pf-h">Som dos lances</span>
        <div class="ob__chips" role="radiogroup" aria-labelledby="som-l">
          {SONS_LANCE.map((o) => (
            <button key={o.id} type="button" role="radio" class="chip" style={{ minHeight: '44px' }} aria-checked={s.somLance === o.id}
              onClick={() => { store.update({ somLance: o.id as SomLance }); playMoveSound('capture', o.id as SomLance, true); }}>{o.nome}</button>
          ))}
        </div>
        {!s.som && <p class="pf-muted">O som geral está desligado em Configurações.</p>}
      </div>
    </Card>
  );
}
