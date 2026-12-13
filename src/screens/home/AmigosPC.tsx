// Início no computador: quem está online, na coluna da direita.
import { useEffect, useState } from 'preact/hooks';
import { lerConta, onlineConfigurado } from '../../online/api';
import { social } from '../../social/api';
import type { AmigoInfo } from '../../social/protocol';

export function AmigosPC() {
  const [amigos, setAmigos] = useState<AmigoInfo[] | null>(null);
  useEffect(() => {
    if (!onlineConfigurado() || !lerConta()?.token) return;
    let vivo = true;
    void social.estado().then((e) => { if (vivo) setAmigos(e.amigos); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const online = (amigos ?? []).filter((a) => a.online).slice(0, 5);
  return (
    <section class="card amigos-pc" aria-labelledby="h-amigos-pc">
      <h2 id="h-amigos-pc" class="hn-h">Amigos online</h2>
      {online.length === 0
        ? <p class="hn-s">{amigos ? 'Ninguém online agora.' : 'Entre na conta para ver seus amigos.'}</p>
        : <ul>{online.map((a) => <li key={a.id}><a href="#/amigos"><b>{a.apelido}</b><small>rating {a.rating}</small></a></li>)}</ul>}
      <a href="#/amigos">Ver todos</a>
    </section>
  );
}
