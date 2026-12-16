import { Component, ChangeDetectorRef, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  readonly appVersion = APP_VERSION;

  credenciais = { username: '', password: '', mfaCode: '' };
  precisaMfa = false;
  carregando = false;
  erro = '';
  mensagemSucesso = '';

  constructor(
    private authService: AuthService,
    private themeService: ThemeService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    const nav = this.router.getCurrentNavigation();
    const state =
      (nav?.extras.state as { emailCadastrado?: string; mensagemSucesso?: string } | undefined) ??
      (isPlatformBrowser(this.platformId)
        ? (history.state as { emailCadastrado?: string; mensagemSucesso?: string } | undefined)
        : undefined);

    if (state?.emailCadastrado) {
      this.credenciais.username = state.emailCadastrado;
    }
    if (state?.mensagemSucesso) {
      this.mensagemSucesso = state.mensagemSucesso;
    }
  }

  entrar() {
    if (!this.credenciais.username.trim() || !this.credenciais.password) {
      this.erro = 'Preencha e-mail/usuário e senha.';
      return;
    }

    this.erro = '';
    this.mensagemSucesso = '';
    this.carregando = true;
    this.cdr.detectChanges();

    const payload = {
      ...this.credenciais,
      username: this.credenciais.username.trim(),
      trustToken: this.authService.obterTrustToken(),
    };

    this.authService.login(payload).subscribe({
      next: (res) => {
        this.authService.salvarToken(res.token);
        if (res.refreshToken) {
          this.authService.salvarRefreshToken(res.refreshToken);
        }
        if (res.trustToken) {
          this.authService.salvarTrustToken(res.trustToken);
        }
        if (res.temaPreferido) {
          this.themeService.aplicarTemaLocal(res.temaPreferido);
        }

        this.carregando = false;
        this.router.navigate(['/']);
      },
      error: (err: HttpErrorResponse) => {
        this.carregando = false;

        let erroObj = err.error;
        if (typeof erroObj === 'string') {
          try {
            erroObj = JSON.parse(erroObj);
          } catch {
            // Mantém o texto bruto caso não seja JSON
          }
        }

        /* [MFA STANDBY] Verificação de código MFA desativada temporariamente
        if (err.status === 401 && erroObj?.requiresMfa) {
          this.precisaMfa = true;
          this.erro = 'MFA exigido. Insira o código do seu Authenticator.';
        } else {
          this.erro = erroObj?.mensagem || 'Usuário, senha ou código inválidos.';
          this.precisaMfa = false;
        }
        */
        this.erro = erroObj?.mensagem || 'Usuário ou senha inválidos.';
        this.precisaMfa = false;

        this.cdr.detectChanges();
      },
    });
  }
}
