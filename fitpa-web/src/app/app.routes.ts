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

  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'registrar', component: RegistroComponent, canActivate: [guestGuard] },
  { path: 'esqueci-senha', component: EsqueciSenhaComponent, canActivate: [guestGuard] },
  { path: 'redefinir-senha', component: RedefinirSenhaComponent, canActivate: [guestGuard] },

  { path: 'pesagem', component: PesagemComponent, canActivate: [authGuard] },
  { path: 'exercicios', component: CatalogoComponent, canActivate: [authGuard] },
  { path: 'nova-rotina', component: RotinasComponent, canActivate: [authGuard] },
  { path: 'nova-rotina/:id', component: RotinasComponent, canActivate: [authGuard] },
  { path: 'novo-treino', component: NovoTreinoComponent, canActivate: [authGuard] },
  { path: 'lista-rotinas', component: ListaRotinasComponent, canActivate: [authGuard] },
  { path: 'perfil', component: PerfilComponent, canActivate: [authGuard] },
];
