import { registrar } from '../platform/sino';
import { useEffect, useState } from 'preact/hooks';
import { iniciarAvisos } from '../platform/avisos';
import { BottomNav, IconBook, IconColecao, IconHome, IconLeilao, IconPlay, IconProfile, IconTrain, IconTrophy } from '../ui';
import { totalPendentes, usePendentesSociais } from '../social/pendentes';
import { matchRoute, useLocation } from './router';
import { navItems, precarregarAbas, routes, type NavKey } from './routes';
import { lerConta, onlineConfigurado } from '../online/api';
import { ligaTemNovidade, ranking, textoResultado, urgenciaQueda } from '../online/ranking';
import { UpdateNotice } from './UpdateNotice';
import { UnlockWatcher } from './UnlockWatcher';
import { SocialWatcher } from '../screens/social/Watcher';
import { DesafioWatcher } from './DesafioWatcher';
import { LinkWatcher } from './LinkWatcher';
import { QuaseLaWatcher } from './QuaseLaWatcher';
import { PausaWatcher } from './PausaWatcher';
import { RecordeWatcher } from './RecordeWatcher';
import { AvatarWatcher } from './AvatarWatcher';
import { ContaWatcher } from './ContaWatcher';
import { PushPrompt } from './PushPrompt';
import { VoltarAndroid } from './VoltarAndroid';
import { PainelMais } from './PainelMais';
import { TutorialHost } from '../tutorial/Host';
import { SidebarPC } from './SidebarPC';
import { ligarAtalhos, usePC, useTabletLargo } from './pc';
import { useBarra } from './useBarra';
import { ReceberFigurinhas } from './ReceberFigurinhas';
import { autoBackup } from '../platform/backup';
import { migrarVoz } from '../platform/voice';
import { applyDeviceClass, initDevice } from '../platform/device';
import { reenviarPendentesAoAbrir } from '../online/moedas';
import { atualizarCarteira } from '../online/carteiraSync';

if (typeof window !== 'undefined') applyDeviceClass(); // antes do 1º desenho, sem piscar

const ICONS: Record<NavKey, preact.ComponentChildren> = {
  home: <IconHome />, train: <IconTrain />, aberturas: <IconBook />, play: <IconPlay />, rankings: <IconTrophy />, colecao: <IconColecao />, leilao: <IconLeilao />, profile: <IconProfile />,
};

export function App() {
  const { path, query } = useLocation();
  const route = matchRoute(routes, path);
  const barra = useBarra(navItems);
  const Screen = route.component;

  useEffect(() => { migrarVoz(); void autoBackup(); void iniciarAvisos(); void atualizarCarteira(); void reenviarPendentesAoAbrir(); }, []);
  useEffect(() => initDevice(), []);
  const pc = usePC();
  const tabletLargo = useTabletLargo();
  const lateral = (pc || tabletLargo) && !!route.nav;
  useEffect(() => {
    document.documentElement.classList.toggle('pc', pc);
    return pc ? ligarAtalhos(() => location.hash.slice(1).split('?')[0] || '/') : undefined;
  }, [pc]);
  // Com o app parado, baixa as abas da barra (a troca de aba fica instantânea sem pesar na abertura).
  useEffect(() => {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = ric ? ric(precarregarAbas, { timeout: 4000 }) : window.setTimeout(precarregarAbas, 2500);
    return () => { if (!ric) clearTimeout(id); };
  }, []);
  // bolinha na aba Perfil: mensagens não lidas ou pedidos de amizade (Amigos fica no Perfil)
  const socialPendente = totalPendentes(usePendentesSociais()) > 0;
  // bolinha na aba Liga: resultado da liga não visto ou baú por abrir
  const [novidadeLiga, setNovidadeLiga] = useState(false);
  useEffect(() => {
    const t = onlineConfigurado() ? lerConta()?.token : undefined;
    if (!t) return;
    const checar = () => void ranking.liga(t).then((l) => {
      setNovidadeLiga(ligaTemNovidade(l, localStorage.getItem('xt.liga.visto')) || urgenciaQueda(l));
      const u = l.ultimo;
      if (!u) return;
      registrar({ id: 'liga-resultado', v: u.semana, titulo: textoResultado(u).titulo, corpo: textoResultado(u).texto, rota: '#/rankings' });
      if (u.bau && !u.bauPego) registrar({ id: 'liga-bau', v: u.semana, titulo: 'Baú da liga liberado', corpo: 'Abra na aba Liga.', rota: '#/rankings' });
    }).catch(() => {});
    checar();
    window.addEventListener('xt:liga-vista', checar);
    return () => window.removeEventListener('xt:liga-vista', checar);
  }, []);

  useEffect(() => {
    document.title = `${route.title} · Metchess`;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [route.path]);

  return (
    <div class="shell">
      {lateral && <SidebarPC path={route.path} aba={query.aba} tablet={!pc} pontos={{ '#/rankings': novidadeLiga, '#/amigos': socialPendente }} />}
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Pular para o conteúdo</a>
      <main key={route.path} id="main" class="shell__main xt-tela" tabIndex={-1} style={{ outline: 'none' }}>
        <Screen />
      </main>
      <UpdateNotice />
      <UnlockWatcher />
      <SocialWatcher />
      <DesafioWatcher />
      <LinkWatcher />
      <QuaseLaWatcher />
      <PausaWatcher />
      <RecordeWatcher />
      <AvatarWatcher />
      <ContaWatcher />
      <PushPrompt />
      <VoltarAndroid />
      <ReceberFigurinhas />
      <TutorialHost path={route.path} query={query} />
      {!pc && !lateral && <BottomNav items={barra.naBarra.map((n) => ({ ...n, icon: ICONS[n.key], badge: (n.key === 'rankings' && novidadeLiga) || (n.key === 'profile' && socialPendente) }))} activeKey={route.nav} extra={<PainelMais fora={barra.noMais} pendente={socialPendente && barra.noMais.some((n) => n.key === 'profile')} />} />}
    </div>
  );
}
