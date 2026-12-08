import { useEffect } from 'preact/hooks';
import { api, lerConta } from '../online/api';
import { lerAvatarLocal, lerMarcaSync, precisaSincronizarAvatar } from '../social/avatar';
import { IDADE_EVENT, lerIdade } from '../social/state';
import { sincronizarAvatarOnline } from '../screens/profile/EditarPerfil';

const INTERVALO_MS = 5 * 60_000;

/** Garante que a foto/avatar do aparelho está na conta online (para os outros verem).
 *  Confere ao abrir o app, ao voltar para ele e quando a idade é confirmada. */
export function AvatarWatcher() {
  useEffect(() => {
    let ultimo = 0;
    let rodando = false;
    const checar = async (forcar = false) => {
      const conta = lerConta();
      const local = lerAvatarLocal();
      if (!conta || (!local && !lerMarcaSync()) || rodando || (!forcar && Date.now() - ultimo < INTERVALO_MS)) return;
      rodando = true;
      ultimo = Date.now();
      try {
        const me = await api.me(conta.token);
        if (precisaSincronizarAvatar(local, me.avatar, lerMarcaSync(), lerIdade(), conta.id)) await sincronizarAvatarOnline(local);
      } catch { /* sem rede: tenta na próxima */ } finally { rodando = false; }
    };
    void checar(true);
    const vis = () => { if (document.visibilityState === 'visible') void checar(); };
    const idade = () => void checar(true);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener(IDADE_EVENT, idade);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener(IDADE_EVENT, idade); };
  }, []);
  return null;
}
