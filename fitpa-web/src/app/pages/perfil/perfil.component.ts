import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
// [MFA STANDBY] import QRCode from 'qrcode';
import { AuthService, PerfilUsuario, SessaoAtiva } from '../../services/auth.service';
import { ThemeService, ThemePreference } from '../../services/theme.service';
import { PwaUpdateService } from '../../services/pwa-update.service';
import { FeedbackService, FeedbackItem, TipoFeedback } from '../../services/feedback.service';
import { AnalyticsTreinosComponent } from '../../components/analytics-treinos/analytics-treinos.component';
import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, AnalyticsTreinosComponent],
  templateUrl: './perfil.component.html',
})
export class PerfilComponent implements OnInit, OnDestroy {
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

  // Envio de Feedback do Aplicativo
  readonly tiposFeedback: TipoFeedback[] = ['Erro', 'Melhoria', 'Elogio'];
  formularioFeedbackAberto: boolean = false;
  tipoFeedback: TipoFeedback = 'Erro';
  mensagemFeedback: string = '';
  enviandoFeedback: boolean = false;

  // Painel Admin de Feedbacks (controlado por flag isAdmin do back-end)
  readonly filtrosFeedbackAdmin: readonly ('Todos' | TipoFeedback)[] = [
    'Todos',
    'Erro',
    'Melhoria',
    'Elogio',
  ];
  feedbacksAdmin: FeedbackItem[] = [];
  carregandoFeedbacksAdmin: boolean = false;
  filtroTipoFeedbackAdmin: 'Todos' | TipoFeedback = 'Todos';
  feedbackExcluidoUndo: { item: FeedbackItem; index: number } | null = null;
  private undoFeedbackTimeout: ReturnType<typeof setTimeout> | null = null;
  private feedbackCriadoSub: Subscription | null = null;
  private feedbacksAdminCarregados = false;

  // Meta Semanal (Streak Protection)
  readonly opcoesMetaSemanal = [1, 2, 3, 4, 5, 6, 7];
  salvandoMetaSemanal: boolean = false;

  // Privacidade & LGPD (Backup JSON + Exclusão de Conta)
  exportandoBackup: boolean = false;
  isModalExcluirContaAberto: boolean = false;
  senhaExclusaoConta: string = '';
  excluindoConta: boolean = false;
  erroExclusaoConta: string = '';

  // Feedback
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  constructor(
    private authService: AuthService,
    public themeService: ThemeService,
    public pwaUpdateService: PwaUpdateService,
    private feedbackService: FeedbackService,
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
          isAdmin: dadosToken.isAdmin,
        };
      }
      this.carregarPerfil();
      this.carregarSessoes();

      if (this.isAdminFeedback) {
        this.carregarFeedbacksAdmin();
      }

      this.feedbackCriadoSub = this.feedbackService.feedbackEnviado$.subscribe((novo) => {
        if (this.isAdminFeedback && !this.feedbacksAdmin.some((f) => f.id === novo.id)) {
          this.feedbacksAdmin = [novo, ...this.feedbacksAdmin];
          this.cdr.detectChanges();
        }
      });
    }
  }

  ngOnDestroy() {
    this.feedbackCriadoSub?.unsubscribe();
    this.efetivarExclusaoFeedbackPendente();
  }

  get isAdminFeedback(): boolean {
    return Boolean(this.perfil?.isAdmin);
  }

  get feedbacksAdminFiltrados(): FeedbackItem[] {
    if (this.filtroTipoFeedbackAdmin === 'Todos') {
      return this.feedbacksAdmin;
    }
    return this.feedbacksAdmin.filter((f) => f.tipo === this.filtroTipoFeedbackAdmin);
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
        if (this.isAdminFeedback && !this.feedbacksAdminCarregados) {
          this.carregarFeedbacksAdmin();
        }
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
              isAdmin: dadosAtualizados.isAdmin,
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

  selecionarMetaSemanal(meta: number) {
    if (!this.perfil || this.salvandoMetaSemanal || this.perfil.metaSemanalTreinos === meta) return;

    this.salvandoMetaSemanal = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.authService.atualizarMetaSemanal(meta).subscribe({
      next: (res) => {
        if (this.perfil) {
          this.perfil = { ...this.perfil, metaSemanalTreinos: res.metaSemanalTreinos };
        }
        this.salvandoMetaSemanal = false;
        this.mensagemSucesso = res.mensagem || `Meta semanal atualizada para ${meta}x/semana.`;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao atualizar meta semanal:', err);
        this.salvandoMetaSemanal = false;
        this.mensagemErro = 'Não foi possível atualizar sua meta semanal.';
        this.cdr.detectChanges();
      },
    });
  }

  // --- Feedbacks do Aplicativo ---
  alternarFormularioFeedback() {
    this.formularioFeedbackAberto = !this.formularioFeedbackAberto;
    this.mensagemErro = '';
    this.cdr.detectChanges();
  }

  enviarFeedbackInline() {
    const texto = this.mensagemFeedback.trim();
    if (texto.length < 3 || this.enviandoFeedback) {
      this.mensagemErro = 'Digite pelo menos 3 caracteres para enviar o feedback.';
      return;
    }

    this.enviandoFeedback = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.feedbackService
      .enviarFeedback({
        tipo: this.tipoFeedback,
        mensagem: texto,
        rotaOrigem: '/perfil',
      })
      .subscribe({
        next: () => {
          this.enviandoFeedback = false;
          this.mensagemFeedback = '';
          this.tipoFeedback = 'Erro';
          this.formularioFeedbackAberto = false;
          this.mensagemSucesso = 'Feedback enviado com sucesso! Obrigado pela contribuição.';
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Erro ao enviar feedback:', err);
          this.enviandoFeedback = false;
          this.mensagemErro =
            err?.error?.mensagem || 'Não foi possível enviar o feedback no momento.';
          this.cdr.detectChanges();
        },
      });
  }

  carregarFeedbacksAdmin() {
    if (!this.isAdminFeedback || this.carregandoFeedbacksAdmin) return;
    this.carregandoFeedbacksAdmin = true;
    this.feedbacksAdminCarregados = true;

    this.feedbackService.listarTodosAdmin().subscribe({
      next: (lista) => {
        this.feedbacksAdmin = lista;
        this.carregandoFeedbacksAdmin = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao listar feedbacks admin:', err);
        this.carregandoFeedbacksAdmin = false;
        this.cdr.detectChanges();
      },
    });
  }

  excluirFeedbackAdmin(item: FeedbackItem) {
    if (!this.isAdminFeedback) return;

    // Se já havia outra exclusão aguardando o timer de Desfazer, efetiva-a imediatamente
    this.efetivarExclusaoFeedbackPendente();

    const index = this.feedbacksAdmin.findIndex((f) => f.id === item.id);
    if (index === -1) return;

    this.feedbacksAdmin.splice(index, 1);
    this.feedbackExcluidoUndo = { item, index };
    this.cdr.detectChanges();

    this.undoFeedbackTimeout = setTimeout(() => {
      this.efetivarExclusaoFeedbackPendente();
    }, 5500);
  }

  desfazerExclusaoFeedback() {
    if (!this.feedbackExcluidoUndo) return;

    if (this.undoFeedbackTimeout) {
      clearTimeout(this.undoFeedbackTimeout);
      this.undoFeedbackTimeout = null;
    }

    const { item, index } = this.feedbackExcluidoUndo;
    const pos = Math.min(index, this.feedbacksAdmin.length);
    this.feedbacksAdmin.splice(pos, 0, item);
    this.feedbackExcluidoUndo = null;
    this.cdr.detectChanges();
  }

  private efetivarExclusaoFeedbackPendente() {
    if (this.undoFeedbackTimeout) {
      clearTimeout(this.undoFeedbackTimeout);
      this.undoFeedbackTimeout = null;
    }

    if (!this.feedbackExcluidoUndo) return;

    const pendente = this.feedbackExcluidoUndo;
    this.feedbackExcluidoUndo = null;
    this.cdr.detectChanges();

    this.feedbackService.deletarAdmin(pendente.item.id).subscribe({
      error: (err) => {
        console.error('Erro ao excluir feedback no servidor:', err);
        this.feedbacksAdmin = [pendente.item, ...this.feedbacksAdmin];
        this.mensagemErro = 'Não foi possível excluir o feedback no servidor.';
        this.cdr.detectChanges();
      },
    });
  }

  // --- LGPD: Exportação Completa (JSON) & Exclusão de Conta ---
  exportarBackupJson() {
    if (!isPlatformBrowser(this.platformId) || this.exportandoBackup) return;

    this.exportandoBackup = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.authService.exportarDadosLgpd().subscribe({
      next: (blob) => {
        const agora = new Date();
        const dataLocal = new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000)
          .toISOString()
          .slice(0, 10);

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `fitpa-backup-${dataLocal}.json`;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);

        this.exportandoBackup = false;
        this.mensagemSucesso = 'Backup completo (JSON) baixado com sucesso!';
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao exportar backup LGPD:', err);
        this.exportandoBackup = false;
        this.mensagemErro = 'Não foi possível gerar o backup completo dos seus dados.';
        this.cdr.detectChanges();
      },
    });
  }

  abrirModalExcluirConta() {
    this.senhaExclusaoConta = '';
    this.erroExclusaoConta = '';
    this.isModalExcluirContaAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalExcluirConta() {
    if (this.excluindoConta) return;
    this.isModalExcluirContaAberto = false;
    this.senhaExclusaoConta = '';
    this.erroExclusaoConta = '';
    this.cdr.detectChanges();
  }

  confirmarExclusaoConta() {
    const senha = this.senhaExclusaoConta.trim();
    if (!senha || this.excluindoConta) {
      this.erroExclusaoConta = 'Informe sua senha atual para confirmar.';
      return;
    }

    this.excluindoConta = true;
    this.erroExclusaoConta = '';
    this.cdr.detectChanges();

    this.authService.excluirConta(senha).subscribe({
      next: () => {
        this.excluindoConta = false;
        this.isModalExcluirContaAberto = false;
        this.authService.sair(false);
        this.router.navigate(['/login']);
      },
      error: (err) => {
        console.error('Erro ao excluir conta:', err);
        this.excluindoConta = false;
        this.erroExclusaoConta =
          err?.error?.mensagem || 'Não foi possível excluir a conta. Verifique sua senha.';
        this.cdr.detectChanges();
      },
    });
  }

  logout() {
    this.authService.sair();
    this.router.navigate(['/login']);
  }
}
