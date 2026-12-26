import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ActionSheetIcon = 'edit' | 'copy' | 'share' | 'trash';

export interface ActionSheetItem {
  id: string;
  label: string;
  icon?: ActionSheetIcon;
  destructive?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-action-sheet',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (aberto) {
      <div
        class="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
        (click)="fecharSheet()"
      >
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="titulo || 'Ações'"
          class="bg-surface-card w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border border-line-subtle shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] animate-sheet-up"
          (click)="$event.stopPropagation()"
        >
          @if (titulo || subtitulo) {
            <div class="px-5 pt-4 pb-3 border-b border-line-subtle">
              @if (titulo) {
                <h3 class="text-base font-bold text-ink-primary truncate">{{ titulo }}</h3>
              }
              @if (subtitulo) {
                <p class="text-xs text-ink-secondary truncate mt-0.5">{{ subtitulo }}</p>
              }
            </div>
          }

          <div class="p-2.5 space-y-1">
            @for (acao of acoes; track acao.id) {
              <button
                type="button"
                [disabled]="acao.disabled"
                (click)="aoSelecionar(acao)"
                [ngClass]="
                  acao.destructive
                    ? 'text-red-600 dark:text-red-400 active:bg-red-500/15'
                    : 'text-ink-primary active:bg-surface-elevated'
                "
                class="w-full min-h-[48px] px-4 py-3 rounded-xl text-left text-sm font-semibold flex items-center gap-3 transition disabled:opacity-45"
              >
                @switch (acao.icon) {
                  @case ('edit') {
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0 text-accent-purple" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  }
                  @case ('copy') {
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0 text-emerald-600 dark:text-ultra-green" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  }
                  @case ('share') {
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0 text-emerald-600 dark:text-ultra-green" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                  }
                  @case ('trash') {
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  }
                }
                <span>{{ acao.label }}</span>
              </button>
            }
          </div>

          <div class="p-2.5 pt-1 border-t border-line-subtle">
            <button
              type="button"
              (click)="fecharSheet()"
              class="w-full min-h-[48px] rounded-xl bg-surface-elevated text-ink-secondary font-bold text-sm transition"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ActionSheetComponent {
  @Input() aberto = false;
  @Input() titulo = '';
  @Input() subtitulo = '';
  @Input() acoes: ActionSheetItem[] = [];

  @Output() selecionar = new EventEmitter<string>();
  @Output() fechar = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.aberto) {
      this.fecharSheet();
    }
  }

  aoSelecionar(acao: ActionSheetItem): void {
    if (acao.disabled) return;
    this.selecionar.emit(acao.id);
    this.fechar.emit();
  }

  fecharSheet(): void {
    this.fechar.emit();
  }
}
