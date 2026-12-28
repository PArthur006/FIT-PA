import {
  Component,
  OnInit,
  OnDestroy,
  Inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
  computed,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
} from 'chart.js';
import { Subscription } from 'rxjs';
import {
  MetricaService,
  MetricasHistoricoResponse,
  ExercicioPraticadoResumo,
  ExercicioProgressaoResponse,
} from '../../services/metrica.service';
import { ThemeService } from '../../services/theme.service';
import { obterDataLocalYMD } from '../../core/date-utils';
import { BodyRecoveryMapComponent } from '../body-recovery-map/body-recovery-map.component';
import { GamificacaoCardComponent } from '../gamificacao-card/gamificacao-card.component';
import { GamificacaoResumo } from '../../services/gamificacao.service';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';
import {
  formatarNumeroPtBr,
  formatarTonagemKg,
  pluralizar,
  PluralizarPipe,
  PtBrNumberPipe,
} from '../../core/format-utils';

export interface CelulaHeatmapAnalytics {
  dataIso: string;
  nivel: 0 | 1 | 2 | 3 | 4;
  futuro: boolean;
  hoje: boolean;
  quantidadeTreinos: number;
  volumeTotalKg: number;
  minutosCardio: number;
}

export interface SemanaHeatmapAnalytics {
  mesLabel: string;
  dias: CelulaHeatmapAnalytics[];
}

const MESES_ABREV_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
] as const;

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler
);

@Component({
  selector: 'app-analytics-treinos',
  standalone: true,
  imports: [CommonModule, FormsModule, BodyRecoveryMapComponent, GamificacaoCardComponent, AppIconComponent, PtBrNumberPipe, PluralizarPipe],
  templateUrl: './analytics-treinos.component.html',
})
export class AnalyticsTreinosComponent implements OnInit, OnDestroy {
  @ViewChild('graficoExercicioCanvas') graficoExercicioCanvas?: ElementRef<HTMLCanvasElement>;

  exerciciosPraticados: ExercicioPraticadoResumo[] = [];
  exercicioSelecionadoId: number | null = null;
  progressao: ExercicioProgressaoResponse | null = null;

  readonly historico = signal<MetricasHistoricoResponse | null>(null);
  readonly gamificacaoResumo = signal<GamificacaoResumo | null>(null);
  readonly carregandoHistorico = signal(false);
  readonly diaHeatmapSelecionadoIso = signal<string | null>(null);
  readonly niveisLegendaHeatmap: readonly (0 | 1 | 2 | 3 | 4)[] = [0, 1, 2, 3, 4];

  // Seletor categorizado de exercícios (Modal Bottom-Sheet)
  isSeletorExercicioAberto = false;
  categoriaSelecionada = 'Todos';
  termoBuscaExercicio = '';

  // Alternância dinâmica do Eixo Y (Musculação: Peso vs Tonagem | Cardio: Distância vs Nível)
  metricaMusculacao: 'peso' | 'tonagem' = 'peso';
  metricaCardio: 'distancia' | 'nivel' = 'distancia';

  carregandoExercicios = false;
  carregandoProgressao = false;
  mostrarAjudaEpley = false;
  erro = '';

  readonly semanasHeatmap = computed<SemanaHeatmapAnalytics[]>(() => {
    const hist = this.historico();
    if (!hist) return [];

    const hojeIso = obterDataLocalYMD();
    const [ano, mes, dia] = hojeIso.split('-').map(Number);
    const hoje = new Date(ano, mes - 1, dia);
    const fimSemana = new Date(hoje);
    fimSemana.setDate(hoje.getDate() + (6 - hoje.getDay()));

    const mapaPorDia = new Map<string, { qtd: number; volume: number; cardio: number }>();
    for (const d of hist.datasTreinadas ?? []) {
      mapaPorDia.set(d.slice(0, 10), { qtd: 1, volume: 0, cardio: 0 });
    }
    for (const t of hist.treinosPorDia ?? []) {
      mapaPorDia.set(t.data.slice(0, 10), {
        qtd: t.quantidadeTreinos,
        volume: t.volumeTotalKg,
        cardio: t.minutosCardio,
      });
    }

    const totalSemanas = 16;
    const inicio = new Date(fimSemana);
    inicio.setDate(fimSemana.getDate() - totalSemanas * 7 + 1);

    const semanas: SemanaHeatmapAnalytics[] = [];
    let ultimoMesExibido = -1;

    for (let w = 0; w < totalSemanas; w++) {
      const dias: CelulaHeatmapAnalytics[] = [];
      let mesColuna = -1;

      for (let d = 0; d < 7; d++) {
        const dt = new Date(inicio);
        dt.setDate(inicio.getDate() + w * 7 + d);
        const iso = obterDataLocalYMD(dt);
        if (d === 0 || dt.getDate() === 1) {
          mesColuna = dt.getMonth();
        }
        const reg = mapaPorDia.get(iso);
        const qtd = reg?.qtd ?? 0;
        const volume = reg?.volume ?? 0;
        const cardio = reg?.cardio ?? 0;

        let nivel: 0 | 1 | 2 | 3 | 4 = 0;
        if (qtd > 0) {
          if (qtd >= 3 || volume >= 12000) nivel = 4;
          else if (qtd === 2 || volume >= 6000) nivel = 3;
          else if (volume >= 2000 || cardio >= 30) nivel = 2;
          else nivel = 1;
        }

        dias.push({
          dataIso: iso,
          nivel,
          futuro: iso > hojeIso,
          hoje: iso === hojeIso,
          quantidadeTreinos: qtd,
          volumeTotalKg: volume,
          minutosCardio: cardio,
        });
      }

      let mesLabel = '';
      if (mesColuna !== ultimoMesExibido) {
        // Evita sobreposição visual se o mês mudar logo na 2ª coluna
        if (w === 1 && semanas[0]?.mesLabel) {
          semanas[0].mesLabel = '';
        }
        mesLabel = MESES_ABREV_PT[mesColuna] ?? '';
        ultimoMesExibido = mesColuna;
      }

      semanas.push({ mesLabel, dias });
    }

    return semanas;
  });

  readonly celulaHeatmapSelecionada = computed<CelulaHeatmapAnalytics | null>(() => {
    const semanas = this.semanasHeatmap();
    if (semanas.length === 0) return null;

    const todas = semanas.flatMap((s) => s.dias);
    const isoSelecionado = this.diaHeatmapSelecionadoIso();
    if (isoSelecionado) {
      const encontrada = todas.find((c) => c.dataIso === isoSelecionado);
      if (encontrada) return encontrada;
    }

    // Por padrão, exibe o último dia treinado; se não houver, exibe hoje
    for (let i = todas.length - 1; i >= 0; i--) {
      if (todas[i].quantidadeTreinos > 0) return todas[i];
    }
    return todas.find((c) => c.hoje) ?? todas[todas.length - 1] ?? null;
  });

  readonly resumoDiaHeatmap = computed<string>(() => {
    const cel = this.celulaHeatmapSelecionada();
    if (!cel) return '';

    const dataBr = this.formatarDataBr(cel.dataIso);
    if (cel.quantidadeTreinos <= 0) {
      return `${dataBr} · Sem treino registrado`;
    }

    const partes = [dataBr, pluralizar(cel.quantidadeTreinos, 'treino', 'treinos')];
    if (cel.volumeTotalKg > 0) {
      partes.push(formatarTonagemKg(cel.volumeTotalKg));
    } else if (cel.minutosCardio > 0) {
      partes.push(`${formatarNumeroPtBr(cel.minutosCardio, 0, 0)} min cardio`);
    }
    return partes.join(' · ');
  });

  private chartExercicio: Chart | null = null;
  private temaSub: Subscription | null = null;
  private isBrowser: boolean;

  constructor(
    private metricaService: MetricaService,
    private themeService: ThemeService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.carregarHistoricoConsistencia();
      this.carregarExerciciosPraticados();
      this.temaSub = this.themeService.temaEfetivo$.subscribe(() => {
        if (this.progressao && this.progressao.pontos.length > 0) {
          this.renderizarGraficoExercicio();
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.temaSub?.unsubscribe();
    this.destruirChartExercicio();
  }

  selecionarDiaHeatmap(celula: CelulaHeatmapAnalytics): void {
    this.diaHeatmapSelecionadoIso.set(celula.dataIso);
  }

  classeNivelHeatmap(nivel: 0 | 1 | 2 | 3 | 4): string {
    switch (nivel) {
      case 1:
        return 'bg-[#DDD6FE] dark:bg-[#3B1D60]';
      case 2:
        return 'bg-[#C4B5FD] dark:bg-[#5B21B6]';
      case 3:
        return 'bg-[#9333EA] dark:bg-[#7E22CE]';
      case 4:
        return 'bg-[#6D28D9] dark:bg-[#A855F7]';
      case 0:
      default:
        return 'bg-[#ECEEF4] dark:bg-[#24242C]';
    }
  }

  classeCelulaHeatmap(celula: CelulaHeatmapAnalytics): string {
    const base = this.classeNivelHeatmap(celula.nivel);
    const futuro = celula.futuro && celula.nivel === 0 ? ' opacity-40' : '';
    const selecionada = this.celulaHeatmapSelecionada()?.dataIso === celula.dataIso;

    if (selecionada) {
      return `${base}${futuro} ring-2 ring-ink-primary dark:ring-white ring-offset-1 ring-offset-surface-card`;
    }
    if (celula.hoje) {
      return `${base}${futuro} ring-1 ring-ink-secondary/75`;
    }
    return `${base}${futuro}`;
  }

  ariaLabelDiaHeatmap(celula: CelulaHeatmapAnalytics): string {
    const dataBr = this.formatarDataBr(celula.dataIso);
    if (celula.quantidadeTreinos <= 0) {
      return `${dataBr}, sem treino registrado`;
    }
    return `${dataBr}, ${pluralizar(celula.quantidadeTreinos, 'treino', 'treinos')}`;
  }

  formatarVolumeResumo(volumeKg: number | null | undefined): string {
    const v = volumeKg ?? 0;
    if (v >= 1000) {
      return `${formatarNumeroPtBr(v / 1000, 1, 1)} t`;
    }
    return formatarTonagemKg(v);
  }

  get isCardioSelecionado(): boolean {
    return this.progressao?.tipo === 'Cardio';
  }

  get isProgressaoInversa(): boolean {
    return Boolean(this.progressao?.progressaoInversa);
  }

  get exercicioSelecionadoResumo(): ExercicioPraticadoResumo | null {
    if (this.exercicioSelecionadoId == null) return null;
    return (
      this.exerciciosPraticados.find((e) => e.exercicioId === this.exercicioSelecionadoId) ?? null
    );
  }

  get categoriasDisponiveis(): { nome: string; quantidade: number }[] {
    const mapa = new Map<string, number>();
    for (const ex of this.exerciciosPraticados) {
      const cat = ex.grupoMuscular?.trim() || (ex.tipo === 'Cardio' ? 'Cardio' : 'Outros');
      mapa.set(cat, (mapa.get(cat) ?? 0) + 1);
    }

    return Array.from(mapa.entries())
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  get gruposExerciciosFiltrados(): { categoria: string; exercicios: ExercicioPraticadoResumo[] }[] {
    const termo = this.termoBuscaExercicio.trim().toLowerCase();
    const filtrados = this.exerciciosPraticados.filter((ex) => {
      const cat = ex.grupoMuscular?.trim() || (ex.tipo === 'Cardio' ? 'Cardio' : 'Outros');
      const bateCategoria =
        this.categoriaSelecionada === 'Todos' || cat === this.categoriaSelecionada;
      const bateBusca =
        !termo ||
        ex.nome.toLowerCase().includes(termo) ||
        cat.toLowerCase().includes(termo);
      return bateCategoria && bateBusca;
    });

    const agrupado = new Map<string, ExercicioPraticadoResumo[]>();
    for (const ex of filtrados) {
      const cat = ex.grupoMuscular?.trim() || (ex.tipo === 'Cardio' ? 'Cardio' : 'Outros');
      const lista = agrupado.get(cat) ?? [];
      lista.push(ex);
      agrupado.set(cat, lista);
    }

    return Array.from(agrupado.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([categoria, exercicios]) => ({
        categoria,
        exercicios: exercicios.sort(
          (a, b) => b.totalSessoes - a.totalSessoes || a.nome.localeCompare(b.nome, 'pt-BR')
        ),
      }));
  }

  get totalExerciciosFiltrados(): number {
    return this.gruposExerciciosFiltrados.reduce((acc, g) => acc + g.exercicios.length, 0);
  }

  abrirSeletorExercicio(): void {
    this.isSeletorExercicioAberto = true;
    this.cdr.detectChanges();
  }

  fecharSeletorExercicio(): void {
    this.isSeletorExercicioAberto = false;
    this.termoBuscaExercicio = '';
    this.cdr.detectChanges();
  }

  selecionarCategoria(categoria: string): void {
    this.categoriaSelecionada = categoria;
    this.cdr.detectChanges();
  }

  selecionarExercicioDoModal(ex: ExercicioPraticadoResumo): void {
    const mudou = this.exercicioSelecionadoId !== ex.exercicioId;
    this.exercicioSelecionadoId = ex.exercicioId;
    this.isSeletorExercicioAberto = false;
    this.termoBuscaExercicio = '';
    this.cdr.detectChanges();
    if (mudou) {
      this.carregarProgressao(ex.exercicioId);
    }
  }

  formatarBadgeMetrica(ex: ExercicioPraticadoResumo): string {
    if (ex.tipo === 'Cardio') {
      if (ex.melhorDistanciaKm != null) return `${formatarNumeroPtBr(ex.melhorDistanciaKm, 0, 2)} km`;
      if (ex.melhorNivel != null) return `Nível ${ex.melhorNivel}`;
      if (ex.melhorDuracaoMinutos != null) return `${ex.melhorDuracaoMinutos} min`;
      return 'Cardio';
    }
    return `${formatarNumeroPtBr(ex.prKg, 0, 2)} kg`;
  }

  selecionarMetricaMusculacao(metrica: 'peso' | 'tonagem'): void {
    if (this.metricaMusculacao === metrica) return;
    this.metricaMusculacao = metrica;
    this.cdr.detectChanges();
    this.renderizarGraficoExercicio();
  }

  selecionarMetricaCardio(metrica: 'distancia' | 'nivel'): void {
    if (this.metricaCardio === metrica) return;
    this.metricaCardio = metrica;
    this.cdr.detectChanges();
    this.renderizarGraficoExercicio();
  }

  formatarDataBr(dataIso: string | null | undefined): string {
    if (!dataIso) return '';
    const partes = dataIso.slice(0, 10).split('-');
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  private formatarDataCurta(dataIso: string): string {
    const partes = dataIso.slice(0, 10).split('-');
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}`;
  }

  carregarHistoricoConsistencia(): void {
    this.carregandoHistorico.set(true);

    this.metricaService.obterHistorico(112).subscribe({
      next: (dados) => {
        this.historico.set(dados);
        this.carregandoHistorico.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar histórico de consistência:', err);
        this.carregandoHistorico.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  carregarExerciciosPraticados(): void {
    this.carregandoExercicios = true;
    this.erro = '';

    this.metricaService.obterExerciciosPraticados().subscribe({
      next: (lista) => {
        this.exerciciosPraticados = lista;
        this.carregandoExercicios = false;

        if (lista.length > 0) {
          this.exercicioSelecionadoId = lista[0].exercicioId;
          this.carregarProgressao(lista[0].exercicioId);
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar exercícios praticados:', err);
        this.erro = 'Não foi possível carregar os dados de progressão.';
        this.carregandoExercicios = false;
        this.cdr.detectChanges();
      },
    });
  }

  carregarProgressao(exercicioId: number): void {
    this.carregandoProgressao = true;
    this.cdr.detectChanges();

    this.metricaService.obterProgressaoExercicio(exercicioId).subscribe({
      next: (dados) => {
        this.progressao = dados;
        if (dados.tipo === 'Cardio') {
          const temDistancia = (dados.pontos ?? []).some((p) => p.distanciaKm != null);
          const temNivel = (dados.pontos ?? []).some((p) => p.nivel != null);
          if (!temDistancia && temNivel) {
            this.metricaCardio = 'nivel';
          } else {
            this.metricaCardio = 'distancia';
          }
        }
        this.carregandoProgressao = false;
        this.cdr.detectChanges();
        this.renderizarGraficoExercicio();
      },
      error: (err) => {
        console.error('Erro ao carregar progressão do exercício:', err);
        this.carregandoProgressao = false;
        this.erro = 'Não foi possível carregar a progressão deste exercício.';
        this.cdr.detectChanges();
      },
    });
  }

  private renderizarGraficoExercicio(): void {
    if (!this.isBrowser) return;
    this.destruirChartExercicio();

    const progressao = this.progressao;
    const pontos = progressao?.pontos ?? [];
    if (!progressao || pontos.length === 0 || !this.graficoExercicioCanvas?.nativeElement) return;

    const canvas = this.graficoExercicioCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = this.themeService.isEscuroAtivo;
    const tooltipBg = isDark ? '#18181d' : '#ffffff';
    const tooltipTitle = isDark ? '#a1a1aa' : '#4a5060';
    const tooltipBody = isDark ? '#f4f4f5' : '#111318';
    const gridX = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#a1a1aa' : '#4a5060';
    const pointBorder = isDark ? '#0e0e11' : '#ffffff';

    const labels = pontos.map((p) => this.formatarDataCurta(p.data));

    if (progressao.tipo === 'Cardio') {
      const usarDistancia = this.metricaCardio === 'distancia';
      const valores = pontos.map((p) =>
        usarDistancia ? (p.distanciaKm ?? 0) : (p.nivel ?? 0)
      );
      const minVal = Math.min(...valores);
      const maxVal = Math.max(...valores);
      const margem = usarDistancia
        ? Math.max(0.5, Number(((maxVal - minVal) * 0.25).toFixed(1)))
        : Math.max(1, Math.round((maxVal - minVal) * 0.25));

      const lineColor = usarDistancia
        ? (isDark ? '#22d3ee' : '#0e7490')
        : (isDark ? '#fb923c' : '#c2410c');
      const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
      gradiente.addColorStop(
        0,
        usarDistancia
          ? (isDark ? 'rgba(34, 211, 238, 0.28)' : 'rgba(14, 116, 144, 0.18)')
          : (isDark ? 'rgba(251, 146, 60, 0.28)' : 'rgba(194, 65, 12, 0.18)')
      );
      gradiente.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

      this.chartExercicio = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: usarDistancia ? 'Distância (km)' : 'Nível / Velocidade',
              data: valores,
              borderColor: lineColor,
              backgroundColor: gradiente,
              borderWidth: 2.5,
              fill: true,
              tension: 0.25,
              pointBackgroundColor: lineColor,
              pointBorderColor: pointBorder,
              pointBorderWidth: 2,
              pointRadius: 5,
              pointHoverRadius: 7,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: tooltipBg,
              titleColor: tooltipTitle,
              bodyColor: tooltipBody,
              borderColor: lineColor,
              borderWidth: 1,
              padding: 10,
              displayColors: false,
              callbacks: {
                title: (items) => {
                  const idx = items[0]?.dataIndex ?? 0;
                  return this.formatarDataBr(pontos[idx]?.data);
                },
                label: (item) => {
                  const p = pontos[item.dataIndex];
                  const linhas: string[] = [];
                  if (p.distanciaKm != null) {
                    linhas.push(`Distância: ${formatarNumeroPtBr(p.distanciaKm, 0, 2)} km`);
                  }
                  if (p.nivel != null) linhas.push(`Nível / Vel: ${p.nivel}`);
                  if (p.duracaoMinutos != null) linhas.push(`Tempo: ${p.duracaoMinutos} min`);
                  return linhas.length > 0 ? linhas : ['Sessão registrada'];
                },
              },
            },
          },
          scales: {
            x: {
              grid: { color: gridX },
              ticks: { color: tickColor, font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
            },
            y: {
              suggestedMin: Math.max(0, minVal - margem),
              suggestedMax: maxVal + margem,
              grid: { color: gridY },
              ticks: {
                color: tickColor,
                font: { size: 11 },
                callback: (v) =>
                  usarDistancia ? `${formatarNumeroPtBr(Number(v), 0, 1)} km` : `Nível ${v}`,
              },
            },
          },
        },
      });
      return;
    }

    const usarTonagem = this.metricaMusculacao === 'tonagem';
    const valores = pontos.map((p) => (usarTonagem ? Math.round(p.tonagemKg) : p.cargaMaximaKg));
    const minVal = Math.min(...valores);
    const maxVal = Math.max(...valores);
    const margem = Math.max(2, Math.round((maxVal - minVal) * 0.25));

    const lineColor = usarTonagem
      ? (isDark ? '#10b981' : '#059669')
      : (isDark ? '#c084fc' : '#6d28d9');
    const pointColor = usarTonagem ? lineColor : (isDark ? '#fb923c' : '#c2410c');

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(
      0,
      usarTonagem
        ? (isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(5, 150, 105, 0.18)')
        : (isDark ? 'rgba(192, 132, 252, 0.28)' : 'rgba(109, 40, 217, 0.18)')
    );
    gradiente.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

    const labelPr = progressao.progressaoInversa ? 'Menor Carga / PR (kg)' : 'Carga Máxima / PR (kg)';

    this.chartExercicio = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: usarTonagem ? 'Tonagem do Exercício (kg)' : labelPr,
            data: valores,
            borderColor: lineColor,
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.25,
            pointBackgroundColor: pointColor,
            pointBorderColor: pointBorder,
            pointBorderWidth: 2,
            pointRadius: 5,
            pointHoverRadius: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: tooltipBg,
            titleColor: tooltipTitle,
            bodyColor: tooltipBody,
            borderColor: lineColor,
            borderWidth: 1,
            padding: 10,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return this.formatarDataBr(pontos[idx]?.data);
              },
              label: (item) => {
                const p = pontos[item.dataIndex];
                const prefixoPr = progressao.progressaoInversa ? 'Menor carga (PR)' : 'PR do dia';
                return [
                  `${prefixoPr}: ${formatarNumeroPtBr(p.cargaMaximaKg, 0, 2)} kg`,
                  `Tonagem: ${formatarTonagemKg(p.tonagemKg)}`,
                  pluralizar(p.totalSeries, 'série', 'séries'),
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { color: gridX },
            ticks: { color: tickColor, font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
          },
          y: {
            suggestedMin: Math.max(0, minVal - margem),
            suggestedMax: maxVal + margem,
            grid: { color: gridY },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              callback: (v) => {
                const n = Number(v);
                if (usarTonagem && maxVal >= 1000) {
                  return `${formatarNumeroPtBr(n / 1000, 1, 1)} t`;
                }
                return `${formatarNumeroPtBr(n, 0, 1)} kg`;
              },
            },
          },
        },
      },
    });
  }

  private destruirChartExercicio(): void {
    if (this.chartExercicio) {
      this.chartExercicio.destroy();
      this.chartExercicio = null;
    }
  }
}
