import type { ComponentType } from 'preact';
import Home from '../screens/home';
import { lazyTela } from './lazy';

// Só o Início vem no pacote principal; as outras telas baixam quando abrem.
const Play = lazyTela(() => import('../screens/play'));
const Bots = lazyTela(() => import('../screens/bots'));
const Review = lazyTela(() => import('../screens/review'));
const AnalysisBoard = lazyTela(() => import('../screens/analysis-board'));
const Train = lazyTela(() => import('../screens/train'));
const Aberturas = lazyTela(() => import('../screens/aberturas'));
const Chesscom = lazyTela(() => import('../screens/chesscom'));
const Online = lazyTela(() => import('../screens/online'));
const Social = lazyTela(() => import('../screens/social'));
const Assistir = lazyTela(() => import('../screens/social/Assistir'));
const Profile = lazyTela(() => import('../screens/profile'));
const Loja = lazyTela(() => import('../screens/loja'));
const Aparencia = lazyTela(() => import('../screens/aparencia'));
const Colecao = lazyTela(() => import('../screens/colecao'));
const Leilao = lazyTela(() => import('../screens/leilao'));
const Trilha = lazyTela(() => import('../screens/trilha'));
const ProblemaDoDia = lazyTela(() => import('../screens/problema'));
const Rankings = lazyTela(() => import('../screens/rankings'));
const Onboarding = lazyTela(() => import('../screens/onboarding'));
const DesignPage = lazyTela(() => import('../ui/DesignPage').then((m) => ({ default: m.DesignPage })));

export type NavKey = 'home' | 'train' | 'aberturas' | 'play' | 'rankings' | 'colecao' | 'leilao' | 'profile';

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
  { path: '/aberturas', title: 'Aberturas', component: Aberturas, nav: 'aberturas' },
  { path: '/rankings', title: 'Rankings', component: Rankings, nav: 'rankings' },
  { path: '/colecao', title: 'Coleção', component: Colecao, nav: 'colecao' },
  { path: '/leilao', title: 'Leilão', component: Leilao, nav: 'leilao' },
  { path: '/trilha', title: 'Trilha da semana', component: Trilha, nav: 'home' },
  { path: '/problema', title: 'Problema do dia', component: ProblemaDoDia, nav: 'home' },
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
/** Abas da barra: baixa o código delas com o app parado, para a troca de aba ficar instantânea. */
export function precarregarAbas(): void {
  for (const t of [Train, Play, Rankings, Profile]) void t.precarregar().catch(() => {});
}

export const navItems: { key: NavKey; label: string; href: string }[] = [
  { key: 'home', label: 'Início', href: '#/' },
  { key: 'train', label: 'Treinar', href: '#/train' },
  { key: 'aberturas', label: 'Aberturas', href: '#/aberturas' },
  { key: 'play', label: 'Jogar', href: '#/play' },
  { key: 'rankings', label: 'Liga', href: '#/rankings' },
  { key: 'colecao', label: 'Coleção', href: '#/colecao' },
  { key: 'leilao', label: 'Leilão', href: '#/leilao' },
  { key: 'profile', label: 'Perfil', href: '#/profile' },
];
