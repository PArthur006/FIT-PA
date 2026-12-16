import {
  Directive,
  ElementRef,
  EventEmitter,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  PLATFORM_ID,
  Renderer2,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Directive({
  selector: '[appSwipeToDelete]',
  standalone: true,
})
export class SwipeToDeleteDirective implements OnInit, OnDestroy {
  @Input() swipeDisabled: boolean = false;
  @Input() swipeThreshold: number = 95;
  @Output() swipedDelete = new EventEmitter<void>();

  private isBrowser: boolean;
  private destruido: boolean = false;
  private unlisteners: Array<() => void> = [];

  private activePointerId: number | null = null;
  private startX: number = 0;
  private startY: number = 0;
  private startTime: number = 0;
  private arrastando: boolean = false;
  private bloqueadoVertical: boolean = false;

  constructor(
    private el: ElementRef<HTMLElement>,
    private renderer: Renderer2,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    const nativeEl = this.el.nativeElement;
    // Permite scroll vertical nativo enquanto reconhece swipe horizontal
    this.renderer.setStyle(nativeEl, 'touch-action', 'pan-y');

    this.unlisteners.push(
      this.renderer.listen(nativeEl, 'pointerdown', (ev: PointerEvent) => {
        if (this.swipeDisabled || !ev.isPrimary) return;
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;

        this.activePointerId = ev.pointerId;
        this.startX = ev.clientX;
        this.startY = ev.clientY;
        this.startTime = performance.now();
        this.arrastando = false;
        this.bloqueadoVertical = false;
      }),

      this.renderer.listen(nativeEl, 'pointermove', (ev: PointerEvent) => {
        if (this.swipeDisabled || this.activePointerId !== ev.pointerId || this.bloqueadoVertical) {
          return;
        }

        const deltaX = ev.clientX - this.startX;
        const deltaY = ev.clientY - this.startY;

        if (!this.arrastando) {
          if (Math.abs(deltaY) > 10 && Math.abs(deltaY) > Math.abs(deltaX)) {
            this.bloqueadoVertical = true;
            return;
          }

          if (deltaX < -10 && Math.abs(deltaX) > Math.abs(deltaY)) {
            this.arrastando = true;
            this.renderer.setStyle(nativeEl, 'transition', 'none');
            try {
              nativeEl.setPointerCapture(ev.pointerId);
            } catch {
              // Ignora caso o ponteiro não suporte captura
            }
          } else {
            return;
          }
        }

        // Permite deslizar apenas para a esquerda (deltaX negativo)
        const deslocamento = Math.min(0, Math.max(-180, deltaX));
        this.renderer.setStyle(nativeEl, 'transform', `translateX(${deslocamento}px)`);
      }),

      this.renderer.listen(nativeEl, 'pointerup', (ev: PointerEvent) => {
        this.finalizarGesto(nativeEl, ev, false);
      }),

      this.renderer.listen(nativeEl, 'pointercancel', (ev: PointerEvent) => {
        this.finalizarGesto(nativeEl, ev, true);
      })
    );
  }

  ngOnDestroy(): void {
    this.destruido = true;
    for (const unlisten of this.unlisteners) {
      unlisten();
    }
    this.unlisteners = [];
  }

  private finalizarGesto(nativeEl: HTMLElement, ev: PointerEvent, cancelado: boolean): void {
    if (this.activePointerId !== ev.pointerId) return;

    const estavaArrastando = this.arrastando;
    const deltaX = ev.clientX - this.startX;
    const elapsedMs = Math.max(1, performance.now() - this.startTime);
    const velocityX = deltaX / elapsedMs;

    this.activePointerId = null;
    this.arrastando = false;
    this.bloqueadoVertical = false;

    if (!estavaArrastando || this.swipeDisabled) return;

    const passouLimite =
      !cancelado &&
      (deltaX <= -this.swipeThreshold ||
        velocityX <= -0.5 ||
        (deltaX <= -40 && velocityX <= -0.35));

    if (passouLimite) {
      this.animarSaidaEEmitir(nativeEl);
    } else {
      this.voltarPosicaoOriginal(nativeEl);
    }
  }

  private animarSaidaEEmitir(nativeEl: HTMLElement): void {
    this.renderer.setStyle(nativeEl, 'transition', 'transform 180ms ease-out, opacity 180ms ease-out');
    this.renderer.setStyle(nativeEl, 'transform', 'translateX(-110%)');
    this.renderer.setStyle(nativeEl, 'opacity', '0');

    setTimeout(() => {
      if (!this.destruido) {
        this.swipedDelete.emit();
      }
    }, 170);
  }

  private voltarPosicaoOriginal(nativeEl: HTMLElement): void {
    this.renderer.setStyle(nativeEl, 'transition', 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)');
    this.renderer.setStyle(nativeEl, 'transform', 'translateX(0)');
  }
}
