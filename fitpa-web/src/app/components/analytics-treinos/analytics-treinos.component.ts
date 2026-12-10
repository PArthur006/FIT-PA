import {
  Component,
  OnInit,
  OnDestroy,
  Inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import {
  MetricaService,
  MetricasHistoricoResponse,
  ExercicioPraticadoResumo,
  ExercicioProgressaoResponse,
} from '../../services/metrica.service';

Chart.register(...registerables);

@Component({
  selector: 'app-analytics-treinos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './analytics-treinos.component.html',
})
export class AnalyticsTreinosComponent implements OnInit, OnDestroy {
  @ViewChild('graficoExercicioCanvas') graficoExercicioCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('graficoTonagemCanvas') graficoTonagemCanvas?: ElementRef<HTMLCanvasElement>;

  exerciciosPraticados: ExercicioPraticadoResumo[] = [];
  exercicioSelecionadoId: number | null = null;
  progressao: ExercicioProgressaoResponse | null = null;
  historico: MetricasHistoricoResponse | null = null;

  carregandoExercicios = false;
  carregandoProgressao = false;
  carregandoHistorico = false;
  exportandoTreinos = false;
  exportandoPrs = false;
  erro = '';

  private chartExercicio: Chart | null = null;
  private chartTonagem: Chart | null = null;
  private isBrowser: boolean;

  constructor(
    private metricaService: MetricaService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.carregarExerciciosPraticados();
      this.carregarHistoricoTonagem();
    }
  }

  ngOnDestroy(): void {
    this.destruirChartExercicio();
    this.destruirChartTonagem();
  }

  get diasComTonagem() {
    return (this.historico?.treinosPorDia ?? []).filter((d) => d.volumeTotalKg > 0);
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

  aoTrocarExercicio(): void {
    if (!this.exercicioSelecionadoId) return;
    this.carregarProgressao(Number(this.exercicioSelecionadoId));
  }

  carregarProgressao(exercicioId: number): void {
    this.carregandoProgressao = true;
    this.cdr.detectChanges();

    this.metricaService.obterProgressaoExercicio(exercicioId).subscribe({
      next: (dados) => {
        this.progressao = dados;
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

  carregarHistoricoTonagem(): void {
    this.carregandoHistorico = true;

    this.metricaService.obterHistorico(90).subscribe({
      next: (dados) => {
        this.historico = dados;
        this.carregandoHistorico = false;
        this.cdr.detectChanges();
        this.renderizarGraficoTonagem();
      },
      error: (err) => {
        console.error('Erro ao carregar histórico de tonagem:', err);
        this.carregandoHistorico = false;
        this.cdr.detectChanges();
      },
    });
  }

  exportarTreinosCsv(): void {
    if (!this.isBrowser || this.exportandoTreinos) return;

    this.exportandoTreinos = true;
    this.erro = '';
    this.cdr.detectChanges();

    this.metricaService.exportarTreinosCsv().subscribe({
      next: (blob) => {
        const hoje = new Date().toISOString().slice(0, 10);
        this.metricaService.baixarArquivo(blob, `fitpa-treinos-${hoje}.csv`);
        this.exportandoTreinos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao exportar histórico de treinos:', err);
        this.erro = 'Não foi possível exportar o histórico de treinos.';
        this.exportandoTreinos = false;
        this.cdr.detectChanges();
      },
    });
  }

  exportarPrsCsv(): void {
    if (!this.isBrowser || this.exportandoPrs) return;

    this.exportandoPrs = true;
    this.erro = '';
    this.cdr.detectChanges();

    this.metricaService.exportarPrsCsv().subscribe({
      next: (blob) => {
        const hoje = new Date().toISOString().slice(0, 10);
        this.metricaService.baixarArquivo(blob, `fitpa-prs-progressao-${hoje}.csv`);
        this.exportandoPrs = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao exportar PRs e progressão:', err);
        this.erro = 'Não foi possível exportar o relatório de PRs e progressão.';
        this.exportandoPrs = false;
        this.cdr.detectChanges();
      },
    });
  }

  private renderizarGraficoExercicio(): void {
    if (!this.isBrowser) return;
    this.destruirChartExercicio();

    const pontos = this.progressao?.pontos ?? [];
    if (pontos.length === 0 || !this.graficoExercicioCanvas?.nativeElement) return;

    const canvas = this.graficoExercicioCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const labels = pontos.map((p) => this.formatarDataCurta(p.data));
    const cargas = pontos.map((p) => p.cargaMaximaKg);
    const minCarga = Math.min(...cargas);
    const maxCarga = Math.max(...cargas);
    const margem = Math.max(2, Math.round((maxCarga - minCarga) * 0.25));

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(0, 'rgba(157, 0, 255, 0.35)');
    gradiente.addColorStop(1, 'rgba(157, 0, 255, 0.0)');

    this.chartExercicio = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Carga Máxima / PR (kg)',
            data: cargas,
            borderColor: '#9d00ff',
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            pointBackgroundColor: '#ff6b00',
            pointBorderColor: '#0A0A0A',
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
            backgroundColor: '#141414',
            titleColor: '#9ca3af',
            bodyColor: '#ffffff',
            borderColor: '#9d00ff',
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
                return [
                  `PR do dia: ${p.cargaMaximaKg} kg`,
                  `Tonagem: ${Math.round(p.tonagemKg).toLocaleString('pt-BR')} kg`,
                  `${p.totalSeries} ${p.totalSeries === 1 ? 'série' : 'séries'}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.04)' },
            ticks: { color: '#9ca3af', font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
          },
          y: {
            suggestedMin: Math.max(0, minCarga - margem),
            suggestedMax: maxCarga + margem,
            grid: { color: 'rgba(255, 255, 255, 0.06)' },
            ticks: {
              color: '#9ca3af',
              font: { size: 11 },
              callback: (v) => `${v} kg`,
            },
          },
        },
      },
    });
  }

  private renderizarGraficoTonagem(): void {
    if (!this.isBrowser) return;
    this.destruirChartTonagem();

    const dias = this.diasComTonagem;
    if (dias.length === 0 || !this.graficoTonagemCanvas?.nativeElement) return;

    const canvas = this.graficoTonagemCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const labels = dias.map((d) => this.formatarDataCurta(d.data));
    const volumes = dias.map((d) => Math.round(d.volumeTotalKg));

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(0, 'rgba(0, 230, 118, 0.3)');
    gradiente.addColorStop(1, 'rgba(0, 230, 118, 0.0)');

    this.chartTonagem = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Tonagem Total (kg)',
            data: volumes,
            borderColor: '#00e676',
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#00e676',
            pointBorderColor: '#0A0A0A',
            pointBorderWidth: 2,
            pointRadius: dias.length > 20 ? 3 : 4.5,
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
            backgroundColor: '#141414',
            titleColor: '#9ca3af',
            bodyColor: '#ffffff',
            borderColor: '#00e676',
            borderWidth: 1,
            padding: 10,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return this.formatarDataBr(dias[idx]?.data);
              },
              label: (item) => {
                const d = dias[item.dataIndex];
                return [
                  `Tonagem: ${Math.round(d.volumeTotalKg).toLocaleString('pt-BR')} kg`,
                  `${d.totalSeries} séries no dia`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.04)' },
            ticks: { color: '#9ca3af', font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.06)' },
            ticks: {
              color: '#9ca3af',
              font: { size: 11 },
              callback: (v) => {
                const n = Number(v);
                return n >= 1000 ? `${(n / 1000).toFixed(1)}t` : `${n} kg`;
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

  private destruirChartTonagem(): void {
    if (this.chartTonagem) {
      this.chartTonagem.destroy();
      this.chartTonagem = null;
    }
  }
}
