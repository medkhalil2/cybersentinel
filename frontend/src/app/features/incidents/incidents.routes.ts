import { Routes } from '@angular/router';

export const incidentsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./incidents.component').then(m => m.IncidentsComponent),
  },
];