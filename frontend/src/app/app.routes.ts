import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./core/auth/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
        canActivate: [roleGuard(['admin', 'analyst', 'viewer'])],
      },
      {
        path: 'events',
        loadChildren: () => import('./features/events/events.routes').then(m => m.eventsRoutes),
        canActivate: [roleGuard(['admin', 'analyst', 'viewer'])],
      },
      {
        path: 'alerts',
        loadChildren: () => import('./features/alerts/alerts.routes').then(m => m.alertsRoutes),
        canActivate: [roleGuard(['admin', 'analyst', 'viewer'])],
      },
      {
        path: 'incidents',
        loadChildren: () => import('./features/incidents/incidents.routes').then(m => m.incidentsRoutes),
        canActivate: [roleGuard(['admin', 'analyst'])],
      },
      {
        path: 'rules',
        loadChildren: () => import('./features/rules/rules.routes').then(m => m.rulesRoutes),
        canActivate: [roleGuard(['admin', 'analyst'])],
      },
      {
        path: 'imports',
        loadChildren: () => import('./features/imports/imports.routes').then(m => m.importsRoutes),
        canActivate: [roleGuard(['admin', 'analyst'])],
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
        canActivate: [roleGuard(['admin', 'analyst', 'viewer'])],
      },
      {
        path: 'administration',
        loadChildren: () => import('./features/administration/administration.routes').then(m => m.administrationRoutes),
        canActivate: [roleGuard(['admin'])],
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];