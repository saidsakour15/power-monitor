import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], title: 'Sign in · PowerMonitor', loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent) },
  { path: 'auth/callback', title: 'Signing in · PowerMonitor', loadComponent: () => import('./pages/auth-callback.component').then(m => m.AuthCallbackComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', title: 'Dashboard · PowerMonitor', loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'readings', title: 'Daily Log · PowerMonitor', loadComponent: () => import('./pages/readings.component').then(m => m.ReadingsComponent) },
      { path: 'topups', title: 'Top-Ups · PowerMonitor', loadComponent: () => import('./pages/topups.component').then(m => m.TopupsComponent) },
      { path: 'monthly', title: 'Monthly Summary · PowerMonitor', loadComponent: () => import('./pages/monthly.component').then(m => m.MonthlyComponent) },
      { path: 'settings', title: 'Settings · PowerMonitor', loadComponent: () => import('./pages/settings.component').then(m => m.SettingsComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
