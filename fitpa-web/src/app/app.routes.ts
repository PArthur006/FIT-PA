import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { guestGuard } from './guards/guest-guard';
import { adminGuard } from './guards/admin-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'novo-treino', pathMatch: 'full' },

  // Autenticação (sem Bottom Bar)
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
    canActivate: [guestGuard],
    data: { hideBottomBar: true },
  },
  {
    path: 'registrar',
    loadComponent: () =>
      import('./pages/registro/registro.component').then((m) => m.RegistroComponent),
    canActivate: [guestGuard],
    data: { hideBottomBar: true },
  },
  {
    path: 'esqueci-senha',
    loadComponent: () =>
      import('./pages/esqueci-senha/esqueci-senha.component').then((m) => m.EsqueciSenhaComponent),
    canActivate: [guestGuard],
    data: { hideBottomBar: true },
  },
  {
    path: 'redefinir-senha',
    loadComponent: () =>
      import('./pages/redefinir-senha/redefinir-senha.component').then(
        (m) => m.RedefinirSenhaComponent
      ),
    canActivate: [guestGuard],
    data: { hideBottomBar: true },
  },

  // 4 Rotas de Primeiro Nível (Abas da Bottom Bar)
  {
    path: 'novo-treino',
    loadComponent: () =>
      import('./pages/treinos/novo-treino/novo-treino.component').then(
        (m) => m.NovoTreinoComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'rotinas',
    loadComponent: () =>
      import('./pages/treinos/lista-rotinas/lista-rotinas.component').then(
        (m) => m.ListaRotinasComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'evolucao',
    loadComponent: () =>
      import('./pages/evolucao/evolucao.component').then((m) => m.EvolucaoComponent),
    canActivate: [authGuard],
  },
  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/perfil/perfil.component').then((m) => m.PerfilComponent),
    canActivate: [authGuard],
  },

  // Fluxos de Formulário / Edição (ocultam a Bottom Bar)
  {
    path: 'nova-rotina',
    loadComponent: () =>
      import('./pages/treinos/rotinas/rotinas.component').then((m) => m.RotinasComponent),
    canActivate: [authGuard],
    data: { hideBottomBar: true },
  },
  {
    path: 'nova-rotina/:id',
    loadComponent: () =>
      import('./pages/treinos/rotinas/rotinas.component').then((m) => m.RotinasComponent),
    canActivate: [authGuard],
    data: { hideBottomBar: true },
  },
  {
    path: 'editar-rotina/:id',
    loadComponent: () =>
      import('./pages/treinos/rotinas/rotinas.component').then((m) => m.RotinasComponent),
    canActivate: [authGuard],
    data: { hideBottomBar: true },
  },

  // Painel Administrativo Isolado (protegido por isAdmin)
  {
    path: 'admin/feedbacks',
    loadComponent: () =>
      import('./pages/admin/admin-feedbacks.component').then((m) => m.AdminFeedbacksComponent),
    canActivate: [authGuard, adminGuard],
    data: { hideBottomBar: true },
  },

  // Páginas Legais (LGPD)
  {
    path: 'termos',
    loadComponent: () =>
      import('./pages/legal/termos.component').then((m) => m.TermosComponent),
    data: { hideBottomBar: true },
  },
  {
    path: 'privacidade',
    loadComponent: () =>
      import('./pages/legal/privacidade.component').then((m) => m.PrivacidadeComponent),
    data: { hideBottomBar: true },
  },

  // Retrocompatibilidade para links antigos e bookmarks do PWA
  {
    path: 'pesagem',
    redirectTo: () => inject(Router).createUrlTree(['/evolucao'], { queryParams: { tab: 'corpo' } }),
    pathMatch: 'full',
  },
  {
    path: 'exercicios',
    redirectTo: () => inject(Router).createUrlTree(['/rotinas'], { queryParams: { tab: 'catalogo' } }),
    pathMatch: 'full',
  },
  {
    path: 'catalogo',
    redirectTo: () => inject(Router).createUrlTree(['/rotinas'], { queryParams: { tab: 'catalogo' } }),
    pathMatch: 'full',
  },
  {
    path: 'lista-rotinas',
    redirectTo: 'rotinas',
    pathMatch: 'full',
  },

  { path: '**', redirectTo: 'novo-treino' },
];
