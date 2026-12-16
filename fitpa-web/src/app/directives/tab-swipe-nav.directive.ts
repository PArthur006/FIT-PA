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
  selector: '[appTabSwipeNav]',
  standalone: true,
})
export class TabSwipeNavDirective implements OnInit, OnDestroy {
  @Input() tabSwipeDisabled: boolean = false;
  @Output() swipeNext = new EventEmitter<void>();
  @Output() swipePrev = new EventEmitter<void>();

  private isBrowser: boolean;
  private unlisteners: Array<() => void> = [];

  private activePointerId: number | null = null;
  private startX: number = 0;
  private startY: number = 0;
  private startTime: number = 0;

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

    this.unlisteners.push(
      this.renderer.listen(nativeEl, 'pointerdown', (ev: PointerEvent) => {
        if (this.tabSwipeDisabled || !ev.isPrimary) return;
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        if (this.deveIgnorarGesto(ev.target)) return;

        this.activePointerId = ev.pointerId;
        this.startX = ev.clientX;
        this.startY = ev.clientY;
        this.startTime = performance.now();
      }),

      this.renderer.listen(nativeEl, 'pointerup', (ev: PointerEvent) => {
        if (this.activePointerId !== ev.pointerId) return;
        this.activePointerId = null;

        if (this.tabSwipeDisabled || this.deveIgnorarGesto(ev.target)) return;

        const deltaX = ev.clientX - this.startX;
        const deltaY = ev.clientY - this.startY;
        const elapsedMs = Math.max(1, performance.now() - this.startTime);
        const velocityX = Math.abs(deltaX) / elapsedMs;

        const ehHorizontal = Math.abs(deltaX) >= 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4;
        const temVelocidade = velocityX >= 0.35;

        if (!ehHorizontal || !temVelocidade) return;

        if (deltaX < 0) {
          this.swipeNext.emit();
        } else {
          this.swipePrev.emit();
        }
      }),

      this.renderer.listen(nativeEl, 'pointercancel', (ev: PointerEvent) => {
        if (this.activePointerId === ev.pointerId) {
          this.activePointerId = null;
        }
      })
    );
  }

  ngOnDestroy(): void {
    for (const unlisten of this.unlisteners) {
      unlisten();
    }
    this.unlisteners = [];
  }

  private deveIgnorarGesto(target: EventTarget | null): boolean {
    if (this.tabSwipeDisabled) return true;

    // Ignora se há modal ou BottomSheet aberto sobre a tela
    if (document.querySelector('.fixed.inset-0')) {
      return true;
    }

    const alvo = target as HTMLElement | null;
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
