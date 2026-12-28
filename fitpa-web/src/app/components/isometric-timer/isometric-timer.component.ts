import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';

export type ModoTimerIsometria = 'regressivo' | 'livre';

@Component({
  selector: 'app-isometric-timer',
  standalone: true,
  imports: [CommonModule, AppIconComponent],
  templateUrl: './isometric-timer.component.html',
})
export class IsometricTimerComponent implements OnChanges, OnDestroy {
  @Input() serieNumero = 1;
  @Input() segundosAlvo = 45;
  @Output() tempoConcluido = new EventEmitter<number>();

  readonly presetsSegundos = [30, 45, 60, 90, 120];

  modo: ModoTimerIsometria = 'regressivo';
  rodando = false;
  preparando = false;
  segundosPreparo = 3;
  segundosAlvoAtual = 45;
  segundosExibidos = 45;

  private isBrowser: boolean;
  private intervaloId: ReturnType<typeof setInterval> | null = null;
  private timestampInicioMs = 0;
  private segundosAcumulados = 0;

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['segundosAlvo'] && !this.rodando && !this.preparando) {
      const alvo = Math.max(5, Math.min(3600, Number(this.segundosAlvo) || 45));
      this.segundosAlvoAtual = alvo;
      if (this.modo === 'regressivo') {
        this.segundosExibidos = alvo;
      }
    }
  }

  ngOnDestroy(): void {
    this.limparIntervalo();
  }

  get tempoFormatado(): string {
    const total = Math.max(0, Math.floor(this.segundosExibidos));
    const min = Math.floor(total / 60);
    const seg = total % 60;
    return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
  }

  get progressoPercentual(): number {
    if (this.modo === 'livre' || this.segundosAlvoAtual <= 0) return 0;
    const decorrido = this.segundosAlvoAtual - this.segundosExibidos;
    return Math.max(0, Math.min(100, (decorrido / this.segundosAlvoAtual) * 100));
  }

  selecionarModo(novoModo: ModoTimerIsometria): void {
    if (this.modo === novoModo) return;
    this.resetar();
    this.modo = novoModo;
    this.segundosExibidos = novoModo === 'regressivo' ? this.segundosAlvoAtual : 0;
    this.cdr.detectChanges();
  }

  selecionarPreset(seg: number): void {
    this.resetar();
    this.modo = 'regressivo';
    this.segundosAlvoAtual = seg;
    this.segundosExibidos = seg;
    this.cdr.detectChanges();
  }

  iniciar(): void {
    if (!this.isBrowser || this.rodando || this.preparando) return;

    // 3 segundos de preparo para dar tempo de posicionar na prancha antes de contar
    if (this.segundosAcumulados === 0) {
      this.preparando = true;
      this.segundosPreparo = 3;
      this.cdr.detectChanges();

      this.limparIntervalo();
      this.intervaloId = setInterval(() => {
        this.segundosPreparo--;
        if (this.segundosPreparo <= 0) {
          this.preparando = false;
          this.tocarBip(660, 0.12);
          this.iniciarContagemReal();
        }
        this.cdr.detectChanges();
      }, 1000);
      return;
    }

    this.iniciarContagemReal();
  }

  pausar(): void {
    if (this.preparando) {
      this.resetar();
      return;
    }
    if (!this.rodando) return;

    const decorridoMs = Date.now() - this.timestampInicioMs;
    this.segundosAcumulados += decorridoMs / 1000;
    this.rodando = false;
    this.limparIntervalo();
    this.cdr.detectChanges();
  }

  finalizarESalvar(): void {
    if (this.preparando) {
      this.resetar();
      return;
    }

    const totalDecorrido = this.obterDecorridoAtualSegundos();
    const segundosRegistrados = Math.max(1, Math.round(totalDecorrido));

    this.resetar();
    this.tocarBip(880, 0.16);
    this.vibrar([120, 60, 180]);
    this.tempoConcluido.emit(segundosRegistrados);
  }

  resetar(): void {
    this.limparIntervalo();
    this.rodando = false;
    this.preparando = false;
    this.segundosPreparo = 3;
    this.segundosAcumulados = 0;
    this.segundosExibidos = this.modo === 'regressivo' ? this.segundosAlvoAtual : 0;
    this.cdr.detectChanges();
  }

  private iniciarContagemReal(): void {
    this.limparIntervalo();
    this.rodando = true;
    this.timestampInicioMs = Date.now();

    this.intervaloId = setInterval(() => {
      const decorrido = this.obterDecorridoAtualSegundos();

      if (this.modo === 'regressivo') {
        const restante = Math.max(0, this.segundosAlvoAtual - decorrido);
        this.segundosExibidos = Math.ceil(restante);

        if (restante <= 0) {
          const alvoFinal = this.segundosAlvoAtual;
          this.resetar();
          this.tocarBip(880, 0.22);
          this.vibrar([180, 80, 260]);
          this.tempoConcluido.emit(alvoFinal);
        }
      } else {
        this.segundosExibidos = Math.floor(decorrido);
      }

      this.cdr.detectChanges();
    }, 200);
  }

  private obterDecorridoAtualSegundos(): number {
    if (!this.rodando) return this.segundosAcumulados;
    return this.segundosAcumulados + (Date.now() - this.timestampInicioMs) / 1000;
  }

  private limparIntervalo(): void {
    if (this.intervaloId) {
      clearInterval(this.intervaloId);
      this.intervaloId = null;
    }
  }

  private tocarBip(frequenciaHz: number, duracaoSeg: number): void {
    if (!this.isBrowser) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequenciaHz, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duracaoSeg);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duracaoSeg);
    } catch {
      // Ignora restrições de autoplay de áudio
    }
  }

  private vibrar(padrao: number[]): void {
    if (!this.isBrowser) return;
    try {
      navigator.vibrate?.(padrao);
    } catch {
      // Ignora dispositivos sem suporte a vibração
    }
  }
}
