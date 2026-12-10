import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MetricasHistoricoResponse, TreinoDiaMetrica } from '../../services/metrica.service';

export interface CelulaCalendario {
  dataIso: string; // YYYY-MM-DD (ISO puro, sem fuso)
  dataFormatada: string; // DD/MM/YYYY
  diaMes: number;
  diaSemanaAbrev: string; // DOM..SÁB
  quantidadeTreinos: number;
  volumeTotalKg: number;
  totalSeries: number;
  minutosCardio: number;
  nivel: 0 | 1 | 2 | 3 | 4;
  futuro: boolean;
  hoje: boolean;
}

export interface SemanaCalendario {
  mesLabel: string;
  dias: CelulaCalendario[];
}

@Component({
  selector: 'app-home-calendar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home-calendar.component.html',
})
export class HomeCalendarComponent implements OnInit, OnChanges {
  @Input() metricas: MetricasHistoricoResponse | null = null;
  @Input() carregando: boolean = false;
  @Input() dataSelecionada: string = '';
  @Input() totalSemanas: number = 16;

  @Output() dataSelecionadaChange = new EventEmitter<string>();

  expandido: boolean = false;
  semanasRestantes: number = 0;
  hojeIso: string = '';

  semanaAtual: CelulaCalendario[] = [];
  semanas: SemanaCalendario[] = [];
  celulaSelecionada: CelulaCalendario | null = null;

  private readonly diasSemanaAbrev = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  private readonly mesesAbrev = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ];

  ngOnInit(): void {
    this.semanasRestantes = this.calcularSemanasRestantes();
    this.construirCalendario();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['metricas'] || changes['totalSemanas'] || changes['dataSelecionada']) {
      this.semanasRestantes = this.calcularSemanasRestantes();
      this.construirCalendario();
    }
  }

  calcularSemanasRestantes(): number {
    const hoje = new Date();
    const fimDoAno = new Date(hoje.getFullYear(), 11, 31); // 31 de Dezembro
    const diffTempo = Math.abs(fimDoAno.getTime() - hoje.getTime());
    const diffDias = Math.ceil(diffTempo / (1000 * 60 * 60 * 24));
    return Math.ceil(diffDias / 7);
  }

  alternarExpansao(): void {
    this.expandido = !this.expandido;
  }

  selecionarDia(celula: CelulaCalendario): void {
    this.celulaSelecionada = celula;
    this.dataSelecionadaChange.emit(celula.dataIso);
  }

  voltarParaHoje(): void {
    const hoje = this.semanaAtual.find((d) => d.hoje);
    if (hoje) {
      this.selecionarDia(hoje);
    } else if (this.hojeIso) {
      this.dataSelecionadaChange.emit(this.hojeIso);
    }
  }

  get dataSelecionadaFormatada(): string {
    if (!this.dataSelecionada) return '';
    const partes = this.dataSelecionada.split('-');
    if (partes.length !== 3) return this.dataSelecionada;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  get isHojeSelecionado(): boolean {
    return !this.dataSelecionada || this.dataSelecionada === this.hojeIso;
  }

  private construirCalendario(): void {
    // Dicionário e lista puramente por chave string ISO "YYYY-MM-DD" (nunca usar new Date(stringDaApi))
    const mapaPorIso: Record<string, TreinoDiaMetrica> = {};
    const datasTreinadas = new Set<string>();

    for (const dataStr of this.metricas?.datasTreinadas ?? []) {
      if (dataStr) {
        datasTreinadas.add(dataStr.slice(0, 10));
      }
    }

    for (const item of this.metricas?.treinosPorDia ?? []) {
      if (item.data) {
        const chaveIso = item.data.slice(0, 10);
        mapaPorIso[chaveIso] = item;
        if (item.quantidadeTreinos > 0) {
          datasTreinadas.add(chaveIso);
        }
      }
    }

    const agora = new Date();
    const hojeLocal = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    this.hojeIso = this.obterDataLocalYMD(hojeLocal);

    // Alinha o fim da grade no sábado da semana atual (DOM..SÁB)
    const fimGrade = new Date(hojeLocal);
    fimGrade.setDate(hojeLocal.getDate() + (6 - hojeLocal.getDay()));

    const totalDias = this.totalSemanas * 7;
    const inicioGrade = new Date(fimGrade);
    inicioGrade.setDate(fimGrade.getDate() - (totalDias - 1));

    const semanasMontadas: SemanaCalendario[] = [];
    let ultimoMesExibido = -1;
    let encontradaSelecionada: CelulaCalendario | null = null;
    let celulaHoje: CelulaCalendario | null = null;

    const cursor = new Date(inicioGrade);

    for (let s = 0; s < this.totalSemanas; s++) {
      const diasSemana: CelulaCalendario[] = [];
      let mesLabel = '';

      for (let d = 0; d < 7; d++) {
        const dataIso = this.obterDataLocalYMD(cursor);
        const futuro = dataIso > this.hojeIso;
        const isHoje = dataIso === this.hojeIso;
        const registro = mapaPorIso[dataIso];
        const diaFoiTreinado = datasTreinadas.has(dataIso);

        if (d === 0 || (cursor.getDate() <= 7 && cursor.getMonth() !== ultimoMesExibido)) {
          if (cursor.getMonth() !== ultimoMesExibido) {
            mesLabel = this.mesesAbrev[cursor.getMonth()];
            ultimoMesExibido = cursor.getMonth();
          }
        }

        const quantidadeTreinos = registro?.quantidadeTreinos ?? (diaFoiTreinado ? 1 : 0);
        const volumeTotalKg = registro?.volumeTotalKg ?? 0;
        const totalSeries = registro?.totalSeries ?? 0;
        const minutosCardio = registro?.minutosCardio ?? 0;

        const celula: CelulaCalendario = {
          dataIso,
          dataFormatada: this.formatarBrLocal(cursor),
          diaMes: cursor.getDate(),
          diaSemanaAbrev: this.diasSemanaAbrev[d],
          quantidadeTreinos,
          volumeTotalKg,
          totalSeries,
          minutosCardio,
          nivel: this.calcularNivel(quantidadeTreinos, volumeTotalKg, minutosCardio),
          futuro,
          hoje: isHoje,
        };

        if (isHoje) {
          celulaHoje = celula;
        }
        if (dataIso === this.dataSelecionada) {
          encontradaSelecionada = celula;
        }

        diasSemana.push(celula);
        cursor.setDate(cursor.getDate() + 1);
      }

      semanasMontadas.push({ mesLabel, dias: diasSemana });
    }

    this.semanas = semanasMontadas;
    this.semanaAtual = semanasMontadas[semanasMontadas.length - 1]?.dias ?? [];
    this.celulaSelecionada = encontradaSelecionada ?? celulaHoje;
  }

  private calcularNivel(qtd: number, volumeKg: number, minutosCardio: number): 0 | 1 | 2 | 3 | 4 {
    if (qtd <= 0) return 0;
    if (qtd >= 3 || volumeKg >= 12000) return 4;
    if (qtd === 2 || volumeKg >= 6000) return 3;
    if (volumeKg >= 2000 || minutosCardio >= 30) return 2;
    return 1;
  }

  obterClasseBotaoSemana(celula: CelulaCalendario): string {
    const selecionado = this.dataSelecionada === celula.dataIso;
    const baseRing = selecionado
      ? ' ring-2 ring-gray-900 dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-ultra-card'
      : celula.hoje
        ? ' ring-1 ring-ultra-purple/70'
        : '';

    if (celula.quantidadeTreinos > 0) {
      return `bg-ultra-purple border-ultra-purple text-white shadow-[0_0_12px_rgba(157,0,255,0.45)]${baseRing}`;
    }

    if (celula.futuro) {
      return `bg-gray-100 dark:bg-ultra-dark/60 border-gray-200 dark:border-gray-800 text-gray-400 hover:border-gray-400 dark:hover:border-gray-600${baseRing}`;
    }

    return `bg-gray-100 dark:bg-ultra-dark border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500${baseRing}`;
  }

  obterClasseCorGrade(celula: CelulaCalendario): string {
    const selecionadoRing =
      this.dataSelecionada === celula.dataIso
        ? ' ring-2 ring-gray-900 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-ultra-card'
        : celula.hoje
          ? ' ring-1 ring-gray-500 dark:ring-gray-400'
          : '';

    switch (celula.nivel) {
      case 0:
        return celula.futuro
          ? `bg-gray-100 dark:bg-ultra-dark/40 border-gray-200 dark:border-gray-800/60 hover:border-gray-400 dark:hover:border-gray-600${selecionadoRing}`
          : `bg-gray-200 dark:bg-ultra-dark border-gray-300 dark:border-gray-800 hover:border-gray-400 dark:hover:border-gray-600${selecionadoRing}`;
      case 1:
        return `bg-ultra-purple/35 border-ultra-purple/50 hover:border-ultra-purple${selecionadoRing}`;
      case 2:
        return `bg-ultra-purple/60 border-ultra-purple/75 hover:border-ultra-purple${selecionadoRing}`;
      case 3:
        return `bg-ultra-purple/85 border-ultra-purple shadow-[0_0_6px_rgba(157,0,255,0.5)]${selecionadoRing}`;
      case 4:
        return `bg-ultra-purple border-fuchsia-400 shadow-[0_0_10px_rgba(157,0,255,0.85)]${selecionadoRing}`;
    }
  }

  formatarVolume(volumeKg: number | undefined | null): string {
    const valor = volumeKg ?? 0;
    if (valor >= 1000) {
      return `${(valor / 1000).toFixed(1).replace('.', ',')}t`;
    }
    return `${Math.round(valor)} kg`;
  }

  obterDataLocalYMD(data: Date = new Date()): string {
    const offset = data.getTimezoneOffset();
    const dataLocal = new Date(data.getTime() - offset * 60 * 1000);
    return dataLocal.toISOString().split('T')[0];
  }

  private formatarBrLocal(data: Date): string {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }
}
