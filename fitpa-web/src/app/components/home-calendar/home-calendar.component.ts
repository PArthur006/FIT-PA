import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MetricasHistoricoResponse } from '../../services/metrica.service';
import { GamificacaoResumo } from '../../services/gamificacao.service';
import { obterDataLocalYMD } from '../../core/date-utils';
import { formatarFaltamSemanas } from '../../core/format-utils';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';

export interface CelulaCalendario {
  dataIso: string; // YYYY-MM-DD (ISO puro, sem fuso)
  diaMes: number;
  diaSemanaAbrev: string; // DOM..SÁB
  treinado: boolean;
  futuro: boolean;
  hoje: boolean;
  mesAtual: boolean;
}

@Component({
  selector: 'app-home-calendar',
  standalone: true,
  imports: [CommonModule, AppIconComponent],
  templateUrl: './home-calendar.component.html',
})
export class HomeCalendarComponent implements OnInit, OnChanges {
  @Input() metricas: MetricasHistoricoResponse | null = null;
  @Input() gamificacao: GamificacaoResumo | null = null;
  @Input() carregando = false;
  @Input() dataSelecionada = '';

  @Output() dataSelecionadaChange = new EventEmitter<string>();
  @Output() abrirGamificacao = new EventEmitter<void>();

  expandido = false;
  semanasRestantes = 0;
  hojeIso = '';

  mesExibidoAno = new Date().getFullYear();
  mesExibidoIndice = new Date().getMonth(); // 0..11

  semanaAtual: CelulaCalendario[] = [];
  diasMes: (CelulaCalendario | null)[] = [];

  readonly diasSemanaAbrev = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
  readonly diasSemanaCurtos = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  private readonly mesesNomes = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];

  private datasTreinadasSet = new Set<string>();

  get textoSemanasRestantes(): string {
    return formatarFaltamSemanas(this.semanasRestantes);
  }

  get tituloMesExibido(): string {
    return `${this.mesesNomes[this.mesExibidoIndice]} ${this.mesExibidoAno}`;
  }

  get isHojeSelecionado(): boolean {
    return !this.dataSelecionada || this.dataSelecionada === this.hojeIso;
  }

  get percentualMetaSemanal(): number {
    if (!this.metricas) return 0;
    const feitos = this.metricas.treinosSemanaCalendario ?? this.metricas.treinosNaSemana ?? 0;
    const meta = this.metricas.metaSemanalTreinos || 4;
    return Math.min(100, Math.round((feitos / meta) * 100));
  }

  ngOnInit(): void {
    this.hojeIso = obterDataLocalYMD();
    this.semanasRestantes = this.calcularSemanasRestantes();
    this.sincronizarMesComDataSelecionada();
    this.construirCalendarios();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dataSelecionada'] && this.dataSelecionada) {
      this.sincronizarMesComDataSelecionada();
    }
    if (changes['metricas'] || changes['dataSelecionada']) {
      this.hojeIso = obterDataLocalYMD();
      this.semanasRestantes = this.calcularSemanasRestantes();
      this.construirCalendarios();
    }
  }

  alternarExpansao(): void {
    this.expandido = !this.expandido;
    if (this.expandido) {
      this.sincronizarMesComDataSelecionada();
      this.construirGradeMensal();
    }
  }

  navegarMes(delta: -1 | 1): void {
    const data = new Date(this.mesExibidoAno, this.mesExibidoIndice + delta, 1);
    this.mesExibidoAno = data.getFullYear();
    this.mesExibidoIndice = data.getMonth();
    this.construirGradeMensal();
  }

  selecionarDia(celula: CelulaCalendario): void {
    this.dataSelecionada = celula.dataIso;
    this.dataSelecionadaChange.emit(celula.dataIso);
  }

  voltarParaHoje(): void {
    const hoje = obterDataLocalYMD();
    this.dataSelecionada = hoje;
    this.sincronizarMesComDataSelecionada();
    this.construirGradeMensal();
    this.dataSelecionadaChange.emit(hoje);
  }

  obterClasseBotaoSemana(celula: CelulaCalendario): string {
    const selecionado = this.dataSelecionada === celula.dataIso;
    const baseRing = selecionado
      ? ' ring-2 ring-ink-primary ring-offset-2 ring-offset-surface-card'
      : celula.hoje
        ? ' ring-1 ring-accent-purple/70'
        : '';

    if (celula.treinado) {
      return `bg-accent-purple-solid border-accent-purple-solid text-white${baseRing}`;
    }

    if (celula.futuro) {
      return `bg-surface-elevated/60 border-line-subtle text-ink-secondary/60${baseRing}`;
    }

    return `bg-surface-elevated border-line-subtle text-ink-primary${baseRing}`;
  }

  obterClasseDiaMes(celula: CelulaCalendario): string {
    const selecionado = this.dataSelecionada === celula.dataIso;
    const ring = selecionado
      ? ' ring-2 ring-ink-primary ring-offset-1 ring-offset-surface-card font-extrabold'
      : celula.hoje
        ? ' ring-1 ring-accent-purple font-bold'
        : '';

    if (celula.treinado) {
      return `bg-accent-purple-solid text-white${ring}`;
    }

    if (celula.futuro) {
      return `text-ink-secondary/50${ring}`;
    }

    return `text-ink-primary bg-surface-elevated/70${ring}`;
  }

  private sincronizarMesComDataSelecionada(): void {
    const ref = this.dataSelecionada || this.hojeIso || obterDataLocalYMD();
    const partes = ref.split('-').map(Number);
    if (partes.length === 3 && !Number.isNaN(partes[0]) && !Number.isNaN(partes[1])) {
      this.mesExibidoAno = partes[0];
      this.mesExibidoIndice = partes[1] - 1;
    }
  }

  private construirCalendarios(): void {
    this.datasTreinadasSet = new Set<string>();
    for (const d of this.metricas?.datasTreinadas ?? []) {
      this.datasTreinadasSet.add(d.slice(0, 10));
    }
    for (const t of this.metricas?.treinosPorDia ?? []) {
      if (t.quantidadeTreinos > 0) {
        this.datasTreinadasSet.add(t.data.slice(0, 10));
      }
    }

    this.construirSemanaAtual();
    this.construirGradeMensal();
  }

  get sequenciaSemanasExibida(): number {
    return this.gamificacao?.sequenciaSemanasAtual ?? this.metricas?.semanasConsecutivasMeta ?? 0;
  }

  get protetoresAtuais(): number {
    return this.gamificacao?.protetoresSequencia ?? 0;
  }

  get maxProtetores(): number {
    return this.gamificacao?.maxProtetores ?? 2;
  }

  private construirSemanaAtual(): void {
    const [ano, mes, dia] = this.hojeIso.split('-').map(Number);
    const hojeLocal = new Date(ano, mes - 1, dia);
    // Semana ISO 8601: Segunda (0) a Domingo (6)
    const deslocamentoSegunda = (hojeLocal.getDay() + 6) % 7;
    const segunda = new Date(hojeLocal);
    segunda.setDate(hojeLocal.getDate() - deslocamentoSegunda);

    const lista: CelulaCalendario[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(segunda);
      d.setDate(segunda.getDate() + i);
      const iso = obterDataLocalYMD(d);
      lista.push({
        dataIso: iso,
        diaMes: d.getDate(),
        diaSemanaAbrev: this.diasSemanaAbrev[i],
        treinado: this.datasTreinadasSet.has(iso),
        futuro: iso > this.hojeIso,
        hoje: iso === this.hojeIso,
        mesAtual: true,
      });
    }
    this.semanaAtual = lista;
  }

  private construirGradeMensal(): void {
    const primeiroDia = new Date(this.mesExibidoAno, this.mesExibidoIndice, 1);
    const totalDiasMes = new Date(this.mesExibidoAno, this.mesExibidoIndice + 1, 0).getDate();
    const offsetInicio = primeiroDia.getDay(); // 0=Dom

    const grade: (CelulaCalendario | null)[] = [];
    for (let i = 0; i < offsetInicio; i++) {
      grade.push(null);
    }

    for (let dia = 1; dia <= totalDiasMes; dia++) {
      const d = new Date(this.mesExibidoAno, this.mesExibidoIndice, dia);
      const iso = obterDataLocalYMD(d);
      grade.push({
        dataIso: iso,
        diaMes: dia,
        diaSemanaAbrev: this.diasSemanaAbrev[d.getDay()],
        treinado: this.datasTreinadasSet.has(iso),
        futuro: iso > this.hojeIso,
        hoje: iso === this.hojeIso,
        mesAtual: true,
      });
    }

    this.diasMes = grade;
  }

  private calcularSemanasRestantes(): number {
    const hoje = new Date();
    const fimDoAno = new Date(hoje.getFullYear(), 11, 31);
    const diffMs = Math.max(0, fimDoAno.getTime() - hoje.getTime());
    const diffDias = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(1, Math.ceil(diffDias / 7));
  }
}
