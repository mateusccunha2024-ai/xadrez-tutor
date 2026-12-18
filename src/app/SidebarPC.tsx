// Menu lateral: computador (fixo, recolhível) e tablet (recolhido; aberto passa por cima). Celular fica com a barra de baixo.
import { useEffect, useState } from 'preact/hooks';
import { IconBook, IconColecao, IconHome, IconLeilao, IconPlay, IconProfile, IconTrain, IconTrophy, Icone } from '../ui';
import { MENU_PC } from './pc';
import './sidebar.css';

const ITENS: { href: string; label: string; icone: preact.ComponentChildren }[] = [
  { href: '#/', label: 'Início', icone: <IconHome /> },
  { href: '#/play', label: 'Jogar', icone: <IconPlay /> },
  { href: '#/online', label: 'Online', icone: <Icone de="globe" /> },
  { href: '#/bots', label: 'Computador', icone: <Icone de="bot" /> },
  { href: '#/train', label: 'Treinar', icone: <IconTrain /> },
  { href: '#/train?aba=escola', label: 'Escola', icone: <Icone de="graduation" /> },
  { href: '#/aberturas', label: 'Aberturas', icone: <IconBook /> },
  { href: '#/rankings', label: 'Liga', icone: <IconTrophy /> },
  { href: '#/amigos', label: 'Amigos', icone: <Icone de="people" /> },
  { href: '#/colecao', label: 'Coleção', icone: <IconColecao /> },
  { href: '#/leilao', label: 'Leilão', icone: <IconLeilao /> },
  { href: '#/loja', label: 'Loja', icone: <Icone de="gift" /> },
];
const PERFIL = { href: '#/profile', label: 'Perfil', icone: <IconProfile /> };
const CHAVE = 'metchess.sidebar';

function lerRecolhida(): boolean {
  try { return localStorage.getItem(CHAVE) === 'mini'; } catch { return false; }
}

export function SidebarPC({ path, aba, pontos, tablet }: { path: string; aba?: string; pontos: Record<string, boolean>; tablet: boolean }) {
  const atual = path === '/train' && aba === 'escola' ? '#/train?aba=escola' : `#${path}`;
  const [recolhida, setRecolhida] = useState(lerRecolhida);
  const [aberta, setAberta] = useState(false); // tablet: aberta por cima do conteúdo
  const mini = tablet ? !aberta : recolhida;
  useEffect(() => { setAberta(false); }, [atual]);
  useEffect(() => {
    const c = document.documentElement.classList;
    c.add('sb-on');
    c.toggle('sb-mini', tablet || recolhida);
    return () => { c.remove('sb-on', 'sb-mini'); };
  }, [tablet, recolhida]);
  const alternar = () => {
    if (tablet) { setAberta(!aberta); return; }
    setRecolhida(!recolhida);
    try { localStorage.setItem(CHAVE, recolhida ? '' : 'mini'); } catch { /* sem armazenamento */ }
  };
  const item = ({ href, label, icone }: (typeof ITENS)[number]) => {
    const tecla = MENU_PC.find((m) => m.href === href)?.tecla;
    return (
    <li key={href}>
      <a class="sb__item" href={href} title={tecla && !tablet ? `${label} (tecla ${tecla})` : label} aria-current={atual === href ? 'page' : undefined}>
        <span class="sb__ico" aria-hidden="true">{icone}{pontos[href] && <span class="sb__ponto" />}</span>
        <span class="sb__txt">{label}{pontos[href] && <span class="sr-only"> (novidade)</span>}</span>
      </a>
    </li>
    );
  };
  return (
    <>
      {tablet && aberta && <div class="sb-veu" onClick={() => setAberta(false)} />}
      <nav class={`sb${mini ? ' sb--mini' : ''}`} aria-label="Menu principal" onKeyDown={(e) => { if (e.key === 'Escape') setAberta(false); }}>
        <a class="sb__marca" href="#/" aria-label="Metchess, início"><span aria-hidden="true">♞</span><span class="sb__txt">Metchess</span></a>
        <ul class="sb__lista">
          {ITENS.map(item)}
        </ul>
        <ul class="sb__lista sb__pe">
          {item(PERFIL)}
          <li>
            <button type="button" class="sb__item sb__recolher" aria-expanded={!mini} title={mini ? 'Abrir menu' : 'Recolher menu'} onClick={alternar}>
              <span class="sb__ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={mini ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} /></svg></span>
              <span class="sb__txt">{mini ? 'Abrir menu' : 'Recolher'}</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
