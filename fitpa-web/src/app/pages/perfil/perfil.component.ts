import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
// [MFA STANDBY] import QRCode from 'qrcode';
import { AuthService, PerfilUsuario, SessaoAtiva } from '../../services/auth.service';
import { ThemeService, ThemePreference } from '../../services/theme.service';
import { PwaUpdateService } from '../../services/pwa-update.service';
import { AnalyticsTreinosComponent } from '../../components/analytics-treinos/analytics-treinos.component';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, AnalyticsTreinosComponent],
  templateUrl: './perfil.component.html',
})
export class PerfilComponent implements OnInit {
  readonly appVersion = APP_VERSION;
  abaAtiva: 'conta' | 'analytics' = 'conta';
  perfil: PerfilUsuario | null = null;
  carregandoPerfil: boolean = false;

  // Edição de Perfil
  modoEdicao: boolean = false;
  salvandoPerfil: boolean = false;
  editNome: string = '';
  editEmail: string = '';

  // Fluxo de Setup do MFA
  gerandoMfa: boolean = false;
  ativandoMfa: boolean = false;
  qrCodeDataUrl: string = '';
  chaveManual: string = '';
  codigoMfa: string = '';
  chaveCopiada: boolean = false;

  // Sessões Ativas (Refresh Tokens)
  sessoesAtivas: SessaoAtiva[] = [];
  carregandoSessoes: boolean = false;
  revogandoTodas: boolean = false;

  // Feedback
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  constructor(
    private authService: AuthService,
    public themeService: ThemeService,
    public pwaUpdateService: PwaUpdateService,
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
      this.carregarSessoes();
    }
  }

  carregarSessoes() {
    this.carregandoSessoes = true;
    this.authService.listarSessoes().subscribe({
      next: (lista) => {
        this.sessoesAtivas = lista;
        this.carregandoSessoes = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.carregandoSessoes = false;
        this.cdr.detectChanges();
      },
    });
  }

  revogarSessao(id: number) {
    this.authService.revogarSessao(id).subscribe({
      next: () => {
        this.sessoesAtivas = this.sessoesAtivas.filter((s) => s.id !== id);
        this.mensagemSucesso = 'Sessão revogada com sucesso.';
        this.cdr.detectChanges();
      },
      error: () => {
        this.mensagemErro = 'Não foi possível revogar a sessão.';
        this.cdr.detectChanges();
      },
    });
  }

  revogarTodasSessoes() {
    if (this.revogandoTodas) return;
    this.revogandoTodas = true;
    this.authService.revogarTodasSessoes().subscribe({
      next: () => {
        this.revogandoTodas = false;
        this.logout();
      },
      error: () => {
        this.revogandoTodas = false;
        this.mensagemErro = 'Não foi possível encerrar todas as sessões.';
        this.cdr.detectChanges();
      },
    });
  }

  carregarPerfil() {
    this.carregandoPerfil = true;
    this.mensagemErro = '';

    this.authService.obterPerfil().subscribe({
      next: (dados) => {
        this.perfil = dados;
        if (dados.temaPreferido) {
          this.themeService.aplicarTemaLocal(dados.temaPreferido);
        }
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

  iniciarEdicaoPerfil() {
    if (!this.perfil) return;
    this.editNome = this.perfil.nome || this.perfil.username || '';
    this.editEmail = this.perfil.email || '';
    this.modoEdicao = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();
  }

  cancelarEdicaoPerfil() {
    if (this.salvandoPerfil) return;
    this.modoEdicao = false;
    this.mensagemErro = '';
    this.cdr.detectChanges();
  }

  salvarPerfil() {
    const nome = this.editNome.trim();
    const email = this.editEmail.trim().toLowerCase();

    if (!nome || !email) {
      this.mensagemErro = 'Preencha nome e e-mail.';
      return;
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValido) {
      this.mensagemErro = 'Informe um endereço de e-mail válido.';
      return;
    }

    this.salvandoPerfil = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.authService.atualizarPerfil({ nome, email }).subscribe({
      next: (res) => {
        this.salvandoPerfil = false;

        if (res?.token) {
          this.authService.salvarToken(res.token);
          const dadosAtualizados = this.authService.obterDadosDoToken();
          if (dadosAtualizados) {
            this.perfil = {
              id: dadosAtualizados.id,
              username: dadosAtualizados.username,
              nome: dadosAtualizados.nome,
              email: dadosAtualizados.email,
              isMfaEnabled: this.perfil?.isMfaEnabled ?? false,
            };
          }
        }

        this.modoEdicao = false;
        this.mensagemSucesso = res?.mensagem || 'Perfil atualizado com sucesso!';
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao atualizar perfil:', err);
        this.salvandoPerfil = false;
        this.mensagemErro =
          err?.error?.mensagem ||
          (typeof err?.error === 'string' ? err.error : 'Não foi possível atualizar o perfil.');
        this.cdr.detectChanges();
      },
    });
  }

  /* [MFA STANDBY] Fluxo de Setup do MFA desativado temporariamente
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
  */

  selecionarTema(tema: ThemePreference) {
    this.themeService.setTema(tema);
    this.cdr.detectChanges();
  }

  logout() {
    this.authService.sair();
    this.router.navigate(['/login']);
  }
}
