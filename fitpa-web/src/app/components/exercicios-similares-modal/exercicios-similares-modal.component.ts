import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Exercicio, ExercicioSimilar } from '../../services/exercicio.service';

@Component({
  selector: 'app-exercicios-similares-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (aberto && exercicioAlvo) {
      <div
        class="fixed inset-0 z-[65] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
        (click)="fechar.emit()"
      >
        <div
          class="bg-white dark:bg-ultra-card w-full sm:max-w-lg h-[82vh] sm:h-auto sm:max-h-[80vh] rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl border border-gray-200 dark:border-gray-800 animate-sheet-up"
          (click)="$event.stopPropagation()"
        >
          <!-- Cabeçalho -->
          <div class="p-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-start gap-3 bg-gray-50 dark:bg-gray-900/50 rounded-t-2xl">
            <div class="min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wider text-ultra-orange">
                Substituir apenas hoje
              </span>
              <h2 class="text-gray-900 dark:text-white font-bold text-lg truncate">
                Similares a {{ exercicioAlvo.nome }}
              </h2>
            </div>
            <button
              type="button"
              (click)="fechar.emit()"
              class="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white bg-gray-200 dark:bg-gray-800 p-2 rounded-full shrink-0"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Lista de Similares -->
          <div class="flex-1 overflow-y-auto p-4 space-y-2.5">
            @if (carregando) {
              @for (s of [1, 2, 3, 4]; track s) {
                <div class="p-4 rounded-xl bg-gray-50 dark:bg-ultra-dark border border-gray-200 dark:border-gray-800 animate-pulse">
                  <div class="h-4 bg-gray-200 dark:bg-gray-800 rounded w-2/3 mb-2"></div>
                  <div class="h-3 bg-gray-200 dark:bg-gray-800 rounded w-1/3"></div>
                </div>
              }
            } @else if (erro) {
              <div class="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-red-600 dark:text-red-400 text-sm text-center">
                {{ erro }}
              </div>
            } @else if (similares.length === 0) {
              <div class="p-8 rounded-xl bg-gray-50 dark:bg-ultra-dark border border-dashed border-gray-300 dark:border-gray-800 text-center">
                <p class="text-sm text-gray-600 dark:text-gray-400 font-medium">
                  Nenhum exercício similar encontrado no catálogo.
                </p>
              </div>
            } @else {
              @for (sim of similares; track sim.id) {
                <button
                  type="button"
                  (click)="substituir.emit(sim)"
                  class="w-full text-left p-4 rounded-xl bg-gray-50 dark:bg-ultra-dark border border-gray-200 dark:border-gray-800 hover:border-ultra-purple transition space-y-2"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-gray-900 dark:text-white">{{ sim.nome }}</span>
                    <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-200 dark:bg-gray-800 text-ultra-orange shrink-0">
                      {{ sim.grupoMuscular }}
                    </span>
                  </div>
                  @if (sim.tagsEmComum && sim.tagsEmComum.length > 0) {
                    <div class="flex flex-wrap gap-1.5">
                      @for (tag of sim.tagsEmComum; track tag) {
                        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-ultra-purple/15 text-ultra-purple border border-ultra-purple/30">
                          {{ tag }}
                        </span>
                      }
                    </div>
                  }
                </button>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class ExerciciosSimilaresModalComponent {
  @Input() aberto: boolean = false;
  @Input() exercicioAlvo: Exercicio | null = null;
  @Input() similares: ExercicioSimilar[] = [];
  @Input() carregando: boolean = false;
  @Input() erro: string = '';

  @Output() fechar = new EventEmitter<void>();
  @Output() substituir = new EventEmitter<ExercicioSimilar>();
}
