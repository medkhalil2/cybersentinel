import { Routes } from '@angular/router';

export const importsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./imports.component').then(m => m.ImportsComponent),
  },
];