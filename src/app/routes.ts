import type { ComponentType } from 'preact';
import Home from '../screens/home';
import Play from '../screens/play';
import Review from '../screens/review';
import AnalysisBoard from '../screens/analysis-board';
import Train from '../screens/train';
import Chesscom from '../screens/chesscom';
import Online from '../screens/online';
import Social from '../screens/social';
import Assistir from '../screens/social/Assistir';
import Profile from '../screens/profile';
import Loja from '../screens/loja';
import Rankings from '../screens/rankings';
import Onboarding from '../screens/onboarding';
import { DesignPage } from '../ui/DesignPage';

export type NavKey = 'home' | 'play' | 'train' | 'rankings' | 'chesscom' | 'amigos' | 'profile';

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
  { path: '/review', title: 'Análise', component: Review, nav: 'play' },
  { path: '/analise-livre', title: 'Tabuleiro de análise', component: AnalysisBoard, nav: 'play' },
  { path: '/online', title: 'Jogar online', component: Online, nav: 'play' },
  { path: '/train', title: 'Treinar', component: Train, nav: 'train' },
  { path: '/rankings', title: 'Rankings', component: Rankings, nav: 'rankings' },
  { path: '/chesscom', title: 'Chess.com', component: Chesscom, nav: 'chesscom' },
  { path: '/amigos', title: 'Amigos', component: Social, nav: 'amigos' },
  { path: '/assistir', title: 'Assistindo', component: Assistir, nav: 'amigos' },
  { path: '/profile', title: 'Perfil', component: Profile, nav: 'profile' },
  { path: '/loja', title: 'Loja', component: Loja, nav: 'profile' },
  { path: '/welcome', title: 'Boas-vindas', component: Onboarding, nav: null },
  { path: '/design', title: 'Design system', component: DesignPage, nav: null },
];

export const navItems: { key: NavKey; label: string; href: string }[] = [
  { key: 'home', label: 'Início', href: '#/' },
  { key: 'play', label: 'Jogar', href: '#/play' },
  { key: 'train', label: 'Treinar', href: '#/train' },
  { key: 'rankings', label: 'Ranking', href: '#/rankings' },
  { key: 'chesscom', label: 'Chess.com', href: '#/chesscom' },
  { key: 'amigos', label: 'Amigos', href: '#/amigos' },
  { key: 'profile', label: 'Perfil', href: '#/profile' },
];
