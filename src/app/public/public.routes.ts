import { Routes } from '@angular/router';

/** Sitio público de una liga: /:slug/... (la dirección pública se define en Configuración → Liga) */
export const PUBLIC_LEAGUE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/league-home/league-home.component').then((m) => m.LeagueHomeComponent) },
  {
    path: 'torneo/:tournamentId',
    loadComponent: () => import('./pages/tournament/public-tournament.component').then((m) => m.PublicTournamentComponent),
  },
  { path: 'equipo/:teamId', loadComponent: () => import('./pages/team/public-team.component').then((m) => m.PublicTeamComponent) },
  { path: 'jugador/:playerId', loadComponent: () => import('./pages/player/public-player.component').then((m) => m.PublicPlayerComponent) },
  { path: 'noticias', loadComponent: () => import('./pages/news/public-news.component').then((m) => m.PublicNewsComponent) },
  {
    path: 'noticias/:newsId',
    loadComponent: () => import('./pages/news/public-news-detail.component').then((m) => m.PublicNewsDetailComponent),
  },
  { path: 'buscar', loadComponent: () => import('./pages/search/public-search.component').then((m) => m.PublicSearchComponent) },
  { path: '**', redirectTo: '' },
];
