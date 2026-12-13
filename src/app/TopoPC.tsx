// Barra do topo no computador, no lugar da barra de baixo / trilho lateral.
import { MENU_PC } from './pc';
import './pc.css';

export function TopoPC({ path, aba, pontos }: { path: string; aba?: string; pontos: Record<string, boolean> }) {
  const atual = path === '/train' && aba === 'escola' ? '#/train?aba=escola' : `#${path}`;
  return (
    <nav class="topo-pc" aria-label="Menu principal">
      <a class="topo-pc__marca" href="#/">♞ Metchess</a>
      <ul>
        {MENU_PC.slice(1).map((m) => (
          <li key={m.href}>
            <a href={m.href} title={`${m.label} (tecla ${m.tecla})`} aria-current={atual === m.href ? 'page' : undefined}>
              {m.label}{pontos[m.href] && <span class="topo-pc__ponto" aria-label="novidade" />}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
