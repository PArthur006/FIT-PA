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
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Directive({
  selector: '[appTabSwipeNav]',
  standalone: true,
})
export class TabSwipeNavDirective implements OnInit, OnDestroy {
  @Input() tabSwipeDisabled: boolean = false;
  @Output() swipeNext = new EventEmitter<void>();
  @Output() swipePrev = new EventEmitter<void>();

  private hammerManager: HammerManager | null = null;
  private isBrowser: boolean;
  private destruido = false;

  constructor(
    private el: ElementRef<HTMLElement>,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    const nativeEl = this.el.nativeElement;

    import('hammerjs')
      .then((mod) => {
        if (this.destruido) return;

        const HammerCtor = (mod.default ?? mod) as unknown as HammerStatic;
        const manager = new HammerCtor.Manager(nativeEl, {
          touchAction: 'pan-y',
        });

        const swipe = new HammerCtor.Swipe({
          direction: HammerCtor.DIRECTION_HORIZONTAL,
          threshold: 50,
          velocity: 0.4,
        });

        manager.add(swipe);

        manager.on('swipeleft', (ev) => {
          if (this.deveIgnorarGesto(ev)) return;
          this.swipeNext.emit();
        });

        manager.on('swiperight', (ev) => {
          if (this.deveIgnorarGesto(ev)) return;
          this.swipePrev.emit();
        });

        this.hammerManager = manager;
      })
      .catch((err) => {
        console.warn('[TabSwipeNav] Falha ao carregar HammerJS:', err);
      });
  }

  ngOnDestroy(): void {
    this.destruido = true;
    if (this.hammerManager) {
      this.hammerManager.destroy();
      this.hammerManager = null;
    }
  }

  private deveIgnorarGesto(ev: HammerInput): boolean {
    if (this.tabSwipeDisabled) return true;

    // Ignora se há modal ou BottomSheet aberto sobre a tela
    if (document.querySelector('.fixed.inset-0')) {
      return true;
    }

    const alvo = ev.target as HTMLElement | null;
    if (!alvo) return false;

    // Ignora gestos iniciados em cards com swipe-to-delete, inputs ou gráficos Chart.js
    if (
      alvo.closest('[appSwipeToDelete]') ||
      alvo.closest('input, textarea, select, canvas')
    ) {
      return true;
    }

    // Ignora se o gesto começou dentro de um container com scroll horizontal ativo (ex: Calendário / Pills)
    let atual: HTMLElement | null = alvo;
    while (atual && atual !== this.el.nativeElement) {
      const style = window.getComputedStyle(atual);
      const temOverflowHorizontal =
        (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
        atual.scrollWidth > atual.clientWidth + 4;

      if (temOverflowHorizontal) {
        return true;
      }
      atual = atual.parentElement;
    }

    return false;
  }
}
