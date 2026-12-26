import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID, computed, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FeedbackItem, FeedbackService, TipoFeedback } from '../../services/feedback.service';

@Component({
  selector: 'app-admin-feedbacks',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="max-w-3xl mx-auto p-4 lg:p-6 pb-12 space-y-5">
      <!-- Cabeçalho -->
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <a
            routerLink="/perfil"
            aria-label="Voltar para o Perfil"
            class="min-w-[44px] min-h-[44px] rounded-xl bg-surface-card border border-line-subtle text-ink-secondary hover:text-ink-primary flex items-center justify-center shrink-0 transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </a>
          <div class="min-w-0">
            <h1 class="text-2xl font-bold text-ink-primary truncate">Feedbacks Recebidos</h1>
            <p class="text-xs text-ink-secondary">Painel administrativo · {{ feedbacks().length }} registros</p>
          </div>
        </div>

        <button
          type="button"
          (click)="carregar()"
          [disabled]="carregando()"
          aria-label="Atualizar feedbacks"
          class="min-w-[44px] min-h-[44px] rounded-xl bg-surface-card border border-line-subtle text-ink-secondary hover:text-ink-primary flex items-center justify-center shrink-0 transition disabled:opacity-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            [class.animate-spin]="carregando()"
            class="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      @if (erro()) {
        <div class="p-3.5 bg-red-500/10 border border-red-500/40 text-red-600 dark:text-red-400 rounded-xl text-xs">
          {{ erro() }}
        </div>
      }

      <!-- Filtros -->
      <div class="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
        @for (filtro of filtros; track filtro) {
          <button
            type="button"
            (click)="filtroAtivo.set(filtro)"
            [ngClass]="
              filtroAtivo() === filtro
                ? 'bg-accent-purple-solid text-white border-accent-purple-solid'
                : 'bg-surface-card text-ink-secondary border-line-subtle'
            "
            class="min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition shrink-0"
          >
            {{ filtro }}
          </button>
        }
      </div>

      <!-- Barra de Desfazer Exclusão -->
      @if (undoPendente(); as undo) {
        <div class="p-3.5 rounded-xl bg-surface-card border border-accent-purple/40 flex items-center justify-between gap-3 animate-expand-in">
          <span class="text-xs font-medium text-ink-primary truncate">
            Feedback de <strong>{{ undo.item.autorNome }}</strong> excluído.
          </span>
          <button
            type="button"
            (click)="desfazerExclusao()"
            class="min-h-[36px] text-xs font-extrabold uppercase text-emerald-600 dark:text-ultra-green px-3 rounded-lg bg-ultra-green/10 shrink-0"
          >
            Desfazer
          </button>
        </div>
      }

      <!-- Lista -->
      @if (carregando()) {
        <div class="space-y-3">
          @for (s of [1, 2, 3]; track s) {
            <div class="h-24 bg-surface-card border border-line-subtle rounded-2xl animate-pulse"></div>
          }
        </div>
      } @else if (feedbacksFiltrados().length === 0) {
        <div class="p-8 rounded-2xl bg-surface-card border border-dashed border-line-subtle text-center">
          <p class="text-sm text-ink-secondary">Nenhum feedback nesta categoria.</p>
        </div>
      } @else {
        <div class="space-y-3">
          @for (fb of feedbacksFiltrados(); track fb.id) {
            <div class="p-4 rounded-2xl bg-surface-card border border-line-subtle space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span
                    [ngClass]="
                      fb.tipo === 'Erro'
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                        : fb.tipo === 'Melhoria'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : 'bg-ultra-green/15 text-emerald-700 dark:text-ultra-green border-ultra-green/30'
                    "
                    class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border"
                  >
                    {{ fb.tipo }}
                  </span>
                  @if (fb.rotaOrigem) {
                    <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                      {{ fb.rotaOrigem }}
                    </span>
                  }
                  <span class="text-[11px] text-ink-secondary">
                    {{ fb.criadoEmUtc | date: 'dd/MM/yyyy HH:mm' }}
                  </span>
                </div>

                <button
                  type="button"
                  (click)="excluir(fb)"
                  aria-label="Excluir feedback"
                  title="Excluir feedback"
                  class="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl text-ink-secondary hover:text-red-500 flex items-center justify-center transition shrink-0"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>

              <p class="text-sm text-ink-primary whitespace-pre-line break-words leading-relaxed">
                {{ fb.mensagem }}
              </p>

              <p class="text-[11px] text-ink-secondary">
                Por <strong class="text-ink-primary">{{ fb.autorNome }}</strong>
                @if (fb.autorEmail) {
                  <span> ({{ fb.autorEmail }})</span>
                }
              </p>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class AdminFeedbacksComponent implements OnInit, OnDestroy {
  readonly filtros: readonly ('Todos' | TipoFeedback)[] = ['Todos', 'Erro', 'Melhoria', 'Elogio'];
  readonly filtroAtivo = signal<'Todos' | TipoFeedback>('Todos');
  readonly feedbacks = signal<FeedbackItem[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly undoPendente = signal<{ item: FeedbackItem; index: number } | null>(null);

  readonly feedbacksFiltrados = computed(() => {
    const f = this.filtroAtivo();
    const lista = this.feedbacks();
    return f === 'Todos' ? lista : lista.filter((x) => x.tipo === f);
  });

  private undoTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly isBrowser: boolean;

  constructor(
    private feedbackService: FeedbackService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.carregar();
    }
  }

  ngOnDestroy(): void {
    this.efetivarExclusaoPendente();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set('');
    this.feedbackService.listarTodosAdmin().subscribe({
      next: (lista) => {
        this.feedbacks.set(lista ?? []);
        this.carregando.set(false);
      },
      error: (err) => {
        console.error('Erro ao listar feedbacks admin:', err);
        this.erro.set('Não foi possível carregar os feedbacks.');
        this.carregando.set(false);
      },
    });
  }

  excluir(item: FeedbackItem): void {
    this.efetivarExclusaoPendente();
    const atual = [...this.feedbacks()];
    const index = atual.findIndex((f) => f.id === item.id);
    if (index === -1) return;

    atual.splice(index, 1);
    this.feedbacks.set(atual);
    this.undoPendente.set({ item, index });

    this.undoTimer = setTimeout(() => {
      this.efetivarExclusaoPendente();
    }, 5000);
  }

  desfazerExclusao(): void {
    const pendente = this.undoPendente();
    if (!pendente) return;
    if (this.undoTimer) {
      clearTimeout(this.undoTimer);
      this.undoTimer = null;
    }
    const atual = [...this.feedbacks()];
    atual.splice(Math.min(pendente.index, atual.length), 0, pendente.item);
    this.feedbacks.set(atual);
    this.undoPendente.set(null);
  }

  private efetivarExclusaoPendente(): void {
    if (this.undoTimer) {
      clearTimeout(this.undoTimer);
      this.undoTimer = null;
    }
    const pendente = this.undoPendente();
    if (!pendente) return;
    this.undoPendente.set(null);

    this.feedbackService.deletarAdmin(pendente.item.id).subscribe({
      error: (err: unknown) => {
        console.error('Erro ao excluir feedback:', err);
        this.erro.set('Erro ao excluir feedback.');
        this.carregar();
      },
    });
  }
}
