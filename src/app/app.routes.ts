import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'login',
    loadComponent: () => import('./admin/auth/auth/auth.component').then((m) => m.AuthComponent),
  },
  // Portada general: ligas con sitio público
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./public/pages/landing/landing.component').then((m) => m.LandingComponent),
  },
  // Sitio público de cada liga: /<dirección-de-la-liga>/...
  {
    path: ':slug',
    loadComponent: () => import('./public/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    loadChildren: () => import('./public/public.routes').then((m) => m.PUBLIC_LEAGUE_ROUTES),
  },
];
