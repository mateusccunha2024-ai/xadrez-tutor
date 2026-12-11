import type { ComponentType } from 'preact';
import Home from '../screens/home';
import Play from '../screens/play';
import Bots from '../screens/bots';
import Review from '../screens/review';
import AnalysisBoard from '../screens/analysis-board';
import Train from '../screens/train';
import Chesscom from '../screens/chesscom';
import Online from '../screens/online';
import Social from '../screens/social';
import Assistir from '../screens/social/Assistir';
import Profile from '../screens/profile';
import Loja from '../screens/loja';
import Aparencia from '../screens/aparencia';
import Rankings from '../screens/rankings';
import Onboarding from '../screens/onboarding';
import { DesignPage } from '../ui/DesignPage';

export type NavKey = 'home' | 'train' | 'play' | 'rankings' | 'profile';

export interface Route {
  path: string;
  title: string;
  component: ComponentType;
  /** Aba da barra inferior marcada nesta rota (null = nenhuma). */
  nav: NavKey | null;
}

// A primeira rota é a padrão (fallback).
export const routes: Route[] = [
  { path: '/', title: 'Início', component: Home, nav: 'home' },
  { path: '/play', title: 'Jogar', component: Play, nav: 'play' },
  { path: '/bots', title: 'Liga de Bots', component: Bots, nav: 'play' },
  { path: '/review', title: 'Análise', component: Review, nav: 'play' },
  { path: '/analise-livre', title: 'Tabuleiro de análise', component: AnalysisBoard, nav: 'play' },
  { path: '/online', title: 'Jogar online', component: Online, nav: 'play' },
  { path: '/train', title: 'Treinar', component: Train, nav: 'train' },
  { path: '/rankings', title: 'Rankings', component: Rankings, nav: 'rankings' },
  { path: '/chesscom', title: 'Chess.com', component: Chesscom, nav: 'play' },
  { path: '/amigos', title: 'Amigos', component: Social, nav: 'profile' },
  { path: '/assistir', title: 'Assistindo', component: Assistir, nav: 'profile' },
  { path: '/profile', title: 'Perfil', component: Profile, nav: 'profile' },
  { path: '/aparencia', title: 'Aparência', component: Aparencia, nav: 'profile' },
  { path: '/loja', title: 'Loja', component: Loja, nav: 'profile' },
  { path: '/welcome', title: 'Boas-vindas', component: Onboarding, nav: null },
  { path: '/design', title: 'Design system', component: DesignPage, nav: null },
];

// 5 abas (padrão Duolingo/Strava): cabem com rótulo inteiro num celular de 360–390px.
// Amigos e Chess.com saíram da barra: atalhos no topo do Perfil (e Chess.com também em Jogar).
export const navItems: { key: NavKey; label: string; href: string }[] = [
  { key: 'home', label: 'Início', href: '#/' },
  { key: 'train', label: 'Treinar', href: '#/train' },
  { key: 'play', label: 'Jogar', href: '#/play' },
  { key: 'rankings', label: 'Liga', href: '#/rankings' },
  { key: 'profile', label: 'Perfil', href: '#/profile' },
];
