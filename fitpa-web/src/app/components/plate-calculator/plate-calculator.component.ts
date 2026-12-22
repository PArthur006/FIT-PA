import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  PLATFORM_ID,
  SimpleChanges,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DecimalInputDirective } from '../../directives/decimal-input.directive';

export interface AnilhaCalculada {
  peso: number;
  quantidadePorLado: number;
  corClasse: string;
  alturaClasse: string;
}

export interface ResultadoAnilhas {
  anilhasPorLado: AnilhaCalculada[];
  anilhasVisuaisLado: Array<{ peso: number; corClasse: string; alturaClasse: string }>;
  pesoPorLado: number;
  pesoTotalMontado: number;
  diferencaKg: number;
  resumoTotal: string;
}

@Component({
  selector: 'app-plate-calculator',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalInputDirective],
  templateUrl: './plate-calculator.component.html',
})
export class PlateCalculatorComponent implements OnInit, OnChanges {
  @Input() aberto: boolean = false;
  @Input() pesoInicial: number = 60;
  @Input() mostrarBotaoAplicar: boolean = true;

  @Output() fechar = new EventEmitter<void>();
  @Output() aplicarPeso = new EventEmitter<number>();

  private readonly CHAVE_CONFIG = 'fitpa_plate_calc_config';
  private isBrowser: boolean;

  readonly pesosBarraOpcoes = [
    { valor: 20, label: '20 kg (Olímpica)' },
    { valor: 15, label: '15 kg' },
    { valor: 12, label: '12 kg (W)' },
    { valor: 10, label: '10 kg' },
    { valor: 0, label: '0 kg (Só anilhas)' },
  ];

  readonly todasAnilhas: Array<{ peso: number; corClasse: string; alturaClasse: string }> = [
    { peso: 25, corClasse: 'bg-red-600 text-white border-red-400', alturaClasse: 'h-16' },
    { peso: 20, corClasse: 'bg-blue-600 text-white border-blue-400', alturaClasse: 'h-16' },
    { peso: 15, corClasse: 'bg-amber-400 text-black border-amber-300', alturaClasse: 'h-14' },
    { peso: 10, corClasse: 'bg-emerald-600 text-white border-emerald-400', alturaClasse: 'h-12' },
    { peso: 5, corClasse: 'bg-gray-200 text-gray-900 border-gray-400', alturaClasse: 'h-10' },
    { peso: 2.5, corClasse: 'bg-zinc-700 text-white border-zinc-500', alturaClasse: 'h-9' },
    { peso: 1.25, corClasse: 'bg-gray-500 text-white border-gray-400', alturaClasse: 'h-8' },
  ];

  pesoAlvo: number = 60;
  pesoBarra: number = 20;
  anilhasAtivas: Record<number, boolean> = {
    25: true,
    20: true,
    15: true,
    10: true,
    5: true,
    2.5: true,
    1.25: true,
  };

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.carregarPreferencias();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aberto']?.currentValue === true) {
      this.pesoAlvo = this.pesoInicial > 0 ? this.pesoInicial : Math.max(this.pesoBarra, 20);
    }
  }

  alternarAnilha(peso: number): void {
    this.anilhasAtivas[peso] = !this.anilhasAtivas[peso];
    this.salvarPreferencias();
  }

  selecionarBarra(peso: number): void {
    this.pesoBarra = peso;
    this.salvarPreferencias();
  }

  ajustarPesoAlvo(delta: number): void {
    this.pesoAlvo = Math.max(0, Number(((Number(this.pesoAlvo) || 0) + delta).toFixed(2)));
  }

  get resultado(): ResultadoAnilhas {
    const alvo = Math.max(0, Number(this.pesoAlvo) || 0);
    const barra = Math.max(0, Number(this.pesoBarra) || 0);
    const pesoParaAnilhas = Math.max(0, alvo - barra);
    let restantePorLado = Math.round((pesoParaAnilhas / 2) * 100) / 100;

    const anilhasPorLado: AnilhaCalculada[] = [];
    const anilhasVisuaisLado: Array<{ peso: number; corClasse: string; alturaClasse: string }> = [];

    for (const anilha of this.todasAnilhas) {
      if (!this.anilhasAtivas[anilha.peso]) continue;

      const qtd = Math.floor((restantePorLado + 0.0001) / anilha.peso);
      if (qtd > 0) {
        anilhasPorLado.push({
          peso: anilha.peso,
          quantidadePorLado: qtd,
          corClasse: anilha.corClasse,
          alturaClasse: anilha.alturaClasse,
        });

        // Limita a visualização da barra a até 8 anilhas por lado para manter layout limpo
        for (let i = 0; i < qtd && anilhasVisuaisLado.length < 8; i++) {
          anilhasVisuaisLado.push({
            peso: anilha.peso,
            corClasse: anilha.corClasse,
            alturaClasse: anilha.alturaClasse,
          });
        }

        restantePorLado = Math.round((restantePorLado - qtd * anilha.peso) * 100) / 100;
      }
    }

    const pesoPorLado = Math.round(
      anilhasPorLado.reduce((acc, a) => acc + a.peso * a.quantidadePorLado, 0) * 100
    ) / 100;

    const pesoTotalMontado = Math.round((barra + pesoPorLado * 2) * 100) / 100;
    const diferencaKg = Math.round((alvo - pesoTotalMontado) * 100) / 100;

    const partesResumo = anilhasPorLado.map((a) => `${a.quantidadePorLado * 2}× ${a.peso}kg`);
    if (barra > 0) {
      partesResumo.push(`Barra ${barra}kg`);
    }

    const resumoTotal =
      partesResumo.length > 0 ? partesResumo.join(' + ') : 'Sem anilhas';

    return {
      anilhasPorLado,
      anilhasVisuaisLado,
      pesoPorLado,
      pesoTotalMontado,
      diferencaKg,
      resumoTotal,
    };
  }

  confirmarAplicacao(): void {
    this.aplicarPeso.emit(this.resultado.pesoTotalMontado);
    this.fechar.emit();
  }

  private carregarPreferencias(): void {
    if (!this.isBrowser) return;
    try {
      const raw = localStorage.getItem(this.CHAVE_CONFIG);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.pesoBarra === 'number') {
        this.pesoBarra = parsed.pesoBarra;
      }
      if (parsed.anilhasAtivas && typeof parsed.anilhasAtivas === 'object') {
        this.anilhasAtivas = { ...this.anilhasAtivas, ...parsed.anilhasAtivas };
      }
    } catch {
      // Ignora erro de cache local
    }
  }

  private salvarPreferencias(): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(
        this.CHAVE_CONFIG,
        JSON.stringify({
          pesoBarra: this.pesoBarra,
          anilhasAtivas: this.anilhasAtivas,
        })
      );
    } catch {
      // Ignora erro de quota
    }
  }
}
