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
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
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
  VolumeGrupoMuscularDto,
} from '../../services/metrica.service';
import { ThemeService } from '../../services/theme.service';
import { obterDataLocalYMD } from '../../core/date-utils';
import { BodyRecoveryMapComponent } from '../body-recovery-map/body-recovery-map.component';
import {
  formatarNumeroPtBr,
  formatarTonagemKg,
  pluralizar,
  PluralizarPipe,
  PtBrNumberPipe,
} from '../../core/format-utils';
import { Plugin } from 'chart.js';

interface CelulaHeatmapAnalytics {
  dataIso: string;
  nivel: 0 | 1 | 2 | 3 | 4;
  futuro: boolean;
}

interface SemanaHeatmapAnalytics {
  dias: CelulaHeatmapAnalytics[];
}

const faixaIdealVolumePlugin: Plugin<'bar'> = {
  id: 'faixaIdealVolume',
  afterDatasetsDraw(chart) {
    const yScale = chart.scales['y'];
    const area = chart.chartArea;
    if (!yScale || !area) return;

    const ctx = chart.ctx;
    const drawLine = (val: number, color: string, label: string) => {
      const y = yScale.getPixelForValue(val);
      if (y < area.top || y > area.bottom) return;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.moveTo(area.left, y);
      ctx.lineTo(area.right, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '600 10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(label, area.right - 4, y - 4);
      ctx.restore();
    };

    drawLine(10, 'rgba(16, 185, 129, 0.65)', '10 séries');
    drawLine(20, 'rgba(192, 132, 252, 0.75)', '20 séries');
  },
};

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler
);

@Component({
  selector: 'app-analytics-treinos',
  standalone: true,
  imports: [CommonModule, FormsModule, BodyRecoveryMapComponent, PtBrNumberPipe, PluralizarPipe],
  templateUrl: './analytics-treinos.component.html',
})
export class AnalyticsTreinosComponent implements OnInit, OnDestroy {
  @ViewChild('graficoExercicioCanvas') graficoExercicioCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('graficoTonagemCanvas') graficoTonagemCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('graficoVolumeSemanalCanvas') graficoVolumeSemanalCanvas?: ElementRef<HTMLCanvasElement>;

  exerciciosPraticados: ExercicioPraticadoResumo[] = [];
  exercicioSelecionadoId: number | null = null;
  progressao: ExercicioProgressaoResponse | null = null;
  historico: MetricasHistoricoResponse | null = null;
  volumeSemanal: VolumeGrupoMuscularDto[] = [];

  // Seletor categorizado de exercícios (Modal Bottom-Sheet)
  isSeletorExercicioAberto = false;
  categoriaSelecionada = 'Todos';
  termoBuscaExercicio = '';

  // Alternância dinâmica do Eixo Y (Musculação: Peso vs Tonagem | Cardio: Distância vs Nível)
  metricaMusculacao: 'peso' | 'tonagem' = 'peso';
  metricaCardio: 'distancia' | 'nivel' = 'distancia';

  carregandoExercicios = false;
  carregandoProgressao = false;
  carregandoHistorico = false;
  carregandoVolumeSemanal = false;
  exportandoTreinos = false;
  exportandoPrs = false;
  mostrarAjudaEpley = false;
  erro = '';

  get semanasHeatmap(): SemanaHeatmapAnalytics[] {
    if (!this.historico) return [];
    const hojeIso = obterDataLocalYMD();
    const [ano, mes, dia] = hojeIso.split('-').map(Number);
    const hoje = new Date(ano, mes - 1, dia);
    const fimSemana = new Date(hoje);
    fimSemana.setDate(hoje.getDate() + (6 - hoje.getDay()));

    const mapaPorDia = new Map<string, { qtd: number; volume: number; cardio: number }>();
    for (const d of this.historico.datasTreinadas ?? []) {
      mapaPorDia.set(d.slice(0, 10), { qtd: 1, volume: 0, cardio: 0 });
    }
    for (const t of this.historico.treinosPorDia ?? []) {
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
    for (let w = 0; w < totalSemanas; w++) {
      const dias: CelulaHeatmapAnalytics[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(inicio);
        dt.setDate(inicio.getDate() + w * 7 + d);
        const iso = obterDataLocalYMD(dt);
        const reg = mapaPorDia.get(iso);
        let nivel: 0 | 1 | 2 | 3 | 4 = 0;
        if (reg && reg.qtd > 0) {
          if (reg.qtd >= 3 || reg.volume >= 12000) nivel = 4;
          else if (reg.qtd === 2 || reg.volume >= 6000) nivel = 3;
          else if (reg.volume >= 2000 || reg.cardio >= 30) nivel = 2;
          else nivel = 1;
        }
        dias.push({ dataIso: iso, nivel, futuro: iso > hojeIso });
      }
      semanas.push({ dias });
    }
    return semanas;
  }

  classeCelulaHeatmap(celula: CelulaHeatmapAnalytics): string {
    if (celula.nivel === 0) {
      return celula.futuro
        ? 'bg-surface-elevated/40 border-line-subtle/50'
        : 'bg-surface-elevated border-line-subtle';
    }
    if (celula.nivel === 1) return 'bg-accent-purple/30 border-accent-purple/40';
    if (celula.nivel === 2) return 'bg-accent-purple/55 border-accent-purple/65';
    if (celula.nivel === 3) return 'bg-accent-purple/80 border-accent-purple';
    return 'bg-accent-purple-solid border-accent-purple-soft';
  }

  formatarVolumeResumo(volumeKg: number | null | undefined): string {
    const v = volumeKg ?? 0;
    if (v >= 1000) {
      return `${formatarNumeroPtBr(v / 1000, 1, 1)} t`;
    }
    return formatarTonagemKg(v);
  }

  private chartExercicio: Chart | null = null;
  private chartTonagem: Chart | null = null;
  private chartVolumeSemanal: Chart | null = null;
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
      this.carregarExerciciosPraticados();
      this.carregarHistoricoTonagem();
      this.carregarVolumeSemanal();
      this.temaSub = this.themeService.temaEfetivo$.subscribe(() => {
        if (this.progressao && this.progressao.pontos.length > 0) {
          this.renderizarGraficoExercicio();
        }
        if (this.diasComTonagem.length > 0) {
          this.renderizarGraficoTonagem();
        }
        if (this.volumeSemanal.length > 0) {
          this.renderizarGraficoVolumeSemanal();
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.temaSub?.unsubscribe();
    this.destruirChartExercicio();
    this.destruirChartTonagem();
    this.destruirChartVolumeSemanal();
  }

  get diasComTonagem() {
    return (this.historico?.treinosPorDia ?? []).filter((d) => d.volumeTotalKg > 0);
  }

  get isCardioSelecionado(): boolean {
    return this.progressao?.tipo === 'Cardio';
  }

  get isProgressaoInversa(): boolean {
    return Boolean(this.progressao?.progressaoInversa);
  }

  get temDadosDistanciaCardio(): boolean {
    return (this.progressao?.pontos ?? []).some((p) => p.distanciaKm != null);
  }

  get temDadosNivelCardio(): boolean {
    return (this.progressao?.pontos ?? []).some((p) => p.nivel != null);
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
      if (ex.melhorDistanciaKm != null) return `${ex.melhorDistanciaKm} km`;
      if (ex.melhorNivel != null) return `Nível ${ex.melhorNivel}`;
      if (ex.melhorDuracaoMinutos != null) return `${ex.melhorDuracaoMinutos} min`;
      return 'Cardio';
    }
    return `${ex.prKg} kg`;
  }

  formatarResumoOpcaoSelect(ex: ExercicioPraticadoResumo): string {
    if (ex.tipo === 'Cardio') {
      if (ex.melhorDistanciaKm != null) return `${ex.nome} (Cardio) — Melhor: ${ex.melhorDistanciaKm} km`;
      if (ex.melhorNivel != null) return `${ex.nome} (Cardio) — Melhor: Nível ${ex.melhorNivel}`;
      if (ex.melhorDuracaoMinutos != null) return `${ex.nome} (Cardio) — Melhor: ${ex.melhorDuracaoMinutos} min`;
      return `${ex.nome} (Cardio)`;
    }

    if (ex.progressaoInversa) {
      return `${ex.nome} (${ex.grupoMuscular}) — PR: ${ex.prKg} kg (Menor carga)`;
    }

    return `${ex.nome} (${ex.grupoMuscular}) — PR: ${ex.prKg} kg`;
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

  carregarVolumeSemanal(): void {
    this.carregandoVolumeSemanal = true;
    this.metricaService.obterVolumeSemanal(7).subscribe({
      next: (lista) => {
        this.volumeSemanal = lista;
        this.carregandoVolumeSemanal = false;
        this.cdr.detectChanges();
        this.renderizarGraficoVolumeSemanal();
      },
      error: (err) => {
        console.error('Erro ao carregar volume semanal:', err);
        this.carregandoVolumeSemanal = false;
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
        const hoje = obterDataLocalYMD();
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
        const hoje = obterDataLocalYMD();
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

    const progressao = this.progressao;
    const pontos = progressao?.pontos ?? [];
    if (!progressao || pontos.length === 0 || !this.graficoExercicioCanvas?.nativeElement) return;

    const canvas = this.graficoExercicioCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = this.themeService.isEscuroAtivo;
    const tooltipBg = isDark ? '#141414' : '#ffffff';
    const tooltipTitle = isDark ? '#9ca3af' : '#64748b';
    const tooltipBody = isDark ? '#ffffff' : '#0f172a';
    const gridX = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#9ca3af' : '#475569';
    const pointBorder = isDark ? '#0A0A0A' : '#ffffff';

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

      const lineColor = usarDistancia ? '#06b6d4' : '#ff6b00';
      const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
      gradiente.addColorStop(
        0,
        usarDistancia
          ? (isDark ? 'rgba(6, 182, 212, 0.35)' : 'rgba(6, 182, 212, 0.22)')
          : (isDark ? 'rgba(255, 107, 0, 0.35)' : 'rgba(255, 107, 0, 0.22)')
      );
      gradiente.addColorStop(1, 'rgba(6, 182, 212, 0.0)');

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
              tension: 0.3,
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
                  if (p.distanciaKm != null) linhas.push(`Distância: ${p.distanciaKm} km`);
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
                callback: (v) => (usarDistancia ? `${v} km` : `Nível ${v}`),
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

    const lineColor = usarTonagem ? (isDark ? '#00e676' : '#059669') : '#9d00ff';
    const pointColor = usarTonagem ? lineColor : '#ff6b00';

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(
      0,
      usarTonagem
        ? (isDark ? 'rgba(0, 230, 118, 0.32)' : 'rgba(5, 150, 105, 0.22)')
        : (isDark ? 'rgba(157, 0, 255, 0.35)' : 'rgba(157, 0, 255, 0.22)')
    );
    gradiente.addColorStop(1, usarTonagem ? 'rgba(0, 230, 118, 0.0)' : 'rgba(157, 0, 255, 0.0)');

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
            tension: 0.3,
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
    const maxVolume = Math.max(...volumes, 0);
    const usarToneladas = maxVolume >= 1000;

    const isDark = this.themeService.isEscuroAtivo;
    const tooltipBg = isDark ? '#18181d' : '#ffffff';
    const tooltipTitle = isDark ? '#a1a1aa' : '#4b5563';
    const tooltipBody = isDark ? '#f4f4f5' : '#111827';
    const gridX = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#a1a1aa' : '#4b5563';
    const pointBorder = isDark ? '#0e0e11' : '#ffffff';
    const greenStroke = isDark ? '#00e676' : '#059669';

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(0, isDark ? 'rgba(0, 230, 118, 0.25)' : 'rgba(5, 150, 105, 0.18)');
    gradiente.addColorStop(1, 'rgba(0, 230, 118, 0.0)');

    this.chartTonagem = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Tonagem Total (kg)',
            data: volumes,
            borderColor: greenStroke,
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.15,
            pointBackgroundColor: greenStroke,
            pointBorderColor: pointBorder,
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
            backgroundColor: tooltipBg,
            titleColor: tooltipTitle,
            bodyColor: tooltipBody,
            borderColor: greenStroke,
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
                  `Tonagem: ${formatarTonagemKg(d.volumeTotalKg)}`,
                  `${pluralizar(d.totalSeries, 'série', 'séries')} no dia`,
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
            beginAtZero: true,
            grid: { color: gridY },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              callback: (v) => {
                const n = Number(v);
                return usarToneladas
                  ? `${formatarNumeroPtBr(n / 1000, 1, 1)} t`
                  : `${formatarNumeroPtBr(n, 0, 0)} kg`;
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

  private renderizarGraficoVolumeSemanal(): void {
    if (!this.isBrowser) return;
    this.destruirChartVolumeSemanal();

    if (this.volumeSemanal.length === 0 || !this.graficoVolumeSemanalCanvas?.nativeElement) return;

    const canvas = this.graficoVolumeSemanalCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = this.themeService.isEscuroAtivo;
    const tooltipBg = isDark ? '#18181d' : '#ffffff';
    const tooltipTitle = isDark ? '#a1a1aa' : '#4b5563';
    const tooltipBody = isDark ? '#f4f4f5' : '#111827';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#a1a1aa' : '#4b5563';

    const labels = this.volumeSemanal.map((v) => v.grupoMuscular);
    const series = this.volumeSemanal.map((v) => v.seriesValidas);
    const cores = this.volumeSemanal.map((v) => {
      if (v.status === 'Ideal') return isDark ? '#00e676' : '#059669';
      if (v.status === 'Alto') return isDark ? '#c084fc' : '#7e22ce';
      return '#f59e0b';
    });

    this.chartVolumeSemanal = new Chart(ctx, {
      type: 'bar',
      plugins: [faixaIdealVolumePlugin],
      data: {
        labels,
        datasets: [
          {
            label: 'Séries válidas (7d)',
            data: series,
            backgroundColor: cores,
            borderRadius: 8,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: tooltipBg,
            titleColor: tooltipTitle,
            bodyColor: tooltipBody,
            borderColor: '#9d00ff',
            borderWidth: 1,
            padding: 10,
            displayColors: false,
            callbacks: {
              label: (item) => {
                const v = this.volumeSemanal[item.dataIndex];
                return [
                  `${v.seriesValidas} séries válidas (Faixa: ${v.metaMinimaSeries}–${v.metaMaximaSeries})`,
                  `Status: ${v.status}`,
                  `Volume: ${Math.round(v.volumeTotalKg).toLocaleString('pt-BR')} kg`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            suggestedMax: 22,
            grid: { color: gridY },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              stepSize: 5,
            },
          },
        },
      },
    });
  }

  private destruirChartTonagem(): void {
    if (this.chartTonagem) {
      this.chartTonagem.destroy();
      this.chartTonagem = null;
    }
  }

  private destruirChartVolumeSemanal(): void {
    if (this.chartVolumeSemanal) {
      this.chartVolumeSemanal.destroy();
      this.chartVolumeSemanal = null;
    }
  }
}
