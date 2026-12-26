import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Exercicio } from '../../services/exercicio.service';

@Component({
  selector: 'app-exercicio-busca-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (aberto) {
      <div
        class="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
        (click)="aoFechar()"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Buscar Exercício"
          class="bg-surface-card w-full sm:max-w-lg h-[85dvh] sm:h-auto sm:max-h-[82vh] rounded-t-3xl sm:rounded-2xl flex flex-col shadow-2xl border border-line-subtle overflow-hidden animate-sheet-up"
          (click)="$event.stopPropagation()"
        >
          <!-- Cabeçalho -->
          <div class="px-4 py-3.5 border-b border-line-subtle flex justify-between items-center bg-surface-card">
            <h2 class="text-ink-primary font-bold text-lg">Buscar Exercício</h2>
            <button
              type="button"
              (click)="aoFechar()"
              aria-label="Fechar busca"
              class="min-w-[44px] min-h-[44px] -mr-1.5 rounded-full bg-surface-elevated text-ink-secondary hover:text-ink-primary flex items-center justify-center transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Busca + Pílulas Horizontais (mesmo padrão do Catálogo) -->
          <div class="p-4 pb-2 space-y-3 border-b border-line-subtle">
            <div class="relative">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                [(ngModel)]="termoPesquisa"
                placeholder="Buscar exercício (ex: Supino, Esteira...)"
                class="w-full bg-surface-elevated text-ink-primary placeholder:text-ink-secondary pl-10 pr-4 py-2.5 rounded-xl border border-line-subtle focus:outline-none focus:border-accent-purple text-sm"
              />
            </div>

            <div class="relative">
              <div class="flex gap-2 overflow-x-auto hide-scrollbar pb-1 pr-6">
                <button
                  type="button"
                  (click)="grupoSelecionado = 'Todos'"
                  [ngClass]="
                    grupoSelecionado === 'Todos'
                      ? 'bg-accent-purple-solid text-white border-accent-purple-solid'
                      : 'bg-surface-elevated text-ink-secondary border-line-subtle'
                  "
                  class="min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition shrink-0"
                >
                  Todos
                </button>
                @for (grupo of gruposMusculares; track grupo) {
                  <button
                    type="button"
                    (click)="grupoSelecionado = grupo"
                    [ngClass]="
                      grupoSelecionado === grupo
                        ? 'bg-accent-purple-solid text-white border-accent-purple-solid'
                        : 'bg-surface-elevated text-ink-secondary border-line-subtle'
                    "
                    class="min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition shrink-0"
                  >
                    {{ grupo }}
                  </button>
                }
              </div>
              <div class="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface-card to-transparent"></div>
            </div>
          </div>

          <!-- Lista Scrollável -->
          <div class="flex-1 overflow-y-auto p-4 space-y-2 pb-[calc(16px+env(safe-area-inset-bottom))]">
            @for (ex of exerciciosFiltrados; track ex.id) {
              <button
                type="button"
                (click)="aoSelecionar(ex)"
                class="w-full min-h-[52px] flex justify-between items-center p-3.5 bg-surface-elevated border border-line-subtle card-hover-accent rounded-xl transition text-left"
              >
                <span class="text-ink-primary font-medium truncate">{{ ex.nome }}</span>
                <span class="text-xs font-semibold px-2.5 py-1 bg-surface-card border border-line-subtle text-ultra-orange rounded-full shrink-0 ml-2">
                  {{ ex.grupoMuscular }}
                </span>
              </button>
            } @empty {
              <p class="text-center text-ink-secondary py-6 text-sm">Nenhum exercício encontrado.</p>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class ExercicioBuscaModalComponent {
  @Input() aberto = false;
  @Input() catalogo: Exercicio[] = [];
  @Input() gruposMusculares: string[] = [];

  @Output() fechar = new EventEmitter<void>();
  @Output() selecionar = new EventEmitter<Exercicio>();

  termoPesquisa = '';
  grupoSelecionado = 'Todos';

  get exerciciosFiltrados(): Exercicio[] {
    const termo = this.termoPesquisa.trim().toLowerCase();
    return this.catalogo.filter((ex) => {
      const batePesquisa = !termo || ex.nome.toLowerCase().includes(termo);
      const bateGrupo = this.grupoSelecionado === 'Todos' || ex.grupoMuscular === this.grupoSelecionado;
      return batePesquisa && bateGrupo;
    });
  }

  aoSelecionar(ex: Exercicio): void {
    this.termoPesquisa = '';
    this.selecionar.emit(ex);
  }

  aoFechar(): void {
    this.fechar.emit();
  }
}
