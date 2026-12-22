import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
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
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
} from 'chart.js';
import { Subscription } from 'rxjs';
import { PesagemService } from '../../services/pesagem.service';
import { MetricaService } from '../../services/metrica.service';
import { ThemeService } from '../../services/theme.service';
import { Pesagem } from '../../models/pesagem.model';
import { MedidasCorporaisComponent } from '../../components/medidas-corporais/medidas-corporais.component';
import { DecimalInputDirective } from '../../directives/decimal-input.directive';
import { OfflineSyncService } from '../../services/offline-sync.service';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
);

export type PeriodoPesagem = 'semanal' | 'mensal' | 'trimestral';

@Component({
  selector: 'app-pesagem',
  standalone: true,
  imports: [CommonModule, FormsModule, MedidasCorporaisComponent, DecimalInputDirective],
  templateUrl: './pesagem.component.html',
})
export class PesagemComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('graficoPesagemCanvas') graficoCanvas?: ElementRef<HTMLCanvasElement>;

  abaAtiva: 'peso' | 'medidas' = 'peso';
  pesagens: Pesagem[] = [];
  novoPeso: number | null = null;
  dataSelecionada: string = '';
  dataMaxima: string = '';
  pesagemEmEdicao: Pesagem | null = null;

  // Dashboard Temporal & KPIs
  periodoSelecionado: PeriodoPesagem = 'mensal';
  pesoInicial: number | null = null;
  dataPesoInicial: string = '';
  pesoMedioMensal: number | null = null;
  labelPesoMedio: string = 'Mês atual';
  pesoAtual: number | null = null;
  dataPesoAtual: string = '';
  variacaoTotal: number | null = null;
  temDadosNoPeriodo: boolean = false;
  exportandoCsv: boolean = false;
  erroExportacao: string = '';

  private chart: Chart | null = null;
  private temaSub: Subscription | null = null;
  private viewInicializada: boolean = false;
  private isBrowser: boolean;

  constructor(
    private pesagemService: PesagemService,
    private metricaService: MetricaService,
    private themeService: ThemeService,
    private offlineSyncService: OfflineSyncService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  selecionarAba(aba: 'peso' | 'medidas'): void {
    this.abaAtiva = aba;
    this.cdr.detectChanges();
    if (aba === 'peso') {
      setTimeout(() => this.atualizarGrafico(), 0);
    }
  }

  exportarHistoricoPesagem(): void {
    if (!this.isBrowser || this.exportandoCsv) return;

    this.exportandoCsv = true;
    this.erroExportacao = '';
    this.cdr.detectChanges();

    this.metricaService.exportarPesagemCsv().subscribe({
      next: (blob) => {
        const hoje = this.obterDataAtualFormatada();
        this.metricaService.baixarArquivo(blob, `fitpa-pesagem-${hoje}.csv`);
        this.exportandoCsv = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao exportar histórico de pesagem:', err);
        this.erroExportacao =
          'Não foi possível exportar o histórico de pesagem. Verifique se a API está atualizada.';
        this.exportandoCsv = false;
        this.cdr.detectChanges();
      },
    });
  }

  /*
   * Inicialização
   * Configura as datas da tela e carrega as pesagens apenas no navegador.
   */
  ngOnInit(): void {
    this.dataSelecionada = this.obterDataAtualFormatada();
    this.dataMaxima = this.obterDataAtualFormatada();

    if (this.isBrowser) {
      this.carregarPesagens();
      this.temaSub = this.themeService.temaEfetivo$.subscribe(() => {
        if (this.viewInicializada && this.pesagens.length > 0) {
          this.atualizarGrafico();
        }
      });
    }
  }

  ngAfterViewInit(): void {
    this.viewInicializada = true;
    if (this.isBrowser && this.pesagens.length > 0) {
      this.atualizarGrafico();
    }
  }

  ngOnDestroy(): void {
    this.temaSub?.unsubscribe();
    this.destruirGrafico();
  }

  /*
   * Data atual
   * Retorna a data do dia no formato compatível com input date (YYYY-MM-DD local).
   */
  obterDataAtualFormatada(): string {
    const agora = new Date();
    const offset = agora.getTimezoneOffset();
    const dataLocal = new Date(agora.getTime() - offset * 60 * 1000);
    return dataLocal.toISOString().slice(0, 10);
  }

  private extrairDataParaInput(data: string): string {
    return data.slice(0, 10);
  }

  private formatarDataBr(dataIso: string): string {
    const partes = dataIso.slice(0, 10).split('-');
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  private formatarDataCurta(dataIso: string): string {
    const partes = dataIso.slice(0, 10).split('-');
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}`;
  }

  /*
   * Carregamento
   * Busca as pesagens da API, recalcula KPIs e renderiza o gráfico temporal.
   */
  carregarPesagens(): void {
    if (!this.isBrowser) return;

    this.pesagemService.getPesagens().subscribe({
      next: (dados) => {
        this.pesagens = dados;
        this.calcularMetricasResumo();
        this.cdr.detectChanges();
        this.atualizarGrafico();
      },
      error: (err) => console.error('Erro ao buscar pesagens:', err),
    });
  }

  selecionarPeriodo(periodo: PeriodoPesagem): void {
    if (this.periodoSelecionado === periodo) return;
    this.periodoSelecionado = periodo;
    this.atualizarGrafico();
    this.cdr.detectChanges();
  }

  private calcularMetricasResumo(): void {
    if (this.pesagens.length === 0) {
      this.pesoInicial = null;
      this.dataPesoInicial = '';
      this.pesoMedioMensal = null;
      this.pesoAtual = null;
      this.dataPesoAtual = '';
      this.variacaoTotal = null;
      return;
    }

    // Ordenação cronológica crescente por string ISO YYYY-MM-DD
    const ordenadas = [...this.pesagens].sort((a, b) =>
      this.extrairDataParaInput(a.data).localeCompare(this.extrairDataParaInput(b.data)),
    );

    const maisAntiga = ordenadas[0];
    const maisRecente = ordenadas[ordenadas.length - 1];

    this.pesoInicial = maisAntiga.peso;
    this.dataPesoInicial = this.formatarDataBr(maisAntiga.data);

    this.pesoAtual = maisRecente.peso;
    this.dataPesoAtual = this.formatarDataBr(maisRecente.data);

    this.variacaoTotal = Number((maisRecente.peso - maisAntiga.peso).toFixed(2));

    // Média mensal: tenta mês calendário atual; se vazio, usa últimos 30 dias
    const hojeIso = this.obterDataAtualFormatada();
    const prefixoMesAtual = hojeIso.slice(0, 7); // YYYY-MM

    let registrosMes = ordenadas.filter((p) =>
      this.extrairDataParaInput(p.data).startsWith(prefixoMesAtual),
    );

    if (registrosMes.length > 0) {
      this.labelPesoMedio = 'Mês atual';
    } else {
      const limite30Dias = this.obterDataDeslocadaIso(-30);
      registrosMes = ordenadas.filter((p) => this.extrairDataParaInput(p.data) >= limite30Dias);
      this.labelPesoMedio = 'Últimos 30d';
    }

    if (registrosMes.length > 0) {
      const soma = registrosMes.reduce((acc, p) => acc + Number(p.peso), 0);
      this.pesoMedioMensal = Number((soma / registrosMes.length).toFixed(2));
    } else {
      this.pesoMedioMensal = null;
    }
  }

  private obterDataDeslocadaIso(deltaDias: number): string {
    const base = new Date();
    base.setDate(base.getDate() + deltaDias);
    const offset = base.getTimezoneOffset();
    const local = new Date(base.getTime() - offset * 60 * 1000);
    return local.toISOString().slice(0, 10);
  }

  private obterPesagensDoPeriodo(): Pesagem[] {
    const dias =
      this.periodoSelecionado === 'semanal' ? 7 : this.periodoSelecionado === 'mensal' ? 30 : 90;

    const dataLimiteIso = this.obterDataDeslocadaIso(-(dias - 1));

    return [...this.pesagens]
      .filter((p) => this.extrairDataParaInput(p.data) >= dataLimiteIso)
      .sort((a, b) =>
        this.extrairDataParaInput(a.data).localeCompare(this.extrairDataParaInput(b.data)),
      );
  }

  private atualizarGrafico(): void {
    if (!this.isBrowser || !this.viewInicializada) return;

    const dadosPeriodo = this.obterPesagensDoPeriodo();
    this.temDadosNoPeriodo = dadosPeriodo.length > 0;
    this.cdr.detectChanges();

    this.destruirGrafico();

    if (!this.temDadosNoPeriodo || !this.graficoCanvas?.nativeElement) {
      return;
    }

    const canvas = this.graficoCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const labels = dadosPeriodo.map((p) => this.formatarDataCurta(p.data));
    const valores = dadosPeriodo.map((p) => Number(p.peso));
    const datasCompletas = dadosPeriodo.map((p) => this.formatarDataBr(p.data));

    const minPeso = Math.min(...valores);
    const maxPeso = Math.max(...valores);
    const margem = Math.max(0.5, Number(((maxPeso - minPeso) * 0.25).toFixed(1)));

    const isDark = this.themeService.isEscuroAtivo;
    const tooltipBg = isDark ? '#141414' : '#ffffff';
    const tooltipTitle = isDark ? '#9ca3af' : '#64748b';
    const tooltipBody = isDark ? '#ffffff' : '#0f172a';
    const gridX = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#9ca3af' : '#475569';
    const pointBorder = isDark ? '#0A0A0A' : '#ffffff';

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(0, isDark ? 'rgba(157, 0, 255, 0.35)' : 'rgba(157, 0, 255, 0.22)');
    gradiente.addColorStop(1, 'rgba(157, 0, 255, 0.0)');

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Peso (kg)',
            data: valores,
            borderColor: '#9d00ff',
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointBackgroundColor: isDark ? '#c084fc' : '#9d00ff',
            pointBorderColor: pointBorder,
            pointBorderWidth: 2,
            pointRadius: dadosPeriodo.length > 20 ? 3 : 5,
            pointHoverRadius: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: tooltipBg,
            titleColor: tooltipTitle,
            bodyColor: tooltipBody,
            borderColor: '#9d00ff',
            borderWidth: 1,
            padding: 10,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return datasCompletas[idx] ?? '';
              },
              label: (item) => `${Number(item.parsed.y).toFixed(2)} kg`,
            },
          },
        },
        scales: {
          x: {
            grid: {
              color: gridX,
            },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 7,
            },
          },
          y: {
            suggestedMin: Number((minPeso - margem).toFixed(1)),
            suggestedMax: Number((maxPeso + margem).toFixed(1)),
            grid: {
              color: gridY,
            },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              callback: (value) => `${value} kg`,
            },
          },
        },
      },
    });
  }

  private destruirGrafico(): void {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  }

  /*
   * Salvamento
   * Valida data, evita duplicidade e decide entre criar ou atualizar.
   */
  salvarPeso(): void {
    if (!this.novoPeso || !this.dataSelecionada) return;

    const dataJaExiste = this.pesagens.some((p) => {
      const mesmaData = this.extrairDataParaInput(p.data) === this.dataSelecionada;
      const isMesmoRegistro = this.pesagemEmEdicao && this.pesagemEmEdicao.id === p.id;
      return mesmaData && !isMesmoRegistro;
    });

    if (this.dataSelecionada > this.obterDataAtualFormatada()) {
      alert('Você não pode registrar um peso para uma data futura.');
      return;
    }

    if (dataJaExiste) {
      alert('Você já registrou um peso para este dia. Edite o registro existente na lista abaixo.');
      return;
    }

    if (this.pesagemEmEdicao && this.pesagemEmEdicao.id) {
      const pesagemAtualizada: Pesagem = {
        id: this.pesagemEmEdicao.id,
        data: this.dataSelecionada,
        peso: this.novoPeso,
      };

      this.pesagemService.atualizarPesagem(pesagemAtualizada.id!, pesagemAtualizada).subscribe({
        next: () => this.cancelarEdicao(),
        error: (err) => {
          console.error('Erro ao atualizar pesagem:', err);
          alert('Erro ao atualizar. Verifique se a data já existe.');
        },
      });
    } else {
      const novaPesagem: Pesagem = {
        operationId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        data: this.dataSelecionada,
        peso: this.novoPeso,
      };

      this.pesagemService.registrarPesagem(novaPesagem).subscribe({
        next: () => this.cancelarEdicao(),
        error: (err) => {
          console.error('Erro ao registrar pesagem:', err);
          if (err?.status === 0 || (this.isBrowser && !navigator.onLine)) {
            this.offlineSyncService.enfileirarPesagem(novaPesagem.data, novaPesagem.peso);
            this.cancelarEdicao();
            alert(
              'Sem conexão. A pesagem foi salva na fila offline e será sincronizada automaticamente.',
            );
            return;
          }
          alert('Erro ao registrar. Verifique se a data já existe.');
        },
      });
    }
  }

  editarPeso(p: Pesagem): void {
    this.pesagemEmEdicao = p;
    this.novoPeso = p.peso;
    this.dataSelecionada = this.extrairDataParaInput(p.data);
    this.cdr.detectChanges();
  }

  deletarPeso(id: number | undefined): void {
    if (!id) return;

    if (confirm('Tem certeza que deseja excluir este registro?')) {
      this.pesagemService.deletarPesagem(id).subscribe({
        next: () => {
          if (this.pesagemEmEdicao?.id === id) this.cancelarEdicao();
          this.carregarPesagens();
        },
        error: (err) => console.error('Erro ao excluir pesagem:', err),
      });
    }
  }

  cancelarEdicao(): void {
    this.pesagemEmEdicao = null;
    this.novoPeso = null;
    this.dataSelecionada = this.obterDataAtualFormatada();
    this.cdr.detectChanges();
    this.carregarPesagens();
  }
}
