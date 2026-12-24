import {
  Component,
  EventEmitter,
  OnInit,
  OnDestroy,
  Output,
  Inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  HostListener,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';

interface PresetDescanso {
  label: string;
  segundos: number;
}

@Component({
  selector: 'app-rest-timer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rest-timer.component.html',
})
export class RestTimerComponent implements OnInit, OnDestroy {
  private readonly STORAGE_KEY_TEMPO = 'fitpa_rest_timer_segundos';
  private readonly STORAGE_KEY_SOM = 'fitpa_rest_timer_som';
  private readonly CIRCUNFERENCIA = 2 * Math.PI * 54; // raio = 54

  readonly presets: PresetDescanso[] = [
    { label: '30s', segundos: 30 },
    { label: '60s', segundos: 60 },
    { label: '90s', segundos: 90 },
    { label: '2m', segundos: 120 },
    { label: '3m', segundos: 180 },
  ];

  @Output() descansoRegistrado = new EventEmitter<number>();

  private isBrowser: boolean;
  private intervaloId: ReturnType<typeof setInterval> | null = null;
  private fimTimestampMs: number | null = null;
  private inicioContagemAtualMs: number | null = null;
  private alertaTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private audioCtx: AudioContext | null = null;

  sheetAberto: boolean = false;
  tempoPadraoSegundos: number = 60;
  duracaoTotalSegundos: number = 60;
  segundosRestantes: number = 60;
  rodando: boolean = false;
  pausado: boolean = false;
  concluido: boolean = false;

  somAtivo: boolean = true;
  notificacaoStatus: NotificationPermission | 'unsupported' = 'unsupported';

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    try {
      const tempoSalvo = Number(localStorage.getItem(this.STORAGE_KEY_TEMPO));
      if (tempoSalvo >= 10 && tempoSalvo <= 600) {
        this.tempoPadraoSegundos = tempoSalvo;
        this.duracaoTotalSegundos = tempoSalvo;
        this.segundosRestantes = tempoSalvo;
      }

      const somSalvo = localStorage.getItem(this.STORAGE_KEY_SOM);
      if (somSalvo === 'false') {
        this.somAtivo = false;
      }
    } catch {
      // Ignora indisponibilidade do localStorage
    }

    if ('Notification' in window) {
      this.notificacaoStatus = Notification.permission;
    }
  }

  ngOnDestroy(): void {
    this.pararIntervalo();
    if (this.alertaTimeoutId) {
      clearTimeout(this.alertaTimeoutId);
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
    }
  }

  @HostListener('window:visibilitychange')
  aoMudarVisibilidade(): void {
    if (!this.isBrowser || !this.rodando || !this.fimTimestampMs) return;
    if (document.visibilityState === 'visible') {
      this.atualizarTick();
    }
  }

  get tempoFormatado(): string {
    const mins = Math.floor(this.segundosRestantes / 60);
    const segs = this.segundosRestantes % 60;
    return `${String(mins).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
  }

  get circunferencia(): number {
    return this.CIRCUNFERENCIA;
  }

  get strokeDashoffset(): number {
    if (this.duracaoTotalSegundos <= 0) return 0;
    const progresso = Math.max(0, Math.min(1, this.segundosRestantes / this.duracaoTotalSegundos));
    return this.CIRCUNFERENCIA * (1 - progresso);
  }

  get progressoPercentual(): number {
    if (this.duracaoTotalSegundos <= 0) return 0;
    return Math.max(0, Math.min(100, (this.segundosRestantes / this.duracaoTotalSegundos) * 100));
  }

  abrirSheet(): void {
    this.sheetAberto = true;
    this.cdr.detectChanges();
  }

  fecharSheet(): void {
    this.sheetAberto = false;
    this.cdr.detectChanges();
  }

  /**
   * Método público para disparo rápido a partir de outros componentes (ex: ao terminar uma série).
   */
  iniciarDescanso(segundos?: number, abrirPainel: boolean = false): void {
    const duracao = segundos && segundos > 0 ? segundos : this.tempoPadraoSegundos;
    this.duracaoTotalSegundos = duracao;
    this.segundosRestantes = duracao;
    this.concluido = false;
    this.pausado = false;

    if (abrirPainel) {
      this.sheetAberto = true;
    }

    this.prepararAudioContext();
    this.iniciarContagem();
  }

  selecionarPreset(segundos: number): void {
    this.tempoPadraoSegundos = segundos;
    this.duracaoTotalSegundos = segundos;
    this.segundosRestantes = segundos;
    this.concluido = false;

    if (this.isBrowser) {
      try {
        localStorage.setItem(this.STORAGE_KEY_TEMPO, String(segundos));
      } catch {
        // Ignora
      }
    }

    if (this.rodando) {
      this.fimTimestampMs = Date.now() + segundos * 1000;
    } else {
      this.pausado = false;
    }

    this.cdr.detectChanges();
  }

  ajustarTempo(deltaSegundos: number): void {
    const novoTempo = Math.max(5, Math.min(600, this.segundosRestantes + deltaSegundos));
    this.segundosRestantes = novoTempo;
    if (novoTempo > this.duracaoTotalSegundos) {
      this.duracaoTotalSegundos = novoTempo;
    }
    this.concluido = false;

    if (this.rodando) {
      this.fimTimestampMs = Date.now() + novoTempo * 1000;
    }

    this.cdr.detectChanges();
  }

  alternarPlayPause(): void {
    this.prepararAudioContext();

    if (this.rodando) {
      this.pausarContagem();
    } else {
      if (this.segundosRestantes <= 0) {
        this.segundosRestantes = this.tempoPadraoSegundos;
        this.duracaoTotalSegundos = this.tempoPadraoSegundos;
      }
      this.concluido = false;
      this.iniciarContagem();
    }
  }

  reiniciar(): void {
    this.emitirDescansoAcumuladoParcial();
    this.pararIntervalo();
    this.rodando = false;
    this.pausado = false;
    this.concluido = false;
    this.fimTimestampMs = null;
    this.duracaoTotalSegundos = this.tempoPadraoSegundos;
    this.segundosRestantes = this.tempoPadraoSegundos;
    this.cdr.detectChanges();
  }

  alternarSom(): void {
    this.somAtivo = !this.somAtivo;
    if (this.isBrowser) {
      try {
        localStorage.setItem(this.STORAGE_KEY_SOM, String(this.somAtivo));
      } catch {
        // Ignora
      }
      if (this.somAtivo) {
        this.prepararAudioContext();
      }
    }
    this.cdr.detectChanges();
  }

  solicitarPermissaoNotificacao(): void {
    if (!this.isBrowser || !('Notification' in window)) return;
    Notification.requestPermission().then((perm) => {
      this.notificacaoStatus = perm;
      this.cdr.detectChanges();
    });
  }

  private iniciarContagem(): void {
    this.pararIntervalo();
    this.rodando = true;
    this.pausado = false;
    this.inicioContagemAtualMs = Date.now();
    this.fimTimestampMs = Date.now() + this.segundosRestantes * 1000;

    this.intervaloId = setInterval(() => {
      this.atualizarTick();
    }, 250);

    this.cdr.detectChanges();
  }

  private pausarContagem(): void {
    this.emitirDescansoAcumuladoParcial();
    this.pararIntervalo();
    this.rodando = false;
    this.pausado = true;
    this.fimTimestampMs = null;
    this.cdr.detectChanges();
  }

  private emitirDescansoAcumuladoParcial(): void {
    if (this.inicioContagemAtualMs === null) return;
    const decorridoSeg = Math.round((Date.now() - this.inicioContagemAtualMs) / 1000);
    this.inicioContagemAtualMs = null;
    if (decorridoSeg >= 3) {
      this.descansoRegistrado.emit(decorridoSeg);
    }
  }

  private atualizarTick(): void {
    if (!this.fimTimestampMs) return;

    const restanteMs = this.fimTimestampMs - Date.now();
    const novoSegundos = Math.max(0, Math.ceil(restanteMs / 1000));

    if (novoSegundos !== this.segundosRestantes) {
      this.segundosRestantes = novoSegundos;
      this.cdr.detectChanges();
    }

    if (restanteMs <= 0) {
      this.finalizarDescanso();
    }
  }

  private finalizarDescanso(): void {
    this.emitirDescansoAcumuladoParcial();
    this.pararIntervalo();
    this.rodando = false;
    this.pausado = false;
    this.concluido = true;
    this.segundosRestantes = 0;
    this.fimTimestampMs = null;

    this.emitirAlertaFinal();
    this.cdr.detectChanges();

    if (this.alertaTimeoutId) {
      clearTimeout(this.alertaTimeoutId);
    }
    this.alertaTimeoutId = setTimeout(() => {
      if (this.concluido && !this.rodando) {
        this.concluido = false;
        this.segundosRestantes = this.tempoPadraoSegundos;
        this.duracaoTotalSegundos = this.tempoPadraoSegundos;
        this.cdr.detectChanges();
      }
    }, 5000);
  }

  private pararIntervalo(): void {
    if (this.intervaloId) {
      clearInterval(this.intervaloId);
      this.intervaloId = null;
    }
  }

  private prepararAudioContext(): void {
    if (!this.isBrowser || !this.somAtivo) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignora se bloqueado pelo dispositivo
    }
  }

  private emitirAlertaFinal(): void {
    if (!this.isBrowser) return;

    // 1. Bip suave em dois tons via Web Audio API (offline-first, sem arquivo MP3)
    if (this.somAtivo) {
      this.tocarBipSuave();
    }

    // 2. Vibração curta (dispositivos móveis suportados)
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([160, 80, 160]);
      } catch {
        // Ignora
      }
    }

    // 3. Notificação PWA (quando autorizada pelo usuário)
    if ('Notification' in window && Notification.permission === 'granted') {
      const titulo = 'FIT-PA — Descanso finalizado!';
      const opcoes: NotificationOptions = {
        body: 'Hora da próxima série. Bora pra cima!',
        icon: 'icons/icon-192x192.png',
        badge: 'icons/icon-192x192.png',
        tag: 'fitpa-rest-timer',
      };

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(titulo, opcoes))
          .catch(() => new Notification(titulo, opcoes));
      } else {
        try {
          new Notification(titulo, opcoes);
        } catch {
          // Ignora
        }
      }
    }
  }

  private tocarBipSuave(): void {
    try {
      this.prepararAudioContext();
      if (!this.audioCtx) return;

      const ctx = this.audioCtx;
      const agora = ctx.currentTime;

      const tocarNota = (freq: number, inicio: number, duracao: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, inicio);

        gain.gain.setValueAtTime(0.001, inicio);
        gain.gain.exponentialRampToValueAtTime(0.18, inicio + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(inicio);
        osc.stop(inicio + duracao + 0.02);
      };

      // Dois tons suaves ascendentes (C6 -> E6)
      tocarNota(880, agora, 0.22);
      tocarNota(1174.66, agora + 0.24, 0.32);
    } catch {
      // Ignora erro de áudio
    }
  }
}
