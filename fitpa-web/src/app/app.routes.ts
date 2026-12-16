import { Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { guestGuard } from './guards/guest-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'novo-treino', pathMatch: 'full' },

  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
    canActivate: [guestGuard],
    data: { animation: 'Login' },
  },
  {
    path: 'registrar',
    loadComponent: () =>
      import('./pages/registro/registro.component').then((m) => m.RegistroComponent),
    canActivate: [guestGuard],
    data: { animation: 'Registro' },
  },
  {
    path: 'esqueci-senha',
    loadComponent: () =>
      import('./pages/esqueci-senha/esqueci-senha.component').then((m) => m.EsqueciSenhaComponent),
    canActivate: [guestGuard],
    data: { animation: 'EsqueciSenha' },
  },
  {
    path: 'redefinir-senha',
    loadComponent: () =>
      import('./pages/redefinir-senha/redefinir-senha.component').then(
        (m) => m.RedefinirSenhaComponent
      ),
    canActivate: [guestGuard],
    data: { animation: 'RedefinirSenha' },
  },

  {
    path: 'pesagem',
    loadComponent: () =>
      import('./pages/pesagem/pesagem.component').then((m) => m.PesagemComponent),
    canActivate: [authGuard],
    data: { animation: 0 },
  },
  {
    path: 'exercicios',
    loadComponent: () =>
      import('./pages/catalogo/catalogo.component').then((m) => m.CatalogoComponent),
    canActivate: [authGuard],
    data: { animation: 1 },
  },
  {
    path: 'nova-rotina',
    loadComponent: () =>
      import('./pages/treinos/rotinas/rotinas.component').then((m) => m.RotinasComponent),
    canActivate: [authGuard],
    data: { animation: 'NovaRotina' },
  },
  {
    path: 'nova-rotina/:id',
    loadComponent: () =>
      import('./pages/treinos/rotinas/rotinas.component').then((m) => m.RotinasComponent),
    canActivate: [authGuard],
    data: { animation: 'EditarRotina' },
  },
  {
    path: 'novo-treino',
    loadComponent: () =>
      import('./pages/treinos/novo-treino/novo-treino.component').then(
        (m) => m.NovoTreinoComponent
      ),
    canActivate: [authGuard],
    data: { animation: 2 },
  },
  {
    path: 'lista-rotinas',
    loadComponent: () =>
      import('./pages/treinos/lista-rotinas/lista-rotinas.component').then(
        (m) => m.ListaRotinasComponent
      ),
    canActivate: [authGuard],
    data: { animation: 3 },
  },
  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/perfil/perfil.component').then((m) => m.PerfilComponent),
    canActivate: [authGuard],
    data: { animation: 4 },
  },
  { path: '**', redirectTo: 'novo-treino' },
];
