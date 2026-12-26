import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-redefinir-senha',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './redefinir-senha.component.html',
})
export class RedefinirSenhaComponent implements OnInit {
  readonly appVersion = APP_VERSION;

  token = '';
  novaSenha = '';
  confirmarNovaSenha = '';
  mostrarNovaSenha = false;
  mostrarConfirmarSenha = false;

  carregando = false;
  sucesso = '';
  erro = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) {
      this.erro = 'Token de recuperação ausente ou inválido.';
    }
  }

  redefinir() {
    if (!this.token) {
      this.erro = 'Token de recuperação inválido.';
      return;
    }

    if (!this.novaSenha || !this.confirmarNovaSenha) {
      this.erro = 'Preencha a nova senha e a confirmação.';
      return;
    }

    if (this.novaSenha.length < 6) {
      this.erro = 'A nova senha deve ter pelo menos 6 caracteres.';
      return;
    }

    if (this.novaSenha !== this.confirmarNovaSenha) {
      this.erro = 'As senhas não coincidem.';
      return;
    }

    this.erro = '';
    this.carregando = true;
    this.cdr.detectChanges();

    this.authService.redefinirSenha(this.token, this.novaSenha).subscribe({
      next: (res) => {
        this.carregando = false;
        this.sucesso = res?.mensagem || 'Senha redefinida com sucesso!';
        this.cdr.detectChanges();

        setTimeout(() => {
          this.router.navigate(['/login'], {
            state: { mensagemSucesso: this.sucesso },
          });
        }, 1200);
      },
      error: (err: HttpErrorResponse) => {
        this.carregando = false;
        this.erro = err?.error?.mensagem || 'Token inválido ou expirado.';
        this.cdr.detectChanges();
      },
    });
  }
}
