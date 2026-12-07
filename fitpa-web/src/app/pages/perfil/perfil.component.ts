import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import QRCode from 'qrcode';
import { AuthService, PerfilUsuario } from '../../services/auth/auth.service';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './perfil.component.html',
})
export class PerfilComponent implements OnInit {
  readonly appVersion = APP_VERSION;
  perfil: PerfilUsuario | null = null;
  carregandoPerfil: boolean = false;

  // Fluxo de Setup do MFA
  gerandoMfa: boolean = false;
  ativandoMfa: boolean = false;
  qrCodeDataUrl: string = '';
  chaveManual: string = '';
  codigoMfa: string = '';
  chaveCopiada: boolean = false;

  // Feedback
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      const dadosToken = this.authService.obterDadosDoToken();
      if (dadosToken) {
        this.perfil = {
          id: dadosToken.id,
          username: dadosToken.username,
          nome: dadosToken.nome,
          email: dadosToken.email,
          isMfaEnabled: false,
        };
      }
      this.carregarPerfil();
    }
  }

  carregarPerfil() {
    this.carregandoPerfil = true;
    this.mensagemErro = '';

    this.authService.obterPerfil().subscribe({
      next: (dados) => {
        this.perfil = dados;
        this.carregandoPerfil = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar perfil:', err);
        this.mensagemErro = 'Não foi possível carregar os dados do perfil.';
        this.carregandoPerfil = false;
        this.cdr.detectChanges();
      },
    });
  }

  iniciarConfiguracaoMfa() {
    if (this.gerandoMfa) return;

    this.gerandoMfa = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';

    this.authService.gerarMfa().subscribe({
      next: async (res) => {
        this.chaveManual = res.chaveManual;
        try {
          this.qrCodeDataUrl = await QRCode.toDataURL(res.qrCodeUri, {
            width: 220,
            margin: 2,
            color: {
              dark: '#0A0A0A',
              light: '#FFFFFF',
            },
          });
        } catch (qrErr) {
          console.error('Erro ao renderizar QR Code:', qrErr);
          this.mensagemErro = 'Chave gerada, mas não foi possível renderizar o QR Code. Use a chave manual.';
        }
        this.gerandoMfa = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao gerar MFA:', err);
        this.mensagemErro =
          typeof err?.error === 'string'
            ? err.error
            : 'Erro ao iniciar a configuração do MFA.';
        this.gerandoMfa = false;
        this.cdr.detectChanges();
      },
    });
  }

  confirmarAtivacaoMfa() {
    const codigoLimpo = this.codigoMfa.trim();
    if (codigoLimpo.length !== 6 || this.ativandoMfa) return;

    this.ativandoMfa = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';

    this.authService.ativarMfa(codigoLimpo).subscribe({
      next: (res) => {
        this.ativandoMfa = false;
        this.mensagemSucesso = res?.mensagem || 'MFA ativado com sucesso!';
        if (this.perfil) {
          this.perfil = { ...this.perfil, isMfaEnabled: true };
        }
        this.qrCodeDataUrl = '';
        this.chaveManual = '';
        this.codigoMfa = '';
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao ativar MFA:', err);
        this.mensagemErro =
          typeof err?.error === 'string'
            ? err.error
            : 'Código inválido. Verifique o app autenticador e tente novamente.';
        this.ativandoMfa = false;
        this.cdr.detectChanges();
      },
    });
  }

  copiarChaveManual() {
    if (!this.chaveManual || !isPlatformBrowser(this.platformId)) return;

    navigator.clipboard?.writeText(this.chaveManual).then(() => {
      this.chaveCopiada = true;
      this.cdr.detectChanges();
      setTimeout(() => {
        this.chaveCopiada = false;
        this.cdr.detectChanges();
      }, 2000);
    });
  }

  logout() {
    this.authService.sair();
    this.router.navigate(['/login']);
  }
}
