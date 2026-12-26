import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  Inject,
  Input,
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
import { obterDataLocalYMD } from '../../core/date-utils';
import { formatarNumeroPtBr, PtBrNumberPipe } from '../../core/format-utils';
import { ActionSheetComponent, ActionSheetItem } from '../../components/action-sheet/action-sheet.component';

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
  imports: [CommonModule, FormsModule, MedidasCorporaisComponent, DecimalInputDirective, PtBrNumberPipe, ActionSheetComponent],
  templateUrl: './pesagem.component.html',
})
export class PesagemComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() embedded = false;
  @ViewChild('graficoPesagemCanvas') graficoCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild(MedidasCorporaisComponent) medidasComp?: MedidasCorporaisComponent;

  isSheetPesoAberto = false;
  confirmandoExclusaoPeso = false;
  isActionSheetCorpoAberto = false;
  erroFormularioPeso = '';

  get acoesMenuCorpo(): ActionSheetItem[] {
    return [
      {
        id: 'exportar-csv',
        label: this.exportandoCsv ? 'Exportando CSV...' : 'Exportar Histórico de Pesagem (CSV)',
        icon: 'share',
        disabled: this.exportandoCsv || this.pesagens.length === 0,
      },
    ];
  }

  abaAtiva: 'peso' | 'medidas' = 'peso';
  pesagens: Pesagem[] = [];
  carregandoPesagens = false;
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
    return obterDataLocalYMD();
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

    this.carregandoPesagens = true;
    this.pesagemService.getPesagens().subscribe({
      next: (dados) => {
        this.pesagens = dados;
        this.carregandoPesagens = false;
        this.calcularMetricasResumo();
        this.cdr.detectChanges();
        this.atualizarGrafico();
      },
      error: (err) => {
        console.error('Erro ao buscar pesagens:', err);
        this.carregandoPesagens = false;
        this.cdr.detectChanges();
      },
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
    return obterDataLocalYMD(base);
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
    const tooltipBg = isDark ? '#18181d' : '#ffffff';
    const tooltipTitle = isDark ? '#a1a1aa' : '#4b5563';
    const tooltipBody = isDark ? '#f4f4f5' : '#111827';
    const gridX = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)';
    const gridY = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
    const tickColor = isDark ? '#a1a1aa' : '#4b5563';
    const pointBorder = isDark ? '#0e0e11' : '#ffffff';

    const gradiente = ctx.createLinearGradient(0, 0, 0, 220);
    gradiente.addColorStop(0, isDark ? 'rgba(192, 132, 252, 0.28)' : 'rgba(126, 34, 206, 0.18)');
    gradiente.addColorStop(1, 'rgba(147, 51, 234, 0.0)');

    // Escala temporal linear real: preserva distância proporcional entre datas (ex: 2 dias vs 9 dias)
    const paraDiaMs = (iso: string): number => {
      const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
      return Date.UTC(a, m - 1, d);
    };
    const pontos = dadosPeriodo.map((p) => ({
      x: paraDiaMs(p.data),
      y: Number(p.peso),
    }));

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Peso (kg)',
            data: pontos,
            borderColor: isDark ? '#c084fc' : '#7e22ce',
            backgroundColor: gradiente,
            borderWidth: 2.5,
            fill: true,
            tension: 0.15,
            pointBackgroundColor: isDark ? '#d8b4fe' : '#7e22ce',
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
          mode: 'nearest',
          axis: 'x',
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
            borderColor: isDark ? '#c084fc' : '#7e22ce',
            borderWidth: 1,
            padding: 10,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return datasCompletas[idx] ?? '';
              },
              label: (item) => `${formatarNumeroPtBr(Number(item.parsed.y), 1, 2)} kg`,
            },
          },
        },
        scales: {
          x: {
            type: 'linear',
            grid: {
              color: gridX,
            },
            ticks: {
              color: tickColor,
              font: { size: 11 },
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 6,
              callback: (value) => {
                const dt = new Date(Number(value));
                const dd = String(dt.getUTCDate()).padStart(2, '0');
                const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
                return `${dd}/${mm}`;
              },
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
              callback: (value) => `${formatarNumeroPtBr(Number(value), 1, 1)} kg`,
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

  abrirNovoRegistro(): void {
    if (this.abaAtiva === 'medidas') {
      this.medidasComp?.abrirFormulario();
      return;
    }
    this.pesagemEmEdicao = null;
    this.novoPeso = this.pesoAtual ?? null;
    this.dataSelecionada = this.obterDataAtualFormatada();
    this.erroFormularioPeso = '';
    this.confirmandoExclusaoPeso = false;
    this.isSheetPesoAberto = true;
    this.cdr.detectChanges();
  }

  fecharSheetPeso(): void {
    this.isSheetPesoAberto = false;
    this.confirmandoExclusaoPeso = false;
    this.erroFormularioPeso = '';
    this.pesagemEmEdicao = null;
    this.novoPeso = null;
    this.dataSelecionada = this.obterDataAtualFormatada();
    this.cdr.detectChanges();
  }

  aoSelecionarAcaoMenuCorpo(acaoId: string): void {
    if (acaoId === 'exportar-csv') {
      this.exportarHistoricoPesagem();
    }
  }

  /*
   * Salvamento
   * Valida data, evita duplicidade e decide entre criar ou atualizar.
   */
  salvarPeso(): void {
    this.erroFormularioPeso = '';
    if (!this.novoPeso || !this.dataSelecionada) return;

    const dataJaExiste = this.pesagens.some((p) => {
      const mesmaData = this.extrairDataParaInput(p.data) === this.dataSelecionada;
      const isMesmoRegistro = this.pesagemEmEdicao && this.pesagemEmEdicao.id === p.id;
      return mesmaData && !isMesmoRegistro;
    });

    if (this.dataSelecionada > this.obterDataAtualFormatada()) {
      this.erroFormularioPeso = 'Você não pode registrar um peso para uma data futura.';
      this.cdr.detectChanges();
      return;
    }

    if (dataJaExiste) {
      this.erroFormularioPeso = 'Já existe um registro nesta data. Toque nele no histórico para editar.';
      this.cdr.detectChanges();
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
          this.erroFormularioPeso = 'Erro ao atualizar. Verifique se a data já existe.';
          this.cdr.detectChanges();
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
            return;
          }
          this.erroFormularioPeso = 'Erro ao registrar. Verifique se a data já existe.';
          this.cdr.detectChanges();
        },
      });
    }
  }

  editarPeso(p: Pesagem): void {
    this.pesagemEmEdicao = p;
    this.novoPeso = p.peso;
    this.dataSelecionada = this.extrairDataParaInput(p.data);
    this.erroFormularioPeso = '';
    this.confirmandoExclusaoPeso = false;
    this.isSheetPesoAberto = true;
    this.cdr.detectChanges();
  }

  deletarPeso(id: number | undefined): void {
    if (!id) return;

    this.pesagemService.deletarPesagem(id).subscribe({
      next: () => {
        this.fecharSheetPeso();
        this.carregarPesagens();
      },
      error: (err) => {
        console.error('Erro ao excluir pesagem:', err);
        this.erroFormularioPeso = 'Não foi possível excluir o registro.';
        this.cdr.detectChanges();
      },
    });
  }

  cancelarEdicao(): void {
    this.fecharSheetPeso();
    this.carregarPesagens();
  }
}
