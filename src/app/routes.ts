import type { ComponentType } from 'preact';
import Home from '../screens/home';
import Play from '../screens/play';
import Review from '../screens/review';
import AnalysisBoard from '../screens/analysis-board';
import Train from '../screens/train';
import Chesscom from '../screens/chesscom';
import Online from '../screens/online';
import Profile from '../screens/profile';
import Onboarding from '../screens/onboarding';
import { DesignPage } from '../ui/DesignPage';

export type NavKey = 'home' | 'play' | 'train' | 'chesscom' | 'profile';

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
  { path: '/chesscom', title: 'Chess.com', component: Chesscom, nav: 'chesscom' },
  { path: '/profile', title: 'Perfil', component: Profile, nav: 'profile' },
  { path: '/welcome', title: 'Boas-vindas', component: Onboarding, nav: null },
  { path: '/design', title: 'Design system', component: DesignPage, nav: null },
];

export const navItems: { key: NavKey; label: string; href: string }[] = [
  { key: 'home', label: 'Início', href: '#/' },
  { key: 'play', label: 'Jogar', href: '#/play' },
  { key: 'train', label: 'Treinar', href: '#/train' },
  { key: 'chesscom', label: 'Chess.com', href: '#/chesscom' },
  { key: 'profile', label: 'Perfil', href: '#/profile' },
];
