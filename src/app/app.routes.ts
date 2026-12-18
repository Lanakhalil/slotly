import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'schedule' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
    title: 'Sign in | Slotly',
  },
  {
    path: 'schedule',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/schedule/schedule.component').then((m) => m.ScheduleComponent),
    title: 'Schedule | Slotly',
  },
  {
    path: 'resources',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/resources/resources.component').then((m) => m.ResourcesComponent),
    title: 'Spaces | Slotly',
  },
  {
    path: 'analytics',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/analytics.component').then((m) => m.AnalyticsComponent),
    title: 'Insights | Slotly',
  },
  {
    path: 'team',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/team/team.component').then((m) => m.TeamComponent),
    title: 'Team | Slotly',
  },
  { path: '**', redirectTo: 'schedule' },
];
