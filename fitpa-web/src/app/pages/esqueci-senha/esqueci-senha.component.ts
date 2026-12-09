import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-esqueci-senha',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './esqueci-senha.component.html',
})
export class EsqueciSenhaComponent {
  readonly appVersion = APP_VERSION;

  email = '';
  carregando = false;
  solicitacaoEnviada = false;
  tokenRecebido = '';
  mensagem = '';
  erro = '';

  constructor(
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  recuperar() {
    const emailLimpo = this.email.trim().toLowerCase();
    if (!emailLimpo) {
      this.erro = 'Informe o e-mail cadastrado.';
      return;
    }

    this.erro = '';
    this.carregando = true;
    this.cdr.detectChanges();

    this.authService.esqueciSenha(emailLimpo).subscribe({
      next: (res) => {
        this.carregando = false;
        this.solicitacaoEnviada = true;
        this.tokenRecebido = res?.token ?? '';
        this.mensagem =
          res?.mensagem || 'Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.';
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.carregando = false;
        this.erro = err?.error?.mensagem || 'Não foi possível processar a solicitação. Tente novamente.';
        this.cdr.detectChanges();
      },
    });
  }
}
