import { Routes } from '@angular/router';
import { PesagemComponent } from './components/pesagem/pesagem.component';
import { LoginComponent } from './pages/login/login';
import { RegistroComponent } from './pages/registro/registro.component';
import { EsqueciSenhaComponent } from './pages/esqueci-senha/esqueci-senha.component';
import { RedefinirSenhaComponent } from './pages/redefinir-senha/redefinir-senha.component';
import { RotinasComponent } from './pages/treinos/rotinas/rotinas.component';
import { NovoTreinoComponent } from './pages/treinos/novo-treino/novo-treino.component';
import { ListaRotinasComponent } from './pages/treinos/lista-rotinas/lista-rotinas.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { PerfilComponent } from './pages/perfil/perfil.component';

import { authGuard } from './guards/auth-guard';
import { guestGuard } from './guards/guest-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'novo-treino', pathMatch: 'full' },

  { path: 'login', component: LoginComponent, canActivate: [guestGuard], data: { animation: 'Login' } },
  { path: 'registrar', component: RegistroComponent, canActivate: [guestGuard], data: { animation: 'Registro' } },
  { path: 'esqueci-senha', component: EsqueciSenhaComponent, canActivate: [guestGuard], data: { animation: 'EsqueciSenha' } },
  { path: 'redefinir-senha', component: RedefinirSenhaComponent, canActivate: [guestGuard], data: { animation: 'RedefinirSenha' } },

  { path: 'pesagem', component: PesagemComponent, canActivate: [authGuard], data: { animation: 'Pesagem' } },
  { path: 'exercicios', component: CatalogoComponent, canActivate: [authGuard], data: { animation: 'Exercicios' } },
  { path: 'nova-rotina', component: RotinasComponent, canActivate: [authGuard], data: { animation: 'NovaRotina' } },
  { path: 'nova-rotina/:id', component: RotinasComponent, canActivate: [authGuard], data: { animation: 'EditarRotina' } },
  { path: 'novo-treino', component: NovoTreinoComponent, canActivate: [authGuard], data: { animation: 'NovoTreino' } },
  { path: 'lista-rotinas', component: ListaRotinasComponent, canActivate: [authGuard], data: { animation: 'ListaRotinas' } },
  { path: 'perfil', component: PerfilComponent, canActivate: [authGuard], data: { animation: 'Perfil' } },
  { path: '**', redirectTo: 'novo-treino' },
];
