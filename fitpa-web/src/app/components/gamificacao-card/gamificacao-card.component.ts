import {
  Component,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Subscription, finalize } from 'rxjs';
import { GamificacaoResumo, GamificacaoService } from '../../services/gamificacao.service';
import { PtBrNumberPipe } from '../../core/format-utils';
import { AppIconComponent } from '../../shared/components/app-icon/app-icon.component';

@Component({
  selector: 'app-gamificacao-card',
  standalone: true,
  imports: [CommonModule, PtBrNumberPipe, AppIconComponent],
  template: `
    @if (modo() === 'sheet') {
      @if (aberto()) {
        <div
          class="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
          (click)="fechar.emit()"
        >
          <div
            class="bg-surface-card w-full sm:max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-2xl border border-line-subtle shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] animate-sheet-up"
            (click)="$event.stopPropagation()"
          >
            <div class="px-5 pt-4 pb-3 border-b border-line-subtle flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 class="text-base font-bold text-ink-primary">Sequência &amp; Créditos</h3>
                <p class="text-xs text-ink-secondary">Proteja sua consistência semanal</p>
              </div>
              <button
                type="button"
                (click)="fechar.emit()"
                aria-label="Fechar"
                class="min-w-[44px] min-h-[44px] rounded-full bg-surface-elevated border border-line-subtle text-ink-secondary hover:text-ink-primary flex items-center justify-center transition"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <!-- flex-auto min-h-0 evita colapso para 0px dentro de container max-h sem height explícito -->
            <div class="flex-auto min-h-0 overflow-y-auto p-5 space-y-4">
              <ng-container *ngTemplateOutlet="conteudoPrincipal"></ng-container>
            </div>
          </div>
        </div>
      }
    } @else {
      <div class="bg-surface-card border border-line-subtle rounded-2xl p-5 space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-ink-primary">Sequência &amp; Créditos</h2>
            <p class="text-xs text-ink-secondary mt-0.5">
              Treine, bata sua meta semanal e acumule créditos para proteger sua sequência.
            </p>
          </div>
          @if (resumo(); as r) {
            <span class="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-full bg-accent-purple/15 text-purple-600 dark:text-purple-400 border border-accent-purple/30 shrink-0 font-mono tabular-nums">
              <app-icon name="zap" [size]="14" class="text-purple-600 dark:text-purple-400" />
              <span>{{ r.saldoCreditos | ptBrNumber: 0 : 0 }}</span>
            </span>
          }
        </div>
        <ng-container *ngTemplateOutlet="conteudoPrincipal"></ng-container>
      </div>
    }

    <ng-template #conteudoPrincipal>
      @if (carregando() && !resumo()) {
        <div class="space-y-3 animate-pulse">
          <div class="h-16 bg-surface-elevated rounded-xl"></div>
          <div class="h-24 bg-surface-elevated rounded-xl"></div>
        </div>
      } @else if (resumo(); as r) {
        <!-- Banner positivo quando o protetor salvou a semana passada -->
        @if (r.protetorUsadoNaUltimaSemana) {
          <div class="p-3.5 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-800 dark:text-cyan-300 text-xs font-semibold flex items-center gap-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 4.5-3 8.2-7 9-4-.8-7-4.5-7-9V7l7-4z" />
            </svg>
            <span>Seu Protetor de Sequência salvou sua semana passada!</span>
          </div>
        }

        @if (mensagemSucesso()) {
          <div class="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            {{ mensagemSucesso() }}
          </div>
        }

        @if (mensagemErro()) {
          <div class="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-600 dark:text-red-400 text-xs font-semibold">
            {{ mensagemErro() }}
          </div>
        }

        <!-- Saldo de Créditos + Progresso até o próximo Protetor -->
        <div class="rounded-xl bg-surface-elevated p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wider text-ink-secondary">Saldo de créditos</span>
            <span class="text-lg font-extrabold text-accent-purple font-mono tabular-nums">
              {{ r.saldoCreditos | ptBrNumber: 0 : 0 }}
              <span class="text-xs font-sans font-semibold text-ink-secondary">/ {{ r.custoProtetor }}</span>
            </span>
          </div>
          <div class="w-full h-2 rounded-full bg-surface-card overflow-hidden">
            <div
              class="h-full rounded-full bg-accent-purple-solid transition-all duration-500"
              [style.width.%]="percentualProximoProtetor()"
            ></div>
          </div>
          <p class="text-[11px] text-ink-secondary">
            +20 por treino · +10 por novo PR (até 2/dia) · +40 ao bater a meta semanal.
          </p>
        </div>

        <!-- Estoque de Protetores de Sequência -->
        <div class="rounded-xl bg-surface-elevated p-4 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 4.5-3 8.2-7 9-4-.8-7-4.5-7-9V7l7-4z" />
                </svg>
              </div>
              <div class="min-w-0">
                <p class="text-sm font-bold text-ink-primary">Protetores de Sequência</p>
                <p class="text-xs text-ink-secondary">
                  Estoque atual: <strong class="text-ink-primary">{{ r.protetoresSequencia }} / {{ r.maxProtetores }}</strong>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              @for (slot of slotsProtetor(); track $index) {
                <span
                  [ngClass]="
                    slot
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                      : 'bg-surface-card border-line-subtle text-ink-secondary/40'
                  "
                  class="w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-bold"
                >
                  <app-icon name="shield" [size]="15" />
                </span>
              }
            </div>
          </div>

          <p class="text-xs text-ink-secondary leading-relaxed">
            Se uma semana fechar abaixo da sua meta, 1 protetor é ativado automaticamente para manter sua sequência de semanas intacta.
          </p>

          <button
            type="button"
            (click)="resgatarProtetor()"
            [disabled]="!podeComprar() || comprando()"
            class="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-accent-purple-solid text-white font-bold text-xs hover:brightness-110 disabled:opacity-50 transition"
          >
            @if (comprando()) {
              Resgatando protetor...
            } @else {
              Resgatar Protetor ({{ r.custoProtetor }} créditos)
            }
          </button>

          @if (motivoBloqueioCompra(); as motivo) {
            <p class="text-[11px] text-ink-secondary text-center">{{ motivo }}</p>
          }
        </div>

        <!-- Atividade Recente -->
        @if (r.ultimasTransacoes.length > 0) {
          <div class="space-y-2">
            <h4 class="text-xs font-bold uppercase tracking-wider text-ink-secondary">Atividade Recente</h4>
            <div class="divide-y divide-line-subtle rounded-xl bg-surface-elevated border border-line-subtle overflow-hidden">
              @for (tx of r.ultimasTransacoes; track tx.id) {
                <div class="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div class="min-w-0">
                    <p class="font-semibold text-ink-primary truncate">{{ tx.descricao }}</p>
                    <p class="text-[11px] text-ink-secondary">{{ tx.criadoEmUtc | date: 'dd/MM/yyyy · HH:mm' }}</p>
                  </div>
                  <span
                    class="font-mono tabular-nums font-bold shrink-0"
                    [ngClass]="
                      tx.quantidade > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : tx.quantidade < 0
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-cyan-700 dark:text-cyan-400'
                    "
                  >
                    @if (tx.quantidade > 0) {
                      +{{ tx.quantidade }}
                    } @else if (tx.quantidade < 0) {
                      {{ tx.quantidade }}
                    } @else {
                      <span class="inline-flex items-center gap-1">
                        <app-icon name="shield" [size]="13" class="text-cyan-600 dark:text-cyan-400" />
                        <span>Usado</span>
                      </span>
                    }
                  </span>
                </div>
              }
            </div>
          </div>
        }
      } @else {
        <!-- Estado de fallback/erro caso a API ainda não tenha respondido -->
        <div class="rounded-xl bg-surface-elevated border border-line-subtle p-5 text-center space-y-3">
          <p class="text-sm font-semibold text-ink-primary">
            {{ erroCarregamento() || 'Não foi possível carregar seus créditos agora.' }}
          </p>
          <p class="text-xs text-ink-secondary">
            Verifique sua conexão ou tente atualizar em instantes.
          </p>
          <button
            type="button"
            (click)="carregar()"
            class="min-h-[44px] px-4 py-2 rounded-xl bg-accent-purple-solid text-white text-xs font-bold hover:brightness-110 transition"
          >
            Tentar novamente
          </button>
        </div>
      }
    </ng-template>
  `,
})
export class GamificacaoCardComponent implements OnInit, OnDestroy {
  readonly modo = input<'card' | 'sheet'>('card');
  readonly aberto = input<boolean>(false);
  readonly resumoInicial = input<GamificacaoResumo | null>(null);
  readonly fechar = output<void>();
  readonly atualizado = output<GamificacaoResumo>();

  private readonly resumoLocal = signal<GamificacaoResumo | null>(null);
  readonly resumo = computed<GamificacaoResumo | null>(() => this.resumoLocal() ?? this.resumoInicial());

  readonly carregando = signal(false);
  readonly erroCarregamento = signal('');
  readonly comprando = signal(false);
  readonly mensagemSucesso = signal('');
  readonly mensagemErro = signal('');

  readonly percentualProximoProtetor = computed(() => {
    const r = this.resumo();
    if (!r || r.custoProtetor <= 0) return 0;
    return Math.min(100, Math.round((r.saldoCreditos / r.custoProtetor) * 100));
  });

  readonly slotsProtetor = computed<boolean[]>(() => {
    const r = this.resumo();
    const max = r?.maxProtetores ?? 2;
    const atual = r?.protetoresSequencia ?? 0;
    return Array.from({ length: max }, (_, idx) => idx < atual);
  });

  readonly podeComprar = computed(() => {
    const r = this.resumo();
    if (!r) return false;
    return r.protetoresSequencia < r.maxProtetores && r.saldoCreditos >= r.custoProtetor;
  });

  readonly motivoBloqueioCompra = computed<string | null>(() => {
    const r = this.resumo();
    if (!r) return null;
    if (r.protetoresSequencia >= r.maxProtetores) {
      return `Estoque completo (${r.maxProtetores}/${r.maxProtetores} protetores).`;
    }
    if (r.saldoCreditos < r.custoProtetor) {
      const faltam = r.custoProtetor - r.saldoCreditos;
      return `Faltam ${faltam} créditos para o próximo protetor.`;
    }
    return null;
  });

  private readonly isBrowser: boolean;
  private estavaAberto = false;
  private requisicaoEmAndamento = false;
  private resumoSub: Subscription | null = null;

  constructor(
    private gamificacaoService: GamificacaoService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    // Rastreia APENAS modo() e aberto(), disparando carregar() fora do contexto reativo (untracked)
    // somente na transição fechado -> aberto para impedir qualquer loop de requisições.
    effect(() => {
      const modoAtual = this.modo();
      const estaAberto = this.aberto();

      if (modoAtual !== 'sheet') return;

      if (estaAberto && !this.estavaAberto) {
        this.estavaAberto = true;
        if (this.isBrowser) {
          untracked(() => this.carregar());
        }
      } else if (!estaAberto) {
        this.estavaAberto = false;
      }
    });
  }

  ngOnInit(): void {
    if (this.isBrowser && this.modo() === 'card') {
      this.carregar();
    }
  }

  ngOnDestroy(): void {
    this.resumoSub?.unsubscribe();
    this.resumoSub = null;
  }

  carregar(): void {
    if (this.requisicaoEmAndamento) return;
    this.requisicaoEmAndamento = true;
    this.carregando.set(true);
    this.erroCarregamento.set('');

    this.resumoSub?.unsubscribe();
    this.resumoSub = this.gamificacaoService
      .obterResumo()
      .pipe(
        finalize(() => {
          this.requisicaoEmAndamento = false;
          this.carregando.set(false);
        })
      )
      .subscribe({
        next: (dados) => {
          this.resumoLocal.set(dados);
          this.atualizado.emit(dados);
        },
        error: (err) => {
          this.erroCarregamento.set(
            err?.error?.mensagem || 'Não foi possível carregar sua sequência e créditos.'
          );
        },
      });
  }

  resgatarProtetor(): void {
    if (!this.podeComprar() || this.comprando()) return;
    this.comprando.set(true);
    this.mensagemSucesso.set('');
    this.mensagemErro.set('');

    this.gamificacaoService.comprarProtetor().subscribe({
      next: (res) => {
        this.comprando.set(false);
        this.mensagemSucesso.set(res.mensagem || 'Protetor de Sequência resgatado!');
        this.carregar();
      },
      error: (err) => {
        this.comprando.set(false);
        this.mensagemErro.set(
          err?.error?.mensagem || 'Não foi possível resgatar o protetor agora.'
        );
      },
    });
  }
}
