// Menu lateral: computador (fixo, recolhível) e tablet (recolhido; aberto passa por cima). Celular fica com a barra de baixo.
import { useEffect, useState } from 'preact/hooks';
import { IconBook, IconColecao, IconHome, IconPlay, IconProfile, IconTrain, IconTrophy, Icone } from '../ui';
import { MENU_PC } from './pc';
import './sidebar.css';

const ICONES: Record<string, preact.ComponentChildren> = {
  '#/': <IconHome />, '#/play': <IconPlay />, '#/train': <IconTrain />, '#/aberturas': <IconBook />, '#/rankings': <IconTrophy />, '#/colecao': <IconColecao />, '#/profile': <IconProfile />,
  '#/train?aba=escola': <Icone de="graduation" />, '#/amigos': <Icone de="people" />, '#/loja': <Icone de="gift" />, '#/aparencia': <Icone de="image" />, '#/analise-livre': <Icone de="search" />,
};
const FIXOS = ['#/', '#/play', '#/train', '#/aberturas', '#/rankings', '#/colecao'];
const NO_MAIS = [
  ...['#/train?aba=escola', '#/amigos', '#/loja'].map((h) => MENU_PC.find((m) => m.href === h)!),
  { href: '#/analise-livre', label: 'Análise livre', tecla: '' },
  { href: '#/aparencia', label: 'Aparência', tecla: '' },
];
const CHAVE = 'metchess.sidebar';

function lerRecolhida(): boolean {
  try { return localStorage.getItem(CHAVE) === 'mini'; } catch { return false; }
}

export function SidebarPC({ path, aba, pontos, tablet }: { path: string; aba?: string; pontos: Record<string, boolean>; tablet: boolean }) {
  const atual = path === '/train' && aba === 'escola' ? '#/train?aba=escola' : `#${path}`;
  const [recolhida, setRecolhida] = useState(lerRecolhida);
  const [aberta, setAberta] = useState(false); // tablet: aberta por cima do conteúdo
  const [mais, setMais] = useState(false);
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
  const item = (href: string, label: string, tecla: string) => (
    <li key={href}>
      <a class="sb__item" href={href} title={tecla && !tablet ? `${label} (tecla ${tecla})` : label} aria-current={atual === href ? 'page' : undefined}>
        <span class="sb__ico" aria-hidden="true">{ICONES[href]}{pontos[href] && <span class="sb__ponto" />}</span>
        <span class="sb__txt">{label}{pontos[href] && <span class="sr-only"> (novidade)</span>}</span>
      </a>
    </li>
  );
  const dentroDoMais = NO_MAIS.some((m) => m.href === atual);
  return (
    <>
      {tablet && aberta && <div class="sb-veu" onClick={() => setAberta(false)} />}
      <nav class={`sb${mini ? ' sb--mini' : ''}`} aria-label="Menu principal" onKeyDown={(e) => { if (e.key === 'Escape') setAberta(false); }}>
        <a class="sb__marca" href="#/" aria-label="Metchess, início"><span aria-hidden="true">♞</span><span class="sb__txt">Metchess</span></a>
        <ul class="sb__lista">
          {FIXOS.map((h) => { const m = MENU_PC.find((x) => x.href === h)!; return item(m.href, m.label, m.tecla); })}
          <li>
            <button type="button" class={`sb__item sb__mais${dentroDoMais && !mais ? ' sb__item--dentro' : ''}`} aria-expanded={mais} title="Mais" onClick={() => setMais(!mais)}>
              <span class="sb__ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>{!mais && NO_MAIS.some((m) => pontos[m.href]) && <span class="sb__ponto" />}</span>
              <span class="sb__txt">Mais</span>
            </button>
            {mais && <ul class="sb__sub">{NO_MAIS.map((m) => item(m.href, m.label, m.tecla))}</ul>}
          </li>
        </ul>
        <ul class="sb__lista sb__pe">
          {item('#/profile', 'Perfil', tablet ? '' : '9')}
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
