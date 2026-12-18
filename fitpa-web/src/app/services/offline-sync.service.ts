import { Injectable, Inject, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { TreinoService, TreinoCreateDto } from './treino.service';
import { PesagemService } from './pesagem.service';

export type OfflineOperation =
  | { id: string; tipo: 'treino_create'; payload: TreinoCreateDto; criadoEm: string }
  | {
      id: string;
      tipo: 'treino_update';
      treinoId: number;
      payload: TreinoCreateDto;
      criadoEm: string;
    }
  | {
      id: string;
      tipo: 'pesagem_create';
      payload: { operationId: string; data: string; peso: number };
      criadoEm: string;
    };

@Injectable({
  providedIn: 'root',
})
export class OfflineSyncService {
  private readonly CHAVE_FILA = 'fitpa_offline_sync_queue';
  private isBrowser: boolean;

  readonly pendentesCount = signal<number>(0);
  readonly sincronizando = signal<boolean>(false);
  readonly offline = signal<boolean>(false);

  constructor(
    private treinoService: TreinoService,
    private pesagemService: PesagemService,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      this.offline.set(!navigator.onLine);
      this.atualizarContador();

      window.addEventListener('online', () => {
        this.offline.set(false);
        this.sincronizarAgora();
      });

      window.addEventListener('offline', () => {
        this.offline.set(true);
      });

      if (navigator.onLine && this.pendentesCount() > 0) {
        this.sincronizarAgora();
      }
    }
  }

  enfileirarTreino(payload: TreinoCreateDto, treinoIdParaAtualizar?: number | null): void {
    payload.operationId ??= `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const fila = this.lerFila();
    const item: OfflineOperation = treinoIdParaAtualizar
      ? {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          tipo: 'treino_update',
          treinoId: treinoIdParaAtualizar,
          payload,
          criadoEm: new Date().toISOString(),
        }
      : {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          tipo: 'treino_create',
          payload,
          criadoEm: new Date().toISOString(),
        };

    fila.push(item);
    this.salvarFila(fila);
  }

  enfileirarPesagem(data: string, peso: number): void {
    const fila = this.lerFila();
    fila.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: 'pesagem_create',
      payload: {
        operationId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        data,
        peso,
      },
      criadoEm: new Date().toISOString(),
    });
    this.salvarFila(fila);
  }

  async sincronizarAgora(): Promise<number> {
    if (!this.isBrowser || this.sincronizando() || !navigator.onLine) {
      return 0;
    }

    const fila = this.lerFila();
    if (fila.length === 0) return 0;

    this.sincronizando.set(true);
    let sincronizados = 0;
    const restantes: OfflineOperation[] = [];

    for (const op of fila) {
      try {
        if (op.tipo === 'treino_create') {
          await firstValueFrom(this.treinoService.registrarTreino(op.payload));
        } else if (op.tipo === 'treino_update') {
          await firstValueFrom(this.treinoService.atualizarTreino(op.treinoId, op.payload));
        } else if (op.tipo === 'pesagem_create') {
          await firstValueFrom(this.pesagemService.registrarPesagem(op.payload));
        }
        sincronizados++;
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status ?? 0;
        // Se for erro de rede (0 ou 5xx), mantém na fila para nova tentativa; se 4xx, descarta para não travar a fila
        if (status === 0 || status >= 500) {
          restantes.push(op);
        }
      }
    }

    this.salvarFila(restantes);
    this.sincronizando.set(false);
    return sincronizados;
  }

  limparFila(): void {
    this.salvarFila([]);
  }

  private lerFila(): OfflineOperation[] {
    if (!this.isBrowser) return [];
    try {
      const raw = localStorage.getItem(this.CHAVE_FILA);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private salvarFila(fila: OfflineOperation[]): void {
    if (!this.isBrowser) return;
    try {
      if (fila.length === 0) {
        localStorage.removeItem(this.CHAVE_FILA);
      } else {
        localStorage.setItem(this.CHAVE_FILA, JSON.stringify(fila));
      }
    } catch (err) {
      console.error('Erro ao persistir fila offline:', err);
    }
    this.pendentesCount.set(fila.length);
  }

  private atualizarContador(): void {
    this.pendentesCount.set(this.lerFila().length);
  }
}
