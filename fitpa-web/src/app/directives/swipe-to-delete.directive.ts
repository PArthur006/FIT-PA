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

  private hammerManager: HammerManager | null = null;
  private isBrowser: boolean;
  private destruido: boolean = false;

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

    import('hammerjs')
      .then((mod) => {
        if (this.destruido) return;

        const HammerCtor = (mod.default ?? mod) as unknown as HammerStatic;
        const manager = new HammerCtor.Manager(nativeEl, {
          touchAction: 'pan-y',
        });

        const pan = new HammerCtor.Pan({
          direction: HammerCtor.DIRECTION_HORIZONTAL,
          threshold: 10,
        });
        const swipe = new HammerCtor.Swipe({
          direction: HammerCtor.DIRECTION_LEFT,
          velocity: 0.35,
        });
        swipe.recognizeWith(pan);

        manager.add([pan, swipe]);

        let arrastando = false;

        manager.on('panstart', () => {
          if (this.swipeDisabled) return;
          arrastando = true;
          this.renderer.setStyle(nativeEl, 'transition', 'none');
        });

        manager.on('panmove', (ev) => {
          if (this.swipeDisabled || !arrastando) return;
          // Permite deslizar apenas para a esquerda (deltaX negativo)
          const deslocamento = Math.min(0, Math.max(-180, ev.deltaX));
          this.renderer.setStyle(nativeEl, 'transform', `translateX(${deslocamento}px)`);
        });

        manager.on('panend pancancel', (ev) => {
          if (this.swipeDisabled || !arrastando) return;
          arrastando = false;

          const passouLimite = ev.deltaX <= -this.swipeThreshold || ev.velocityX <= -0.5;
          if (passouLimite) {
            this.animarSaidaEEmitir(nativeEl);
          } else {
            this.voltarPosicaoOriginal(nativeEl);
          }
        });

        manager.on('swipeleft', () => {
          if (this.swipeDisabled) return;
          arrastando = false;
          this.animarSaidaEEmitir(nativeEl);
        });

        this.hammerManager = manager;
      })
      .catch((err) => {
        console.warn('[SwipeToDelete] Falha ao carregar HammerJS:', err);
      });
  }

  ngOnDestroy(): void {
    this.destruido = true;
    if (this.hammerManager) {
      this.hammerManager.destroy();
      this.hammerManager = null;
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
