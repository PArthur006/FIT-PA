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
        class="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
        (click)="aoFechar()"
      >
        <div
          class="bg-white dark:bg-ultra-card w-full sm:max-w-lg h-[85vh] sm:h-auto sm:max-h-[80vh] rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl border border-gray-200 dark:border-gray-800 animate-sheet-up"
          (click)="$event.stopPropagation()"
        >
          <!-- Cabeçalho -->
          <div class="p-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 rounded-t-2xl">
            <h2 class="text-gray-900 dark:text-white font-bold text-lg">Buscar Exercício</h2>
            <button
              type="button"
              (click)="aoFechar()"
              class="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white bg-gray-200 dark:bg-gray-800 p-2 rounded-full"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Filtros -->
          <div class="p-4 flex gap-2">
            <input
              type="text"
              [(ngModel)]="termoPesquisa"
              placeholder="Ex: Supino, Esteira..."
              class="flex-1 bg-gray-50 dark:bg-ultra-dark text-gray-900 dark:text-white px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 focus:outline-none focus:border-ultra-purple"
            />
            <select
              [(ngModel)]="grupoSelecionado"
              class="bg-gray-50 dark:bg-ultra-dark text-gray-900 dark:text-white px-2 py-2 rounded-lg border border-gray-300 dark:border-gray-700 focus:outline-none focus:border-ultra-purple"
            >
              <option value="Todos">Todos os Grupos</option>
              @for (grupo of gruposMusculares; track grupo) {
                <option [value]="grupo">{{ grupo }}</option>
              }
            </select>
          </div>

          <!-- Lista Scrollável -->
          <div class="flex-1 overflow-y-auto p-4 space-y-2">
            @for (ex of exerciciosFiltrados; track ex.id) {
              <button
                type="button"
                (click)="aoSelecionar(ex)"
                class="w-full flex justify-between items-center p-4 bg-gray-50 dark:bg-ultra-dark border border-gray-200 dark:border-gray-800 rounded-xl hover:border-ultra-purple/50 transition text-left"
              >
                <span class="text-gray-900 dark:text-white font-medium">{{ ex.nome }}</span>
                <span class="text-xs font-semibold px-2 py-1 bg-gray-200 dark:bg-gray-800 text-ultra-orange rounded-full">
                  {{ ex.grupoMuscular }}
                </span>
              </button>
            } @empty {
              <p class="text-center text-gray-500 py-6">Nenhum exercício encontrado.</p>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class ExercicioBuscaModalComponent {
  @Input() aberto: boolean = false;
  @Input() catalogo: Exercicio[] = [];
  @Input() gruposMusculares: string[] = [];

  @Output() fechar = new EventEmitter<void>();
  @Output() selecionar = new EventEmitter<Exercicio>();

  termoPesquisa: string = '';
  grupoSelecionado: string = 'Todos';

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
    this.termoPesquisa = '';
    this.fechar.emit();
  }
}
