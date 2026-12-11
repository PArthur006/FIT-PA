import { Injectable, Inject, PLATFORM_ID, ApplicationRef, Optional, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { first } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class PwaUpdateService {
  private readonly INTERVALO_CHECAGEM_MS = 30 * 60 * 1000; // 30 minutos
  private isBrowser: boolean;
  private inicializado = false;

  readonly atualizando = signal(false);

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    private appRef: ApplicationRef,
    @Optional() private swUpdate: SwUpdate | null
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
    this.inicializar();
  }

  private inicializar(): void {
    if (this.inicializado || !this.isBrowser || !this.swUpdate || !this.swUpdate.isEnabled) {
      return;
    }
    this.inicializado = true;

    // 1. Detecta novas versões baixadas pelo Service Worker e força atualização imediata
    this.swUpdate.versionUpdates.subscribe((event: VersionEvent) => {
      if (event.type === 'VERSION_READY') {
        this.aplicarAtualizacaoERecarregar();
      } else if (event.type === 'VERSION_INSTALLATION_FAILED') {
        console.error('[PWA] Falha ao instalar nova versão:', event.error);
      }
    });

    // 2. Recuperação automática se o cache do Service Worker ficar em estado irrecuperável
    this.swUpdate.unrecoverable.subscribe((event) => {
      console.error('[PWA] Estado irrecuperável detectado:', event.reason);
      this.atualizando.set(true);
      window.location.reload();
    });

    // 3. Checa atualizações assim que o app estabilizar + intervalo periódico
    this.appRef.isStable.pipe(first((estavel) => estavel)).subscribe(() => {
      this.verificarAtualizacao();
      setInterval(() => this.verificarAtualizacao(), this.INTERVALO_CHECAGEM_MS);
    });

    // 4. Checa atualizações sempre que o usuário voltar para o PWA no celular
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.verificarAtualizacao();
      }
    });
  }

  verificarAtualizacao(): void {
    if (!this.isBrowser || !this.swUpdate || !this.swUpdate.isEnabled) return;

    this.swUpdate.checkForUpdate().catch((err) => {
      console.warn('[PWA] Não foi possível verificar atualização agora:', err);
    });
  }

  private async aplicarAtualizacaoERecarregar(): Promise<void> {
    if (!this.swUpdate) return;

    this.atualizando.set(true);
    try {
      await this.swUpdate.activateUpdate();
    } catch (err) {
      console.warn('[PWA] Erro ao ativar atualização antes do reload:', err);
    } finally {
      window.location.reload();
    }
  }
}
