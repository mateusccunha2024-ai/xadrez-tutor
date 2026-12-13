import { registrar } from '../platform/sino';
import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { newRewards, prizeName, type Reward } from '../ui/collection';
import { getSettings } from '../platform/settings';
import { getProgress } from '../services';

/** Evento disparado pela tela Jogar depois de salvar uma partida. */
export const GAME_SAVED_EVENT = 'xt:game-saved';

/** Anuncia tabuleiros/peças recém-desbloqueados (modal) e marca como vistos. */
export function UnlockWatcher() {
  const [novos, setNovos] = useState<Reward[]>([]);

  useEffect(() => {
    let vivo = true;
    const checar = async () => {
      try {
        const games = await getProgress().listGames();
        const st = getSettings();
        const lista = newRewards(games, st.get().vistos);
        if (!vivo || !lista.length) return;
        st.update({ vistos: [...st.get().vistos, ...lista.map((r) => r.id)] });
        for (const r of lista) registrar({ id: `item:${r.id}`, titulo: r.prize.kind === 'board' ? 'Novo tabuleiro desbloqueado' : 'Novas peças desbloqueadas', corpo: prizeName(r.prize), rota: '#/profile' });
        setNovos((a) => [...a, ...lista]);
      } catch { /* sem progresso: nada a anunciar */ }
    };
    void checar();
    const on = () => void checar();
    window.addEventListener(GAME_SAVED_EVENT, on);
    return () => { vivo = false; window.removeEventListener(GAME_SAVED_EVENT, on); };
  }, []);

  if (!novos.length) return null;
  const plural = novos.length > 1;
  const so = novos.every((r) => r.prize.kind === 'pieces');
  return (
    <Modal
      title={plural ? 'Novos itens desbloqueados!' : so ? 'Novas peças desbloqueadas!' : 'Novo tabuleiro desbloqueado!'}
      onClose={() => setNovos([])}
      actions={<><Button variant="ghost" onClick={() => setNovos([])}>Depois</Button><Button onClick={() => { setNovos([]); location.hash = '#/profile'; }}>Escolher no Perfil</Button></>}
    >
      <ul class="pf-list">
        {novos.map((r) => <li key={r.id}><b>{prizeName(r.prize)}</b> ({r.prize.kind === 'board' ? 'tabuleiro' : 'peças'})</li>)}
      </ul>
    </Modal>
  );
}
