import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'schedule' },
  {
    path: 'schedule',
    loadComponent: () =>
      import('./features/schedule/schedule.component').then((m) => m.ScheduleComponent),
    title: 'Schedule | Slotly',
  },
  { path: '**', redirectTo: 'schedule' },
];
