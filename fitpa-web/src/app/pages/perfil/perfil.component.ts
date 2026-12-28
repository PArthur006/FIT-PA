import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService, AvatarTipo, PerfilUsuario, SessaoAtiva, SexoUsuario } from '../../services/auth.service';
import { MetricaService } from '../../services/metrica.service';
import { GamificacaoResumo, GamificacaoService } from '../../services/gamificacao.service';
import { ThemeService, ThemePreference } from '../../services/theme.service';
import { PwaUpdateService } from '../../services/pwa-update.service';
import { FeedbackService, FeedbackItem, TipoFeedback } from '../../services/feedback.service';
import { APP_VERSION } from '../../core/app-version';
import { obterDataLocalYMD } from '../../core/date-utils';
import { PluralizarPipe, PtBrNumberPipe } from '../../core/format-utils';
import {
  AVATAR_CORES,
  AVATAR_ICONES,
  UserAvatarComponent,
} from '../../components/user-avatar/user-avatar.component';
import { GamificacaoCardComponent } from '../../components/gamificacao-card/gamificacao-card.component';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PluralizarPipe,
    PtBrNumberPipe,
    UserAvatarComponent,
    GamificacaoCardComponent,
    AppIconComponent,
  ],
  templateUrl: './perfil.component.html',
})
export class PerfilComponent implements OnInit, OnDestroy {
  readonly appVersion = APP_VERSION;
  perfil: PerfilUsuario | null = null;
  carregandoPerfil: boolean = false;

  // Edição de Perfil
  readonly avatarCores = AVATAR_CORES;
  readonly avatarIcones = AVATAR_ICONES;
  readonly hojeIso = obterDataLocalYMD();
  readonly opcoesSexo: ReadonlyArray<{ valor: SexoUsuario; label: string }> = [
    { valor: 'Masculino', label: 'Masculino' },
    { valor: 'Feminino', label: 'Feminino' },
    { valor: 'Outro', label: 'Outro' },
    { valor: 'PrefiroNaoInformar', label: 'Prefiro não informar' },
  ];

  modoEdicao: boolean = false;
  salvandoPerfil: boolean = false;
  editNome: string = '';
  editEmail: string = '';
  editDataNascimento: string = '';
  editSexo: SexoUsuario | '' = '';
  editAvatarTipo: AvatarTipo = 'inicial';
  editAvatarCor: string = '#9333EA';
  editAvatarIcone: string = 'haltere';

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

  // Meta Semanal (Streak Protection) & Créditos
  readonly opcoesMetaSemanal = [1, 2, 3, 4, 5, 6, 7];
  salvandoMetaSemanal: boolean = false;
  gamificacaoResumo: GamificacaoResumo | null = null;
  isSheetGamificacaoAberto: boolean = false;

  // Privacidade & LGPD (Exportações CSV + Backup JSON + Exclusão de Conta)
  exportandoBackup: boolean = false;
  exportandoCsvTipo: 'treinos' | 'pesagem' | 'prs' | null = null;
  isModalExcluirContaAberto: boolean = false;
  senhaExclusaoConta: string = '';
  excluindoConta: boolean = false;
  erroExclusaoConta: string = '';

  // Feedback
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  constructor(
    private authService: AuthService,
    private metricaService: MetricaService,
    private gamificacaoService: GamificacaoService,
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
      this.carregarGamificacao();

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

  carregarGamificacao() {
    this.gamificacaoService.obterResumo().subscribe({
      next: (resumo) => {
        this.gamificacaoResumo = resumo;
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  abrirSheetGamificacao() {
    this.isSheetGamificacaoAberto = true;
    this.cdr.detectChanges();
  }

  fecharSheetGamificacao() {
    this.isSheetGamificacaoAberto = false;
    this.cdr.detectChanges();
  }

  aoAtualizarGamificacao(resumo: GamificacaoResumo) {
    this.gamificacaoResumo = resumo;
    this.cdr.detectChanges();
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

  get editAvatarValorAtual(): string {
    return this.editAvatarTipo === 'icone' ? this.editAvatarIcone : this.editAvatarCor;
  }

  iniciarEdicaoPerfil() {
    if (!this.perfil) return;
    this.editNome = this.perfil.nome || this.perfil.username || '';
    this.editEmail = this.perfil.email || '';
    this.editDataNascimento = this.perfil.dataNascimento ? this.perfil.dataNascimento.slice(0, 10) : '';
    this.editSexo = this.perfil.sexo ?? '';
    this.editAvatarTipo = this.perfil.avatarTipo === 'icone' ? 'icone' : 'inicial';
    if (this.editAvatarTipo === 'icone') {
      this.editAvatarIcone = this.perfil.avatarValor || 'haltere';
      this.editAvatarCor = '#9333EA';
    } else {
      this.editAvatarCor = (this.perfil.avatarValor || '#9333EA').toUpperCase();
      this.editAvatarIcone = 'haltere';
    }
    this.modoEdicao = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();
  }

  selecionarTipoAvatar(tipo: AvatarTipo) {
    this.editAvatarTipo = tipo;
    this.cdr.detectChanges();
  }

  selecionarCorAvatar(hex: string) {
    this.editAvatarTipo = 'inicial';
    this.editAvatarCor = hex;
    this.cdr.detectChanges();
  }

  selecionarIconeAvatar(iconeId: string) {
    this.editAvatarTipo = 'icone';
    this.editAvatarIcone = iconeId;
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

    const dataNascimento = this.editDataNascimento.trim() || null;
    if (dataNascimento && (dataNascimento > this.hojeIso || dataNascimento < '1920-01-01')) {
      this.mensagemErro = 'Informe uma data de nascimento válida (entre 1920 e hoje).';
      return;
    }

    const sexo: SexoUsuario | null = this.editSexo || null;
    const avatarTipo: AvatarTipo = this.editAvatarTipo;
    const avatarValor = this.editAvatarValorAtual;

    this.salvandoPerfil = true;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.authService
      .atualizarPerfil({
        nome,
        email,
        dataNascimento,
        sexo,
        avatarTipo,
        avatarValor,
      })
      .subscribe({
        next: (res) => {
          this.salvandoPerfil = false;

          if (res?.token) {
            this.authService.salvarToken(res.token);
            const dadosAtualizados = this.authService.obterDadosDoToken();
            if (dadosAtualizados) {
              this.perfil = {
                ...this.perfil,
                id: dadosAtualizados.id,
                username: dadosAtualizados.username,
                nome: dadosAtualizados.nome,
                email: dadosAtualizados.email,
                isMfaEnabled: this.perfil?.isMfaEnabled ?? false,
                isAdmin: dadosAtualizados.isAdmin,
                dataNascimento: res.dataNascimento ?? dataNascimento,
                sexo: res.sexo ?? sexo,
                avatarTipo: res.avatarTipo ?? avatarTipo,
                avatarValor: res.avatarValor ?? avatarValor,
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

  selecionarTema(tema: ThemePreference) {
    this.themeService.setTema(tema);
    this.cdr.detectChanges();
  }

  alterarMetaSemanal(delta: number) {
    const atual = this.perfil?.metaSemanalTreinos ?? 4;
    const nova = Math.max(1, Math.min(7, atual + delta));
    if (nova !== atual) {
      this.selecionarMetaSemanal(nova);
    }
  }

  exportarCsv(tipo: 'treinos' | 'pesagem' | 'prs') {
    if (this.exportandoCsvTipo) return;
    this.exportandoCsvTipo = tipo;
    this.mensagemErro = '';
    this.cdr.detectChanges();

    const hoje = obterDataLocalYMD();
    const obs$ =
      tipo === 'treinos'
        ? this.metricaService.exportarTreinosCsv()
        : tipo === 'pesagem'
          ? this.metricaService.exportarPesagemCsv()
          : this.metricaService.exportarPrsCsv();

    const nomeArquivo =
      tipo === 'treinos'
        ? `fitpa-treinos-${hoje}.csv`
        : tipo === 'pesagem'
          ? `fitpa-pesagem-${hoje}.csv`
          : `fitpa-prs-${hoje}.csv`;

    obs$.subscribe({
      next: (blob) => {
        this.metricaService.baixarArquivo(blob, nomeArquivo);
        this.exportandoCsvTipo = null;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(`Erro ao exportar CSV (${tipo}):`, err);
        this.exportandoCsvTipo = null;
        this.mensagemErro = 'Não foi possível exportar o relatório agora.';
        this.cdr.detectChanges();
      },
    });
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
        const dataLocal = obterDataLocalYMD();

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
        this.mensagemSucesso = 'Backup completo baixado com sucesso!';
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
