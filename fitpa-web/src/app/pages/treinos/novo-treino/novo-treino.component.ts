import {
  Component,
  OnInit,
  OnDestroy,
  PLATFORM_ID,
  Inject,
  ChangeDetectorRef,
  HostListener,
  ViewChild,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ExercicioService, Exercicio, ExercicioSimilar } from '../../../services/exercicio.service';
import {
  TreinoService,
  TreinoCreateDto,
  TreinoResponseDto,
  UltimaExecucaoExercicioDto,
  TipoSerie,
  NovoPrDetectadoDto,
} from '../../../services/treino.service';
import { calcularOneRmEpley } from '../../../core/fitness-math';
import { obterDataLocalYMD } from '../../../core/date-utils';
import { formatarCronometroTreino } from '../../../core/format-utils';
import { RotinaService, RotinaResponseDto } from '../../../services/rotina.service';
import { MetricaService, MetricasHistoricoResponse } from '../../../services/metrica.service';
import { GamificacaoResumo, GamificacaoService } from '../../../services/gamificacao.service';
import { TreinoDraftService } from '../../../services/treino-draft.service';
import { OfflineSyncService } from '../../../services/offline-sync.service';
import { WorkoutShareCardService } from '../../../services/workout-share-card.service';
import { FeedbackService } from '../../../services/feedback.service';
import { HomeCalendarComponent } from '../../../components/home-calendar/home-calendar.component';
import { RestTimerComponent } from '../../../components/rest-timer/rest-timer.component';
import { PlateCalculatorComponent } from '../../../components/plate-calculator/plate-calculator.component';
import { IsometricTimerComponent } from '../../../components/isometric-timer/isometric-timer.component';
import { ExercicioBuscaModalComponent } from '../../../components/exercicio-busca-modal/exercicio-busca-modal.component';
import { ExerciciosSimilaresModalComponent } from '../../../components/exercicios-similares-modal/exercicios-similares-modal.component';
import { ExercicioSheetComponent } from '../../../components/exercicio-sheet/exercicio-sheet.component';
import { ActionSheetComponent, ActionSheetItem } from '../../../components/action-sheet/action-sheet.component';
import { GamificacaoCardComponent } from '../../../components/gamificacao-card/gamificacao-card.component';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { SwipeToDeleteDirective } from '../../../directives/swipe-to-delete.directive';
import { DecimalInputDirective } from '../../../directives/decimal-input.directive';

interface SerieUI {
  repeticoes: number;
  peso: number;
  duracaoSegundos?: number | null;
  nota?: string;
  tipoSerie: TipoSerie;
  rpe?: number | null;
  concluida: boolean;
}

interface ExercicioTreinoUI {
  exercicio: Exercicio;
  series: SerieUI[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

@Component({
  selector: 'app-novo-treino',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    HomeCalendarComponent,
    RestTimerComponent,
    PlateCalculatorComponent,
    IsometricTimerComponent,
    ExercicioBuscaModalComponent,
    ExerciciosSimilaresModalComponent,
    ExercicioSheetComponent,
    ActionSheetComponent,
    GamificacaoCardComponent,
    AppIconComponent,
    SwipeToDeleteDirective,
    DecimalInputDirective,
  ],
  templateUrl: './novo-treino.component.html',
})
export class NovoTreinoComponent implements OnInit, OnDestroy {
  @ViewChild(RestTimerComponent) restTimer?: RestTimerComponent;

  private readonly MAX_INATIVIDADE_MIN = 45;
  private readonly MAX_SESSAO_AUTO_MIN = 180;

  // Sheet unificado do exercício e Action Sheet do cabeçalho
  exercicioDemo: Exercicio | null = null;
  isActionSheetTreinoAberto = false;

  get acoesTreinoConcluido(): ActionSheetItem[] {
    return [
      {
        id: 'compartilhar',
        label: this.compartilhandoCard ? 'Gerando imagem...' : 'Compartilhar treino',
        icon: 'share',
        disabled: this.compartilhandoCard,
      },
      {
        id: 'excluir',
        label: 'Excluir treino',
        icon: 'trash',
        destructive: true,
      },
    ];
  }

  private toastTimeout: ReturnType<typeof setTimeout> | null = null;
  private undoTimeout: ReturnType<typeof setTimeout> | null = null;
  private sessaoTickInterval: ReturnType<typeof setInterval> | null = null;
  private catalogoPrefetchTimeout: ReturnType<typeof setTimeout> | null = null;
  private catalogoSolicitado = false;
  toastRascunho: string = '';
  exercicioRemovidoUndo: { item: ExercicioTreinoUI; index: number } | null = null;

  // Rastreamento de Duração Total vs Descanso (com proteção contra treino esquecido aberto)
  inicioSessaoUtc: string | null = null;
  ultimaInteracaoUtc: string | null = null;
  tempoDescansoSegundos: number = 0;
  duracaoManualMinutos: number | null = null;
  sessaoEsquecidaAberta: boolean = false;
  editandoDuracaoSessao: boolean = false;
  duracaoSalvaSegundos: number | null = null;
  descansoSalvoSegundos: number | null = null;

  catalogoCompleto: Exercicio[] = [];
  gruposMusculares: string[] = [];

  // Estado transferido da tela de Rotinas
  rotinaImportada: RotinaResponseDto | null = null;
  rotinaOrigemNome: string = '';

  // Dados do Treino do Dia
  treinoIdAtual: number | null = null;
  exerciciosExecutados: ExercicioTreinoUI[] = [];
  private backupExerciciosAntesEdicao: ExercicioTreinoUI[] = [];
  dataTreino: string = '';

  // Métricas e Gamificação para o Calendário Expansível
  metricas: MetricasHistoricoResponse | null = null;
  carregandoMetricas: boolean = false;
  gamificacaoResumo: GamificacaoResumo | null = null;
  isSheetGamificacaoAberto: boolean = false;

  // Histórico da última execução por exercício (para consulta rápida durante o treino)
  ultimasExecucoes: Record<number, UltimaExecucaoExercicioDto> = {};
  carregandoUltimasExecucoes: boolean = false;
  historicoCarregado: boolean = false;
  infoHistoricoAbertaId: number | null = null;
  infoHistoricoModalAberta: boolean = false;

  // Estados de carregamento, CRUD e modo leitura
  carregandoTreino: boolean = false;
  arrastandoExercicio: boolean = false;
  copiandoUltimoTreino: boolean = false;
  salvando: boolean = false;
  excluindo: boolean = false;
  treinoConcluido: boolean = false;
  modoEdicaoTreino: boolean = false;
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  // Controles de UX (Modais)
  isModalBuscaAberto: boolean = false;
  isModalEdicaoAberto: boolean = false;
  isModalExcluirTreinoAberto: boolean = false;
  isModalDescartarRascunhoAberto: boolean = false;
  exercicioAtualEdicao: ExercicioTreinoUI | null = null;
  indexEdicaoAtual: number = -1;

  // Modal de Substituição por Exercícios Similares
  isModalSimilaresAberto: boolean = false;
  carregandoSimilares: boolean = false;
  erroSimilares: string = '';
  indexParaSubstituir: number = -1;
  exercicioAlvoSubstituicao: Exercicio | null = null;
  exerciciosSimilares: ExercicioSimilar[] = [];

  // Calculadora de Anilhas
  isCalculadoraAnilhasAberta: boolean = false;
  pesoAlvoCalculadora: number = 60;
  indexSerieCalculadora: number | null = null;

  // Temporizador de Isometria (série selecionada dentro do modal)
  indexSerieTimerIsometria: number = 0;

  // Celebração de Novos PRs detectados ao salvar o treino
  novosPrsCelebracao: NovoPrDetectadoDto[] = [];
  isModalPrsAberto: boolean = false;
  compartilhandoCard: boolean = false;

  constructor(
    private exercicioService: ExercicioService,
    private treinoService: TreinoService,
    private rotinaService: RotinaService,
    private metricaService: MetricaService,
    private gamificacaoService: GamificacaoService,
    private draftService: TreinoDraftService,
    private offlineSyncService: OfflineSyncService,
    private shareCardService: WorkoutShareCardService,
    public feedbackService: FeedbackService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef,
  ) {
    this.dataTreino = this.treinoService.obterDataSelecionada();

    const nav = this.router.getCurrentNavigation();
    const stateRotina = nav?.extras.state?.['rotinaBase'] as RotinaResponseDto | undefined;
    if (stateRotina) {
      this.rotinaImportada = stateRotina;
    } else if (isPlatformBrowser(this.platformId)) {
      const historyRotina = history.state?.['rotinaBase'] as RotinaResponseDto | undefined;
      if (historyRotina) {
        this.rotinaImportada = historyRotina;
      }
    }
  }

  get emModoSomenteLeitura(): boolean {
    return this.treinoConcluido && !this.modoEdicaoTreino;
  }

  get isDataDiferenteDeHoje(): boolean {
    return Boolean(this.dataTreino) && this.dataTreino !== this.obterDataAtualFormatada();
  }

  get textoDataDiferente(): string {
    return this.dataTreino < this.obterDataAtualFormatada()
      ? 'Registrando para data passada'
      : 'Registrando para data futura';
  }

  get tituloDataCabecalho(): string {
    if (!this.dataTreino || this.dataTreino === this.obterDataAtualFormatada()) {
      return 'Treino de Hoje';
    }
    const partes = this.dataTreino.split('-');
    if (partes.length === 3) {
      return `Treino de ${partes[2]}/${partes[1]}`;
    }
    return 'Treino do Dia';
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.iniciarTickSessao();
      this.carregarMetricas();
      this.carregarGamificacao();
      this.carregarUltimasExecucoes();

      // Prioriza os dados críticos da Home; pré-carrega o catálogo completo em segundo plano
      this.catalogoPrefetchTimeout = setTimeout(() => {
        this.garantirCatalogoCarregado();
      }, 250);

      // 1. Prioridade: Rotina vinda via History State ("Iniciar Treino")
      if (this.rotinaImportada && this.rotinaImportada.exercicios?.length > 0) {
        this.preencherComRotina(this.rotinaImportada);
        this.salvarRascunho();
        this.cdr.detectChanges();
        return;
      }

      // 2. Fallback de URL com ?rotinaId=
      const rotinaIdParam = this.route.snapshot.queryParamMap.get('rotinaId');
      if (rotinaIdParam) {
        const rotinaId = Number(rotinaIdParam);
        if (!isNaN(rotinaId)) {
          this.carregarRotinaPorId(rotinaId);
          return;
        }
      }

      // 3. Restauração automática de rascunho salvo no localStorage
      if (this.restaurarRascunho()) {
        this.cdr.detectChanges();
        return;
      }

      // 4. Fluxo padrão: busca treino salvo para a data atual
      this.carregarTreinoPorData();
    }
  }

  private garantirCatalogoCarregado(): void {
    if (this.catalogoSolicitado) return;
    this.catalogoSolicitado = true;

    this.exercicioService.obterGruposMusculares().subscribe({
      next: (grupos) => {
        this.gruposMusculares = grupos;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao buscar grupos musculares:', err);
        this.cdr.detectChanges();
      },
    });

    this.exercicioService.listarTodos().subscribe({
      next: (dados) => {
        this.catalogoCompleto = dados;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar catálogo:', err);
        this.cdr.detectChanges();
      },
    });
  }

  ngOnDestroy() {
    if (this.sessaoTickInterval) {
      clearInterval(this.sessaoTickInterval);
      this.sessaoTickInterval = null;
    }
    if (this.catalogoPrefetchTimeout) {
      clearTimeout(this.catalogoPrefetchTimeout);
      this.catalogoPrefetchTimeout = null;
    }
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    if (this.undoTimeout) {
      clearTimeout(this.undoTimeout);
    }
  }

  private iniciarTickSessao(): void {
    if (this.sessaoTickInterval) clearInterval(this.sessaoTickInterval);
    this.sessaoTickInterval = setInterval(() => {
      if (
        !this.emModoSomenteLeitura &&
        this.exerciciosExecutados.length > 0 &&
        this.inicioSessaoUtc &&
        this.duracaoManualMinutos === null
      ) {
        this.avaliarSessaoEsquecidaAberta();
        this.cdr.detectChanges();
      }
    }, 1_000);
  }

  private registrarAtividadeSessao(): void {
    if (this.emModoSomenteLeitura || this.exerciciosExecutados.length === 0) return;

    const agoraIso = new Date().toISOString();
    if (!this.inicioSessaoUtc) {
      this.inicioSessaoUtc = agoraIso;
      this.ultimaInteracaoUtc = agoraIso;
      this.sessaoEsquecidaAberta = false;
      return;
    }

    this.avaliarSessaoEsquecidaAberta();
    if (!this.sessaoEsquecidaAberta) {
      this.ultimaInteracaoUtc = agoraIso;
    }
  }

  private avaliarSessaoEsquecidaAberta(): void {
    if (!this.inicioSessaoUtc || this.duracaoManualMinutos !== null) return;

    const inicioMs = Date.parse(this.inicioSessaoUtc);
    const ultimaMs = this.ultimaInteracaoUtc ? Date.parse(this.ultimaInteracaoUtc) : inicioMs;
    if (isNaN(inicioMs) || isNaN(ultimaMs)) return;

    const agoraMs = Date.now();
    const minutosDesdeInicio = (agoraMs - inicioMs) / 60_000;
    const minutosInativo = (agoraMs - ultimaMs) / 60_000;

    if (minutosInativo >= this.MAX_INATIVIDADE_MIN || minutosDesdeInicio >= this.MAX_SESSAO_AUTO_MIN) {
      const minutosAtivosEstimados = Math.max(
        1,
        Math.min(this.MAX_SESSAO_AUTO_MIN, Math.round((ultimaMs - inicioMs) / 60_000))
      );
      this.sessaoEsquecidaAberta = true;
      this.duracaoManualMinutos = minutosAtivosEstimados;
    }
  }

  get duracaoTotalAtualSegundos(): number {
    if (this.emModoSomenteLeitura) {
      return this.duracaoSalvaSegundos ?? 0;
    }
    if (this.duracaoManualMinutos !== null) {
      return Math.max(0, Math.min(300, Math.round(Number(this.duracaoManualMinutos) || 0))) * 60;
    }
    if (!this.inicioSessaoUtc) return 0;
    const inicioMs = Date.parse(this.inicioSessaoUtc);
    if (isNaN(inicioMs)) return 0;
    const seg = Math.max(0, Math.floor((Date.now() - inicioMs) / 1000));
    return Math.min(this.MAX_SESSAO_AUTO_MIN * 60, seg);
  }

  get tempoDescansoExibidoSegundos(): number {
    const descanso = this.emModoSomenteLeitura
      ? (this.descansoSalvoSegundos ?? 0)
      : this.tempoDescansoSegundos;
    const total = this.duracaoTotalAtualSegundos;
    return total > 0 ? Math.min(descanso, total) : descanso;
  }

  get tempoAtivoExibidoSegundos(): number {
    return Math.max(0, this.duracaoTotalAtualSegundos - this.tempoDescansoExibidoSegundos);
  }

  formatarCronometro(segundos: number): string {
    return formatarCronometroTreino(segundos);
  }

  formatarDuracaoMinutos(segundos: number): string {
    const totalMin = Math.max(0, Math.round(segundos / 60));
    if (totalMin < 60) return `${totalMin} min`;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  aoRegistrarDescanso(segundos: number): void {
    if (this.emModoSomenteLeitura || segundos <= 0) return;
    this.tempoDescansoSegundos = Math.min(10800, this.tempoDescansoSegundos + segundos);
    this.registrarAtividadeSessao();
    this.salvarRascunho();
    this.cdr.detectChanges();
  }

  reiniciarCronometroSessao(): void {
    const agoraIso = new Date().toISOString();
    this.inicioSessaoUtc = agoraIso;
    this.ultimaInteracaoUtc = agoraIso;
    this.tempoDescansoSegundos = 0;
    this.duracaoManualMinutos = null;
    this.sessaoEsquecidaAberta = false;
    this.editandoDuracaoSessao = false;
    this.salvarRascunho();
    this.exibirToastRascunho('Tempo da sessão reiniciado!');
    this.cdr.detectChanges();
  }

  alternarEdicaoDuracaoSessao(): void {
    this.editandoDuracaoSessao = !this.editandoDuracaoSessao;
    if (this.editandoDuracaoSessao && this.duracaoManualMinutos === null) {
      this.duracaoManualMinutos = Math.max(1, Math.round(this.duracaoTotalAtualSegundos / 60));
    }
    this.cdr.detectChanges();
  }

  salvarDuracaoManual(): void {
    if (this.duracaoManualMinutos !== null) {
      this.duracaoManualMinutos = Math.max(1, Math.min(300, Math.round(Number(this.duracaoManualMinutos) || 1)));
    }
    this.editandoDuracaoSessao = false;
    this.sessaoEsquecidaAberta = false;
    this.salvarRascunho();
    this.cdr.detectChanges();
  }

  private resetarTemposSessao(): void {
    this.inicioSessaoUtc = null;
    this.ultimaInteracaoUtc = null;
    this.tempoDescansoSegundos = 0;
    this.duracaoManualMinutos = null;
    this.sessaoEsquecidaAberta = false;
    this.editandoDuracaoSessao = false;
  }

  // --- Salvamento Automático Local (Rascunho PWA) ---
  @HostListener('window:visibilitychange')
  aoMudarVisibilidadePagina() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (document.visibilityState === 'hidden') {
      this.salvarRascunho();
    } else if (document.visibilityState === 'visible') {
      this.avaliarSessaoEsquecidaAberta();
      this.cdr.detectChanges();
    }
  }

  @HostListener('window:pagehide')
  aoOcultarPagina() {
    this.salvarRascunho();
  }

  salvarRascunho(): void {
    if (this.emModoSomenteLeitura) return;

    this.registrarAtividadeSessao();

    this.draftService.salvar<ExercicioTreinoUI>({
      dataTreino: this.dataTreino,
      rotinaOrigemNome: this.rotinaOrigemNome,
      exerciciosExecutados: this.exerciciosExecutados,
      treinoIdAtual: this.treinoIdAtual,
      modoEdicaoTreino: this.modoEdicaoTreino,
      inicioSessaoUtc: this.inicioSessaoUtc,
      ultimaInteracaoUtc: this.ultimaInteracaoUtc,
      tempoDescansoSegundos: this.tempoDescansoSegundos,
      duracaoManualMinutos: this.duracaoManualMinutos,
    });
  }

  limparRascunho(): void {
    this.draftService.limpar();
  }

  private restaurarRascunho(): boolean {
    const dados = this.draftService.carregar<ExercicioTreinoUI>();
    if (!dados) return false;

    this.dataTreino = dados.dataTreino || this.obterDataAtualFormatada();
    this.treinoService.definirDataSelecionada(this.dataTreino);
    this.rotinaOrigemNome = dados.rotinaOrigemNome || '';
    this.exerciciosExecutados = dados.exerciciosExecutados;
    this.treinoIdAtual = dados.treinoIdAtual ?? null;
    this.modoEdicaoTreino = Boolean(dados.modoEdicaoTreino);
    this.treinoConcluido = Boolean(dados.modoEdicaoTreino);
    this.inicioSessaoUtc = dados.inicioSessaoUtc ?? new Date().toISOString();
    this.ultimaInteracaoUtc = dados.ultimaInteracaoUtc ?? this.inicioSessaoUtc;
    this.tempoDescansoSegundos = dados.tempoDescansoSegundos ?? 0;
    this.duracaoManualMinutos = dados.duracaoManualMinutos ?? null;
    this.avaliarSessaoEsquecidaAberta();

    this.exibirToastRascunho('Rascunho recuperado!');
    return true;
  }

  private exibirToastRascunho(mensagem: string) {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastRascunho = mensagem;
    this.cdr.detectChanges();

    this.toastTimeout = setTimeout(() => {
      this.toastRascunho = '';
      this.cdr.detectChanges();
    }, 3500);
  }

  private obterDataAtualFormatada(): string {
    return obterDataLocalYMD();
  }

  private carregarRotinaPorId(rotinaId: number) {
    this.carregandoTreino = true;
    this.rotinaService.obterRotinaPorId(rotinaId).subscribe({
      next: (rotina) => {
        this.carregandoTreino = false;
        this.rotinaImportada = rotina;
        this.preencherComRotina(rotina);
        this.salvarRascunho();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar rotina para treino:', err);
        this.carregandoTreino = false;
        this.mensagemErro = 'Não foi possível carregar os exercícios da rotina selecionada.';
        this.cdr.detectChanges();
      },
    });
  }

  private normalizarTipoExercicio(tipo?: string | null): 'Musculacao' | 'Cardio' | 'Isometria' {
    if (tipo === 'Cardio') return 'Cardio';
    if (tipo === 'Isometria') return 'Isometria';
    return 'Musculacao';
  }

  formatarTempoSegundos(seg?: number | null): string {
    const total = Math.max(0, Math.round(Number(seg) || 0));
    if (total < 60) return `${total}s`;
    const min = Math.floor(total / 60);
    const resto = total % 60;
    return `${min}m ${String(resto).padStart(2, '0')}s`;
  }

  private preencherComRotina(rotina: RotinaResponseDto) {
    this.treinoIdAtual = null;
    this.treinoConcluido = false;
    this.modoEdicaoTreino = false;
    this.rotinaOrigemNome = rotina.nome;

    this.exerciciosExecutados = [...rotina.exercicios]
      .sort((a, b) => a.ordem - b.ordem)
      .map((ex) => {
        const tipo = this.normalizarTipoExercicio(ex.tipo);
        const isCardio = tipo === 'Cardio';
        const isIsometria = tipo === 'Isometria';

        return {
          exercicio: {
            id: ex.exercicioId,
            nome: ex.nomeExercicio,
            grupoMuscular: ex.grupoMuscular,
            tipo,
          },
          series: isCardio
            ? []
            : Array.from({ length: Math.max(1, ex.series ?? 3) }, () => ({
                repeticoes: isIsometria ? 0 : 10,
                peso: 0,
                duracaoSegundos: isIsometria ? 45 : null,
                nota: '',
                tipoSerie: 'Trabalho' as TipoSerie,
                rpe: null,
                concluida: false,
              })),
          duracaoMinutos: isCardio ? (ex.duracaoMinutos ?? 20) : null,
          distanciaKm: isCardio ? (ex.distanciaKm ?? null) : null,
          nivel: isCardio ? (ex.nivel ?? null) : null,
        };
      });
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

  carregarMetricas() {
    this.carregandoMetricas = true;

    this.metricaService.obterHistorico(112).subscribe({
      next: (dados) => {
        this.metricas = dados;
        this.carregandoMetricas = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar métricas do calendário:', err);
        this.carregandoMetricas = false;
        this.cdr.detectChanges();
      },
    });
  }

  carregarUltimasExecucoes(excluirTreinoId?: number | null) {
    this.carregandoUltimasExecucoes = true;
    const idParaExcluir =
      excluirTreinoId !== undefined
        ? excluirTreinoId
        : this.modoEdicaoTreino
          ? this.treinoIdAtual
          : null;

    this.treinoService.obterUltimasExecucoes(idParaExcluir).subscribe({
      next: (lista) => {
        const mapa: Record<number, UltimaExecucaoExercicioDto> = {};
        for (const item of lista ?? []) {
          mapa[item.exercicioId] = item;
        }
        this.ultimasExecucoes = mapa;
        this.carregandoUltimasExecucoes = false;
        this.historicoCarregado = true;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar histórico de últimas execuções:', err);
        this.carregandoUltimasExecucoes = false;
        this.cdr.detectChanges();
      },
    });
  }

  obterUltimaExecucao(exercicioId: number): UltimaExecucaoExercicioDto | null {
    return this.ultimasExecucoes[exercicioId] ?? null;
  }

  obterResumoUltimoExercicio(exercicioId: number, tipo?: string): string {
    const ultimo = this.ultimasExecucoes[exercicioId];
    if (!ultimo) return '';

    if (tipo === 'Cardio') {
      const partes: string[] = [];
      if (ultimo.duracaoMinutos != null) partes.push(`${ultimo.duracaoMinutos} min`);
      if (ultimo.distanciaKm != null) partes.push(`${ultimo.distanciaKm} km`);
      if (ultimo.nivel != null) partes.push(`Nível ${ultimo.nivel}`);
      return partes.length > 0 ? `Último: ${partes.join(' · ')}` : '';
    }

    if (tipo === 'Isometria') {
      if (ultimo.duracaoSegundosDestaque != null && ultimo.duracaoSegundosDestaque > 0) {
        return `Último: ${this.formatarTempoSegundos(ultimo.duracaoSegundosDestaque)}`;
      }
      const primeiraDuracao = ultimo.series?.find((s) => (s.duracaoSegundos ?? 0) > 0)?.duracaoSegundos;
      return primeiraDuracao ? `Último: ${this.formatarTempoSegundos(primeiraDuracao)}` : '';
    }

    if (!ultimo.series || ultimo.series.length === 0) return '';
    return `Último: ${ultimo.pesoDestaque}kg - ${ultimo.repeticoesDestaque} reps`;
  }

  obterResumoUltimaSerie(exercicioId: number, indexSerie: number, tipo?: string): string {
    const ultimo = this.ultimasExecucoes[exercicioId];
    if (!ultimo || !ultimo.series || ultimo.series.length === 0) return '';

    const serieRef = ultimo.series[indexSerie] ?? ultimo.series[ultimo.series.length - 1];
    if (!serieRef) return '';
    const sufixoNota = serieRef.nota ? ` · "${serieRef.nota}"` : '';
    if (tipo === 'Isometria') {
      if (!serieRef.duracaoSegundos) return '';
      return `Último: ${this.formatarTempoSegundos(serieRef.duracaoSegundos)}${sufixoNota}`;
    }
    return `Último: ${serieRef.peso}kg - ${serieRef.repeticoes} reps${sufixoNota}`;
  }

  formatarDataBr(dataIso: string | undefined | null): string {
    if (!dataIso) return '';
    const partes = dataIso.slice(0, 10).split('-');
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  alternarInfoHistorico(exercicioId: number) {
    this.infoHistoricoAbertaId = this.infoHistoricoAbertaId === exercicioId ? null : exercicioId;
    this.cdr.detectChanges();
  }

  alternarInfoModal() {
    this.infoHistoricoModalAberta = !this.infoHistoricoModalAberta;
    this.cdr.detectChanges();
  }

  iniciarDescansoRapido(segundos?: number, abrirPainel: boolean = false) {
    this.restTimer?.iniciarDescanso(segundos, abrirPainel);
  }

  aoSelecionarDataCalendario(novaDataIso: string) {
    if (!novaDataIso || novaDataIso === this.dataTreino) return;
    this.dataTreino = novaDataIso;
    this.treinoService.definirDataSelecionada(novaDataIso);
    this.aoMudarData();
  }

  aoMudarData() {
    if (!this.dataTreino) return;
    this.mensagemSucesso = '';
    this.mensagemErro = '';
    this.carregarUltimasExecucoes();

    // Proteção de estado: se há rotina importada ou exercícios não salvos/em edição,
    // não sobrescreve a tela com GET ao trocar a data do calendário.
    const temExerciciosPendentes = !this.treinoConcluido && this.exerciciosExecutados.length > 0;
    if (temExerciciosPendentes || this.modoEdicaoTreino) {
      this.salvarRascunho();
      this.cdr.detectChanges();
      return;
    }

    this.rotinaOrigemNome = '';
    this.rotinaImportada = null;
    this.carregarTreinoPorData();
  }

  carregarTreinoPorData() {
    this.carregandoTreino = true;
    this.mensagemErro = '';

    this.treinoService.obterTreinoPorData(this.dataTreino).subscribe({
      next: (treino: TreinoResponseDto | null) => {
        this.carregandoTreino = false;

        if (treino && treino.exerciciosExecutados?.length > 0) {
          this.treinoIdAtual = treino.id;
          this.treinoConcluido = true;
          this.modoEdicaoTreino = false;
          this.rotinaOrigemNome = '';
          this.duracaoSalvaSegundos = treino.duracaoTotalSegundos ?? null;
          this.descansoSalvoSegundos = treino.tempoDescansoSegundos ?? null;
          this.exerciciosExecutados = treino.exerciciosExecutados.map((ex) => {
            const tipo = this.normalizarTipoExercicio(ex.tipo);
            return {
              exercicio: {
                id: ex.exercicioId,
                nome: ex.nomeExercicio,
                grupoMuscular: ex.grupoMuscular,
                tipo,
                progressaoInversa: Boolean(ex.progressaoInversa),
                midiaUrls: ex.midiaUrls ?? [],
                instrucoes: ex.instrucoes ?? [],
              },
              series: (ex.series ?? []).map((s) => ({
                repeticoes: s.repeticoes,
                peso: s.peso,
                duracaoSegundos: s.duracaoSegundos ?? (tipo === 'Isometria' ? 45 : null),
                nota: s.nota ?? '',
                tipoSerie: (s.tipoSerie ?? 'Trabalho') as TipoSerie,
                rpe: s.rpe ?? null,
                concluida: s.concluida ?? true,
              })),
              duracaoMinutos: ex.duracaoMinutos ?? null,
              distanciaKm: ex.distanciaKm ?? null,
              nivel: ex.nivel ?? null,
            };
          });
        } else {
          this.treinoIdAtual = null;
          this.treinoConcluido = false;
          this.modoEdicaoTreino = false;
          this.exerciciosExecutados = [];
          this.duracaoSalvaSegundos = null;
          this.descansoSalvoSegundos = null;
          this.resetarTemposSessao();
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao buscar treino da data:', err);
        this.carregandoTreino = false;
        this.treinoIdAtual = null;
        this.treinoConcluido = false;
        this.modoEdicaoTreino = false;
        this.mensagemErro = 'Não foi possível verificar o histórico de treino desta data.';
        this.cdr.detectChanges();
      },
    });
  }

  // --- Modo Edição e Exclusão do Treino Completo ---
  iniciarEdicaoTreino() {
    if (!this.treinoIdAtual) return;
    this.backupExerciciosAntesEdicao = this.exerciciosExecutados.map((item) => ({
      exercicio: { ...item.exercicio },
      series: item.series.map((s) => ({ ...s })),
      duracaoMinutos: item.duracaoMinutos ?? null,
      distanciaKm: item.distanciaKm ?? null,
      nivel: item.nivel ?? null,
    }));
    this.modoEdicaoTreino = true;
    this.mensagemSucesso = '';
    this.mensagemErro = '';
    this.carregarUltimasExecucoes(this.treinoIdAtual);
    this.cdr.detectChanges();
  }

  cancelarEdicaoTreino() {
    if (this.backupExerciciosAntesEdicao.length > 0) {
      this.exerciciosExecutados = this.backupExerciciosAntesEdicao;
    }
    this.modoEdicaoTreino = false;
    this.mensagemErro = '';
    this.limparRascunho();
    this.carregarUltimasExecucoes(null);
    this.cdr.detectChanges();
  }

  abrirModalDescartarRascunho() {
    if (this.emModoSomenteLeitura || this.exerciciosExecutados.length === 0) return;
    this.isModalDescartarRascunhoAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalDescartarRascunho() {
    this.isModalDescartarRascunhoAberto = false;
    this.cdr.detectChanges();
  }

  confirmarDescarteRascunho() {
    this.isModalDescartarRascunhoAberto = false;
    this.limparRascunho();
    this.resetarTemposSessao();
    this.exerciciosExecutados = [];
    this.rotinaOrigemNome = '';
    this.rotinaImportada = null;
    this.treinoIdAtual = null;
    this.treinoConcluido = false;
    this.modoEdicaoTreino = false;
    this.exercicioRemovidoUndo = null;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.exibirToastRascunho('Rascunho descartado!');
    this.carregarTreinoPorData();
    this.cdr.detectChanges();
  }

  abrirModalExcluirTreino() {
    if (!this.treinoIdAtual) return;
    this.isModalExcluirTreinoAberto = true;
  }

  fecharModalExcluirTreino() {
    if (this.excluindo) return;
    this.isModalExcluirTreinoAberto = false;
  }

  obterInstrucoesExercicio(exercicio: Exercicio): string[] {
    if (exercicio.instrucoes && exercicio.instrucoes.length > 0) {
      return exercicio.instrucoes;
    }
    const doCatalogo = this.catalogoCompleto.find((c) => c.id === exercicio.id);
    return doCatalogo?.instrucoes ?? [];
  }

  abrirDemoExercicio(exercicio: Exercicio): void {
    this.garantirCatalogoCarregado();
    const doCatalogo = this.catalogoCompleto.find((c) => c.id === exercicio.id);
    this.exercicioDemo = {
      ...exercicio,
      tags: exercicio.tags?.length ? exercicio.tags : doCatalogo?.tags,
      midiaUrls: exercicio.midiaUrls?.length ? exercicio.midiaUrls : doCatalogo?.midiaUrls,
      instrucoes: exercicio.instrucoes?.length ? exercicio.instrucoes : doCatalogo?.instrucoes,
    };
    this.cdr.detectChanges();
  }

  fecharDemoExercicio(): void {
    this.exercicioDemo = null;
    this.cdr.detectChanges();
  }

  abrirActionSheetTreino(): void {
    this.isActionSheetTreinoAberto = true;
    this.cdr.detectChanges();
  }

  fecharActionSheetTreino(): void {
    this.isActionSheetTreinoAberto = false;
    this.cdr.detectChanges();
  }

  aoSelecionarAcaoTreino(acaoId: string): void {
    if (acaoId === 'compartilhar') {
      this.compartilharCardTreino();
    } else if (acaoId === 'excluir') {
      this.abrirModalExcluirTreino();
    }
  }

  confirmarExclusaoTreino() {
    if (!this.treinoIdAtual || this.excluindo) return;

    this.excluindo = true;
    this.mensagemErro = '';

    this.treinoService.deletarTreino(this.treinoIdAtual).subscribe({
      next: () => {
        this.excluindo = false;
        this.isModalExcluirTreinoAberto = false;
        this.treinoIdAtual = null;
        this.treinoConcluido = false;
        this.modoEdicaoTreino = false;
        this.exerciciosExecutados = [];
        this.rotinaOrigemNome = '';
        this.mensagemSucesso = 'Treino excluído com sucesso!';
        this.carregarMetricas();
        this.carregarUltimasExecucoes();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao excluir treino:', err);
        this.excluindo = false;
        this.isModalExcluirTreinoAberto = false;
        this.mensagemErro = 'Não foi possível excluir o treino. Tente novamente.';
        this.cdr.detectChanges();
      },
    });
  }

  // --- Controle de Modais ---
  abrirModalBusca() {
    if (this.emModoSomenteLeitura) return;
    this.garantirCatalogoCarregado();
    this.isModalBuscaAberto = true;
  }

  fecharModalBusca() {
    this.isModalBuscaAberto = false;
  }

  selecionarExercicioDoCatalogo(exercicio: Exercicio) {
    const tipo = this.normalizarTipoExercicio(exercicio.tipo);
    const isCardio = tipo === 'Cardio';
    const isIsometria = tipo === 'Isometria';

    const novoExercicio: ExercicioTreinoUI = isCardio
      ? {
          exercicio: { ...exercicio, tipo },
          series: [],
          duracaoMinutos: 20,
          distanciaKm: null,
          nivel: null,
        }
      : {
          exercicio: { ...exercicio, tipo },
          series: [
            {
              repeticoes: isIsometria ? 0 : 10,
              peso: 0,
              duracaoSegundos: isIsometria ? 45 : null,
              nota: '',
              tipoSerie: 'Trabalho',
              rpe: null,
              concluida: false,
            },
          ],
          duracaoMinutos: null,
          distanciaKm: null,
          nivel: null,
        };

    this.exerciciosExecutados.push(novoExercicio);
    this.salvarRascunho();
    this.fecharModalBusca();

    // Para Musculação, já abre o modal de edição de séries/cargas;
    // para Cardio, os campos ficam editáveis direto no card.
    if (!isCardio) {
      this.abrirModalEdicao(novoExercicio, this.exerciciosExecutados.length - 1);
    }
  }

  abrirModalEdicao(exUI: ExercicioTreinoUI, index: number) {
    if (this.emModoSomenteLeitura || exUI.exercicio.tipo === 'Cardio') return;
    this.exercicioAtualEdicao = exUI;
    this.indexEdicaoAtual = index;
    this.infoHistoricoModalAberta = false;
    const primeiraNaoConcluida = exUI.series.findIndex((s) => !s.concluida);
    this.indexSerieTimerIsometria = primeiraNaoConcluida >= 0 ? primeiraNaoConcluida : 0;
    this.isModalEdicaoAberto = true;

    if (!this.historicoCarregado && !this.carregandoUltimasExecucoes) {
      this.carregarUltimasExecucoes();
    }
  }

  fecharModalEdicao() {
    this.isModalEdicaoAberto = false;
    this.exercicioAtualEdicao = null;
    this.indexEdicaoAtual = -1;
    this.infoHistoricoModalAberta = false;
    this.salvarRascunho();
  }

  // --- Lógica de Edição de Séries (Dentro do Modal) ---
  adicionarSerie() {
    if (!this.exercicioAtualEdicao) return;
    const isIsometria = this.exercicioAtualEdicao.exercicio.tipo === 'Isometria';
    const series = this.exercicioAtualEdicao.series;
    const anterior = series.length > 0 ? series[series.length - 1] : null;

    series.push({
      repeticoes: isIsometria ? 0 : (anterior ? anterior.repeticoes : 10),
      peso: isIsometria ? 0 : (anterior ? anterior.peso : 0),
      duracaoSegundos: isIsometria ? (anterior?.duracaoSegundos ?? 45) : null,
      nota: '',
      tipoSerie: anterior ? anterior.tipoSerie : 'Trabalho',
      rpe: null,
      concluida: false,
    });
    this.salvarRascunho();
  }

  selecionarSerieTimerIsometria(index: number) {
    this.indexSerieTimerIsometria = index;
    this.cdr.detectChanges();
  }

  aoConcluirTimerIsometria(segundos: number) {
    if (!this.exercicioAtualEdicao || this.exercicioAtualEdicao.series.length === 0) return;

    const idx = Math.min(this.indexSerieTimerIsometria, this.exercicioAtualEdicao.series.length - 1);
    const serieAlvo = this.exercicioAtualEdicao.series[idx];
    if (!serieAlvo) return;

    serieAlvo.duracaoSegundos = Math.max(1, segundos);
    serieAlvo.concluida = true;
    this.salvarRascunho();
    this.exibirToastRascunho(`Série ${idx + 1} registrada: ${this.formatarTempoSegundos(segundos)}!`);

    const proxima = this.exercicioAtualEdicao.series.findIndex((s, i) => i > idx && !s.concluida);
    if (proxima >= 0) {
      this.indexSerieTimerIsometria = proxima;
    }

    this.iniciarDescansoRapido();
    this.cdr.detectChanges();
  }

  copiarUltimoTreino() {
    if (this.emModoSomenteLeitura || this.copiandoUltimoTreino) return;

    this.copiandoUltimoTreino = true;
    this.mensagemErro = '';
    this.cdr.detectChanges();

    this.treinoService.obterUltimoTreino().subscribe({
      next: (ultimo) => {
        this.copiandoUltimoTreino = false;
        if (!ultimo || !ultimo.exerciciosExecutados?.length) {
          this.exibirToastRascunho('Nenhum treino anterior encontrado para copiar.');
          this.cdr.detectChanges();
          return;
        }

        this.treinoIdAtual = null;
        this.treinoConcluido = false;
        this.modoEdicaoTreino = false;
        this.rotinaOrigemNome = `Cópia de ${this.formatarDataBr(ultimo.data)}`;
        this.exerciciosExecutados = ultimo.exerciciosExecutados.map((ex) => {
          const tipo = this.normalizarTipoExercicio(ex.tipo);
          return {
            exercicio: {
              id: ex.exercicioId,
              nome: ex.nomeExercicio,
              grupoMuscular: ex.grupoMuscular,
              tipo,
              progressaoInversa: Boolean(ex.progressaoInversa),
            },
            series: (ex.series ?? []).map((s) => ({
              repeticoes: s.repeticoes,
              peso: s.peso,
              duracaoSegundos: s.duracaoSegundos ?? (tipo === 'Isometria' ? 45 : null),
              nota: s.nota ?? '',
              tipoSerie: (s.tipoSerie ?? 'Trabalho') as TipoSerie,
              rpe: null,
              concluida: false,
            })),
            duracaoMinutos: ex.duracaoMinutos ?? null,
            distanciaKm: ex.distanciaKm ?? null,
            nivel: ex.nivel ?? null,
          };
        });

        this.salvarRascunho();
        this.exibirToastRascunho(`Último treino (${this.formatarDataBr(ultimo.data)}) copiado!`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao copiar último treino:', err);
        this.copiandoUltimoTreino = false;
        this.mensagemErro = 'Não foi possível buscar o último treino.';
        this.cdr.detectChanges();
      },
    });
  }

  replicarPrimeiraSerie() {
    if (!this.exercicioAtualEdicao || this.exercicioAtualEdicao.series.length <= 1) return;
    const isIsometria = this.exercicioAtualEdicao.exercicio.tipo === 'Isometria';
    const primeira = this.exercicioAtualEdicao.series[0];

    for (let i = 1; i < this.exercicioAtualEdicao.series.length; i++) {
      const alvo = this.exercicioAtualEdicao.series[i];
      if (isIsometria) {
        alvo.duracaoSegundos = primeira.duracaoSegundos ?? 45;
      } else {
        alvo.peso = primeira.peso;
        alvo.repeticoes = primeira.repeticoes;
      }
      alvo.tipoSerie = primeira.tipoSerie;
    }

    this.salvarRascunho();
    this.exibirToastRascunho(
      isIsometria
        ? `Tempo da S1 (${this.formatarTempoSegundos(primeira.duracaoSegundos)}) replicado!`
        : `S1 (${primeira.peso}kg × ${primeira.repeticoes}) replicada para todas as séries!`
    );
    this.cdr.detectChanges();
  }

  aplicarUltimaCargaNoModal() {
    if (!this.exercicioAtualEdicao) return;
    const ultimo = this.obterUltimaExecucao(this.exercicioAtualEdicao.exercicio.id);
    if (!ultimo || !ultimo.series || ultimo.series.length === 0) return;
    const isIsometria = this.exercicioAtualEdicao.exercicio.tipo === 'Isometria';

    this.exercicioAtualEdicao.series = this.exercicioAtualEdicao.series.map((atual, idx) => {
      const ref = ultimo.series[idx] ?? ultimo.series[ultimo.series.length - 1];
      return {
        ...atual,
        repeticoes: isIsometria ? 0 : ref.repeticoes,
        peso: isIsometria ? 0 : ref.peso,
        duracaoSegundos: isIsometria ? (ref.duracaoSegundos ?? 45) : null,
        tipoSerie: (ref.tipoSerie ?? atual.tipoSerie ?? 'Trabalho') as TipoSerie,
      };
    });

    this.salvarRascunho();
    this.exibirToastRascunho(isIsometria ? 'Últimos tempos aplicados!' : 'Últimas cargas aplicadas!');
    this.cdr.detectChanges();
  }

  alternarSerieConcluida(serie: SerieUI) {
    serie.concluida = !serie.concluida;
    this.salvarRascunho();
    if (serie.concluida) {
      this.iniciarDescansoRapido();
    }
    this.cdr.detectChanges();
  }

  contarSeriesConcluidas(item: ExercicioTreinoUI): number {
    return item.series.filter((s) => s.concluida).length;
  }

  calcularOneRmSerie(serie: SerieUI): number {
    if (serie.tipoSerie === 'Aquecimento') return 0;
    return calcularOneRmEpley(Number(serie.peso) || 0, Number(serie.repeticoes) || 0);
  }

  obterBadgeEvolucao(item: ExercicioTreinoUI): { texto: string; positivo: boolean } | null {
    if (item.exercicio.tipo === 'Cardio' || item.series.length === 0) return null;
    const ultimo = this.ultimasExecucoes[item.exercicio.id];
    if (!ultimo) return null;

    if (item.exercicio.tipo === 'Isometria') {
      if (!ultimo.duracaoSegundosDestaque) return null;
      const tempos = item.series.map((s) => Number(s.duracaoSegundos) || 0).filter((t) => t > 0);
      if (tempos.length === 0) return null;
      const melhorAtual = Math.max(...tempos);
      const diff = melhorAtual - ultimo.duracaoSegundosDestaque;
      if (diff === 0) return null;
      const seta = diff > 0 ? '↑' : '↓';
      const sinal = diff > 0 ? '+' : '';
      return { texto: `${seta} ${sinal}${diff}s`, positivo: diff > 0 };
    }

    if (ultimo.pesoDestaque == null) return null;

    const validas = item.series.filter((s) => s.tipoSerie !== 'Aquecimento');
    const base = validas.length > 0 ? validas : item.series;
    const pesos = base.map((s) => Number(s.peso) || 0);
    const melhorAtual = item.exercicio.progressaoInversa ? Math.min(...pesos) : Math.max(...pesos);
    if (!item.exercicio.progressaoInversa && melhorAtual <= 0) return null;

    const diff = Math.round((melhorAtual - ultimo.pesoDestaque) * 100) / 100;
    if (diff === 0) return null;

    const positivo = item.exercicio.progressaoInversa ? diff < 0 : diff > 0;
    const seta = diff > 0 ? '↑' : '↓';
    const sinal = diff > 0 ? '+' : '';
    return { texto: `${seta} ${sinal}${diff}kg`, positivo };
  }

  fecharModalPrs() {
    this.isModalPrsAberto = false;
    this.cdr.detectChanges();
  }

  async compartilharCardTreino() {
    if (this.compartilhandoCard || this.exerciciosExecutados.length === 0) return;
    this.compartilhandoCard = true;
    this.cdr.detectChanges();

    try {
      let volumeTotalKg = 0;
      let totalSeries = 0;
      let minutosCardio = 0;

      const exerciciosResumo = this.exerciciosExecutados.map((item) => {
        if (item.exercicio.tipo === 'Cardio') {
          minutosCardio += item.duracaoMinutos ?? 0;
          return {
            nome: item.exercicio.nome,
            grupoMuscular: item.exercicio.grupoMuscular,
            tipo: 'Cardio',
            totalSeries: 0,
            melhorCargaKg: 0,
            duracaoMinutos: item.duracaoMinutos,
            distanciaKm: item.distanciaKm,
          };
        }

        const validas = item.series.filter((s) => s.tipoSerie !== 'Aquecimento');
        const base = validas.length > 0 ? validas : item.series;
        totalSeries += base.length;
        volumeTotalKg += base.reduce(
          (acc, s) => acc + (Number(s.peso) || 0) * (Number(s.repeticoes) || 0),
          0,
        );
        const pesos = base.map((s) => Number(s.peso) || 0);
        const melhorCargaKg =
          pesos.length > 0
            ? item.exercicio.progressaoInversa
              ? Math.min(...pesos)
              : Math.max(...pesos)
            : 0;

        return {
          nome: item.exercicio.nome,
          grupoMuscular: item.exercicio.grupoMuscular,
          tipo: 'Musculacao',
          totalSeries: base.length,
          melhorCargaKg,
        };
      });

      const status = await this.shareCardService.compartilharOuBaixar({
        dataIso: this.dataTreino || this.obterDataAtualFormatada(),
        titulo: this.rotinaOrigemNome || this.tituloDataCabecalho,
        exercicios: exerciciosResumo,
        volumeTotalKg,
        totalSeries,
        minutosCardio,
        novosPrs: this.novosPrsCelebracao,
      });

      if (status === 'downloaded') {
        this.exibirToastRascunho('Card do treino baixado em PNG!');
      }
    } finally {
      this.compartilhandoCard = false;
      this.cdr.detectChanges();
    }
  }

  obterSiglaTipoSerie(tipo: TipoSerie | undefined): string {
    switch (tipo) {
      case 'Aquecimento':
        return 'A';
      case 'DropSet':
        return 'D';
      case 'Falha':
        return 'F';
      default:
        return '';
    }
  }

  abrirCalculadoraAnilhas(pesoAtual?: number, indexSerie: number | null = null) {
    this.pesoAlvoCalculadora = pesoAtual && pesoAtual > 0 ? pesoAtual : 60;
    this.indexSerieCalculadora = indexSerie;
    this.isCalculadoraAnilhasAberta = true;
    this.cdr.detectChanges();
  }

  fecharCalculadoraAnilhas() {
    this.isCalculadoraAnilhasAberta = false;
    this.indexSerieCalculadora = null;
    this.cdr.detectChanges();
  }

  aplicarPesoCalculadora(pesoCalculado: number) {
    if (
      this.exercicioAtualEdicao &&
      this.indexSerieCalculadora !== null &&
      this.exercicioAtualEdicao.series[this.indexSerieCalculadora]
    ) {
      this.exercicioAtualEdicao.series[this.indexSerieCalculadora].peso = pesoCalculado;
      this.salvarRascunho();
    }
    this.fecharCalculadoraAnilhas();
  }

  removerSerie(indexSerie: number) {
    if (this.exercicioAtualEdicao) {
      this.exercicioAtualEdicao.series.splice(indexSerie, 1);
      this.salvarRascunho();
    }
  }

  aoIniciarArrasteExercicio(): void {
    this.arrastandoExercicio = true;
    if (isPlatformBrowser(this.platformId)) {
      navigator.vibrate?.(15);
    }
  }

  aoFinalizarArrasteExercicio(): void {
    this.arrastandoExercicio = false;
  }

  reordenarExercicioTreino(event: CdkDragDrop<ExercicioTreinoUI[]>): void {
    this.arrastandoExercicio = false;
    if (this.emModoSomenteLeitura || event.previousIndex === event.currentIndex) return;
    moveItemInArray(this.exerciciosExecutados, event.previousIndex, event.currentIndex);
    this.salvarRascunho();
    this.cdr.detectChanges();
  }

  removerExercicioDoTreino(index: number) {
    if (this.emModoSomenteLeitura) return;
    if (index < 0 || index >= this.exerciciosExecutados.length) return;

    const [removido] = this.exerciciosExecutados.splice(index, 1);
    if (removido) {
      this.exercicioRemovidoUndo = { item: removido, index };
      if (this.undoTimeout) {
        clearTimeout(this.undoTimeout);
      }
      this.undoTimeout = setTimeout(() => {
        this.exercicioRemovidoUndo = null;
        this.cdr.detectChanges();
      }, 5000);
    }

    this.salvarRascunho();
    this.cdr.detectChanges();
  }

  desfazerRemocaoExercicio() {
    if (!this.exercicioRemovidoUndo) return;

    const { item, index } = this.exercicioRemovidoUndo;
    const posicaoSegura = Math.min(index, this.exerciciosExecutados.length);
    this.exerciciosExecutados.splice(posicaoSegura, 0, item);

    if (this.undoTimeout) {
      clearTimeout(this.undoTimeout);
      this.undoTimeout = null;
    }
    this.exercicioRemovidoUndo = null;

    this.salvarRascunho();
    this.cdr.detectChanges();
  }

  // --- Substituição por Exercício Similar (apenas para o treino do dia) ---
  abrirModalSimilares(item: ExercicioTreinoUI, index: number) {
    if (this.emModoSomenteLeitura) return;

    this.indexParaSubstituir = index;
    this.exercicioAlvoSubstituicao = item.exercicio;
    this.exerciciosSimilares = [];
    this.erroSimilares = '';
    this.carregandoSimilares = true;
    this.isModalSimilaresAberto = true;
    this.cdr.detectChanges();

    this.exercicioService.buscarSimilares(item.exercicio.id).subscribe({
      next: (lista) => {
        this.exerciciosSimilares = lista ?? [];
        this.carregandoSimilares = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao buscar exercícios similares:', err);
        this.erroSimilares = 'Não foi possível buscar exercícios similares no momento.';
        this.carregandoSimilares = false;
        this.cdr.detectChanges();
      },
    });
  }

  fecharModalSimilares() {
    this.isModalSimilaresAberto = false;
    this.indexParaSubstituir = -1;
    this.exercicioAlvoSubstituicao = null;
    this.exerciciosSimilares = [];
    this.erroSimilares = '';
    this.carregandoSimilares = false;
    this.cdr.detectChanges();
  }

  substituirExercicioPorSimilar(similar: ExercicioSimilar) {
    if (
      this.indexParaSubstituir < 0 ||
      this.indexParaSubstituir >= this.exerciciosExecutados.length
    ) {
      return;
    }

    const itemAtual = this.exerciciosExecutados[this.indexParaSubstituir];
    const novoTipo = this.normalizarTipoExercicio(similar.tipo);

    itemAtual.exercicio = {
      id: similar.id,
      nome: similar.nome,
      grupoMuscular: similar.grupoMuscular,
      tipo: novoTipo,
      tags: similar.tags ?? [],
    };

    this.salvarRascunho();
    this.fecharModalSimilares();
    this.exibirToastRascunho(`Substituído por ${similar.nome} no treino de hoje!`);
  }

  // --- Salvamento (POST ou PUT) ---
  salvarTreino() {
    if (this.exerciciosExecutados.length === 0 || this.emModoSomenteLeitura || this.salvando)
      return;

    this.salvando = true;
    this.mensagemErro = '';
    this.cdr.detectChanges();

    const duracaoFinalSeg = this.duracaoTotalAtualSegundos;
    const descansoFinalSeg = Math.min(this.tempoDescansoSegundos, duracaoFinalSeg || this.tempoDescansoSegundos);

    const dto: TreinoCreateDto = {
      operationId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      data: new Date(`${this.dataTreino}T12:00:00Z`).toISOString(),
      duracaoTotalSegundos: duracaoFinalSeg > 0 ? duracaoFinalSeg : null,
      tempoDescansoSegundos: descansoFinalSeg > 0 ? descansoFinalSeg : null,
      exerciciosExecutados: this.exerciciosExecutados.map((exUI) => {
        const isCardio = exUI.exercicio.tipo === 'Cardio';
        const isIsometria = exUI.exercicio.tipo === 'Isometria';
        return {
          exercicioId: exUI.exercicio.id,
          series: isCardio
            ? []
            : exUI.series.map((s) => ({
                repeticoes: isIsometria ? 0 : Math.max(1, Number(s.repeticoes) || 1),
                peso: isIsometria ? 0 : Math.max(0, Number(s.peso) || 0),
                duracaoSegundos: isIsometria ? Math.max(1, Number(s.duracaoSegundos) || 30) : null,
                nota: s.nota?.trim() ? s.nota.trim() : null,
                tipoSerie: s.tipoSerie || 'Trabalho',
                rpe: s.rpe != null && s.rpe >= 1 && s.rpe <= 10 ? s.rpe : null,
                concluida: s.concluida ?? true,
              })),
          duracaoMinutos: isCardio ? (exUI.duracaoMinutos ?? null) : null,
          distanciaKm: isCardio ? (exUI.distanciaKm ?? null) : null,
          nivel: isCardio ? (exUI.nivel ?? null) : null,
        };
      }),
    };

    const operacao$ =
      this.modoEdicaoTreino && this.treinoIdAtual
        ? this.treinoService.atualizarTreino(this.treinoIdAtual, dto)
        : this.treinoService.registrarTreino(dto);

    operacao$.subscribe({
      next: (res) => {
        this.salvando = false;
        this.treinoIdAtual = res.treinoId ?? this.treinoIdAtual;
        this.duracaoSalvaSegundos = dto.duracaoTotalSegundos ?? this.duracaoSalvaSegundos;
        this.descansoSalvoSegundos = dto.tempoDescansoSegundos ?? this.descansoSalvoSegundos;
        this.treinoConcluido = true;
        this.modoEdicaoTreino = false;
        this.limparRascunho();
        this.resetarTemposSessao();
        this.mensagemSucesso = res.mensagem || 'Treino salvo com sucesso!';
        if (res.creditosGanhos && res.creditosGanhos.total > 0) {
          const resumoEventos = res.creditosGanhos.eventos
            .map((e) => `+${e.quantidade} · ${e.descricao}`)
            .join(' | ');
          this.exibirToastRascunho(`+${res.creditosGanhos.total} créditos (${resumoEventos})`);
        }
        if (res.novosPrs && res.novosPrs.length > 0) {
          this.novosPrsCelebracao = res.novosPrs;
          this.isModalPrsAberto = true;
        }
        this.carregarMetricas();
        this.carregarGamificacao();
        this.carregarUltimasExecucoes();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao salvar treino:', err);
        this.salvando = false;

        const semConexao =
          (isPlatformBrowser(this.platformId) && !navigator.onLine) || err?.status === 0;

        if (semConexao) {
          this.offlineSyncService.enfileirarTreino(
            dto,
            this.modoEdicaoTreino && this.treinoIdAtual ? this.treinoIdAtual : null,
          );
          this.limparRascunho();
          this.treinoConcluido = true;
          this.modoEdicaoTreino = false;
          this.mensagemSucesso =
            'Sem sinal! Treino salvo na fila offline e será sincronizado automaticamente quando a conexão voltar.';
          this.cdr.detectChanges();
          return;
        }

        this.mensagemErro = 'Erro ao salvar o treino. Tente novamente.';
        this.cdr.detectChanges();
      },
    });
  }
}
