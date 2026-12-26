import {
  Component,
  EventEmitter,
  HostListener,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Exercicio } from '../../services/exercicio.service';
import { RotinaResponseDto } from '../../services/rotina.service';
import { DecimalInputDirective } from '../../directives/decimal-input.directive';

export interface AdicionarExercicioRotinaEvento {
  rotinaId: number;
  series: number;
  duracaoMinutos: number | null;
  distanciaKm: number | null;
  nivel: number | null;
}

@Component({
  selector: 'app-exercicio-sheet',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DecimalInputDirective],
  templateUrl: './exercicio-sheet.component.html',
})
export class ExercicioSheetComponent implements OnChanges, OnDestroy {
  @Input() exercicio: Exercicio | null = null;
  @Input() aberto = false;

  // Contexto de Catálogo (quando false, exibe apenas demo + instruções, ex.: Novo Treino)
  @Input() mostrarAcoesRotina = false;
  @Input() rotinasUsuario: RotinaResponseDto[] = [];
  @Input() rotinasComExercicio: RotinaResponseDto[] = [];
  @Input() rotinasDisponiveis: RotinaResponseDto[] = [];
  @Input() carregandoRotinas = false;
  @Input() adicionandoARotina = false;
  @Input() excluindoCustomizado = false;
  @Input() erroAcao = '';

  @Output() fechar = new EventEmitter<void>();
  @Output() adicionarARotina = new EventEmitter<AdicionarExercicioRotinaEvento>();
  @Output() editarCustomizado = new EventEmitter<Exercicio>();
  @Output() excluirCustomizado = new EventEmitter<Exercicio>();

  readonly frameAtual = signal(0);
  readonly reproduzindo = signal(true);
  readonly erroMidia = signal(false);
  readonly mostrarSeletorRotina = signal(false);

  rotinaSelecionadaId: number | null = null;
  seriesParaAdicionar = 3;
  duracaoParaAdicionar: number | null = 20;
  distanciaParaAdicionar: number | null = null;
  nivelParaAdicionar: number | null = null;

  private intervaloId: ReturnType<typeof setInterval> | null = null;
  private readonly isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aberto'] || changes['exercicio']) {
      this.frameAtual.set(0);
      this.erroMidia.set(false);
      this.reproduzindo.set(true);
      this.mostrarSeletorRotina.set(false);
      this.seriesParaAdicionar = 3;
      this.duracaoParaAdicionar = 20;
      this.distanciaParaAdicionar = null;
      this.nivelParaAdicionar = null;
      this.atualizarCicloAnimacao();
    }

    if (changes['rotinasDisponiveis'] || changes['exercicio']) {
      this.rotinaSelecionadaId =
        this.rotinasDisponiveis.length > 0 ? this.rotinasDisponiveis[0].id : null;
    }
  }

  ngOnDestroy(): void {
    this.pararIntervalo();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.aberto) {
      this.fecharSheet();
    }
  }

  get midiaUrls(): string[] {
    return (this.exercicio?.midiaUrls ?? []).filter((u) => !!u && u.trim().length > 0);
  }

  get instrucoes(): string[] {
    return (this.exercicio?.instrucoes ?? []).filter((i) => !!i && i.trim().length > 0);
  }

  get isVideoUnico(): boolean {
    if (this.midiaUrls.length !== 1) return false;
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(this.midiaUrls[0]);
  }

  get temAlternanciaFotos(): boolean {
    return this.midiaUrls.length >= 2 && !this.isVideoUnico;
  }

  alternarReproducao(): void {
    const proximo = !this.reproduzindo();
    this.reproduzindo.set(proximo);
    if (proximo) {
      this.iniciarIntervalo();
    } else {
      this.pararIntervalo();
    }
  }

  selecionarFrame(indice: number): void {
    if (indice < 0 || indice >= this.midiaUrls.length) return;
    this.reproduzindo.set(false);
    this.pararIntervalo();
    this.frameAtual.set(indice);
  }

  aoFalharMidia(): void {
    this.erroMidia.set(true);
    this.pararIntervalo();
  }

  alternarSeletorRotina(): void {
    this.mostrarSeletorRotina.update((v) => !v);
    if (this.mostrarSeletorRotina() && !this.rotinaSelecionadaId && this.rotinasDisponiveis.length > 0) {
      this.rotinaSelecionadaId = this.rotinasDisponiveis[0].id;
    }
  }

  confirmarAdicao(): void {
    if (!this.rotinaSelecionadaId || this.adicionandoARotina) return;
    this.adicionarARotina.emit({
      rotinaId: this.rotinaSelecionadaId,
      series: Math.max(1, Math.min(20, Number(this.seriesParaAdicionar) || 3)),
      duracaoMinutos: this.duracaoParaAdicionar,
      distanciaKm: this.distanciaParaAdicionar,
      nivel: this.nivelParaAdicionar,
    });
  }

  obterResumoNaRotina(rotina: RotinaResponseDto): string {
    if (!this.exercicio) return '3x';
    const ex = rotina.exercicios.find((e) => e.exercicioId === this.exercicio!.id);
    if (!ex) return '3x';
    if (ex.tipo === 'Cardio') {
      return ex.duracaoMinutos ? `${ex.duracaoMinutos} min` : 'Cardio';
    }
    if (ex.tipo === 'Isometria') {
      return `${ex.series ?? 3}x tempo`;
    }
    return `${ex.series ?? 3}x`;
  }

  fecharSheet(): void {
    this.pararIntervalo();
    this.fechar.emit();
  }

  private atualizarCicloAnimacao(): void {
    this.pararIntervalo();
    if (this.isBrowser && this.aberto && this.temAlternanciaFotos && this.reproduzindo()) {
      this.iniciarIntervalo();
    }
  }

  private iniciarIntervalo(): void {
    this.pararIntervalo();
    if (!this.isBrowser || !this.temAlternanciaFotos) return;

    this.intervaloId = setInterval(() => {
      const total = this.midiaUrls.length;
      if (total >= 2) {
        this.frameAtual.update((atual) => (atual + 1) % total);
      }
    }, 1000);
  }

  private pararIntervalo(): void {
    if (this.intervaloId !== null) {
      clearInterval(this.intervaloId);
      this.intervaloId = null;
    }
  }
}
