import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { APP_VERSION } from '../../core/app-version';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AppIconComponent],
  templateUrl: './registro.component.html',
})
export class RegistroComponent {
  readonly appVersion = APP_VERSION;

  formulario = {
    nome: '',
    email: '',
    password: '',
    confirmacaoSenha: '',
  };

  mostrarSenha = false;
  mostrarConfirmacao = false;
  carregando = false;
  erro = '';

  get senhaTemTamanhoMinimo(): boolean {
    return this.formulario.password.length >= 6;
  }

  get senhasCoincidem(): boolean {
    return (
      this.formulario.confirmacaoSenha.length > 0 &&
      this.formulario.password === this.formulario.confirmacaoSenha
    );
  }

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  registrar() {
    const nome = this.formulario.nome.trim();
    const email = this.formulario.email.trim().toLowerCase();
    const password = this.formulario.password;
    const confirmacaoSenha = this.formulario.confirmacaoSenha;

    if (!nome || !email || !password || !confirmacaoSenha) {
      this.erro = 'Preencha todos os campos obrigatórios.';
      return;
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValido) {
      this.erro = 'Informe um endereço de e-mail válido.';
      return;
    }

    if (password.length < 6) {
      this.erro = 'A senha deve ter pelo menos 6 caracteres.';
      return;
    }

    if (password !== confirmacaoSenha) {
      this.erro = 'As senhas não coincidem.';
      return;
    }

    this.erro = '';
    this.carregando = true;
    this.cdr.detectChanges();

    this.authService.registrar({ nome, email, password }).subscribe({
      next: (res) => {
        this.carregando = false;
        this.router.navigate(['/login'], {
          state: {
            emailCadastrado: email,
            mensagemSucesso: res?.mensagem || 'Conta criada com sucesso! Faça login para continuar.',
          },
        });
      },
      error: (err: HttpErrorResponse) => {
        this.carregando = false;

        let erroObj = err.error;
        if (typeof erroObj === 'string') {
          try {
            erroObj = JSON.parse(erroObj);
          } catch {
            // Mantém como string caso a API retorne texto simples
          }
        }

        this.erro =
          (typeof erroObj === 'string' ? erroObj : erroObj?.mensagem) ||
          'Não foi possível concluir o cadastro. Tente novamente.';

        this.cdr.detectChanges();
      },
    });
  }
}
