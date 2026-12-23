import { Injectable, Inject, PLATFORM_ID, Optional, signal, computed } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SwUpdate, VersionEvent } from '@angular/service-worker';

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'installing'
  | 'up-to-date'
  | 'error';

export interface VerificarAtualizacaoOpcoes {
  mostrarTela?: boolean;
  timeoutTelaMs?: number;
  exibirConfirmacaoAtualizado?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class PwaUpdateService {
  private readonly CHAVE_ULTIMA_TELA_CHECAGEM = 'fitpa_pwa_last_splash_check';
  private readonly COOLDOWN_TELA_CHECAGEM_MS = 12 * 60 * 60 * 1000; // 12 horas
  private readonly INTERVALO_CHECAGEM_MS = 10 * 60 * 1000; // 10 minutos
  private readonly DEBOUNCE_VISIBILIDADE_MS = 60 * 1000; // 1 minuto

  private isBrowser: boolean;
  private inicializado = false;
  private checandoAgora = false;
  private ultimaChecagemTimestamp = 0;
  private fecharOverlayTimeout: ReturnType<typeof setTimeout> | null = null;

  readonly status = signal<PwaUpdateStatus>('idle');
  readonly exibirTelaAtualizacao = signal(false);
  readonly mensagemStatus = signal('');
  readonly subtituloStatus = signal('');
  readonly ultimaVerificacao = signal<Date | null>(null);

  readonly atualizando = computed(
    () => this.status() === 'downloading' || this.status() === 'installing'
  );

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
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

    // 1. Escuta todos os eventos de ciclo de vida do Service Worker
    this.swUpdate.versionUpdates.subscribe((event: VersionEvent) => {
      if (event.type === 'VERSION_DETECTED') {
        this.limparTimerFechamento();
        this.status.set('downloading');
        this.mensagemStatus.set('Nova versão encontrada!');
        this.subtituloStatus.set('Baixando arquivos da atualização...');
        this.exibirTelaAtualizacao.set(true);
      } else if (event.type === 'VERSION_READY') {
        this.aplicarAtualizacaoERecarregar();
      } else if (event.type === 'VERSION_INSTALLATION_FAILED') {
        console.error('[PWA] Falha ao instalar nova versão:', event.error);
        this.status.set('error');
        this.mensagemStatus.set('Não foi possível aplicar a atualização.');
        this.subtituloStatus.set('Tentaremos novamente em breve.');
        this.agendarFechamentoTela(2500);
      }
    });

    // 2. Recuperação automática se o cache do Service Worker ficar em estado irrecuperável
    this.swUpdate.unrecoverable.subscribe((event) => {
      console.error('[PWA] Estado irrecuperável detectado:', event.reason);
      this.status.set('installing');
      this.mensagemStatus.set('Atualizando aplicativo...');
      this.subtituloStatus.set('Restaurando cache da versão mais recente.');
      this.exibirTelaAtualizacao.set(true);
      this.recarregarPagina();
    });

    // 3. Checagem imediata ao abrir o app (exibe tela apenas 1x a cada 12h; demais aberturas são silenciosas)
    const mostrarTelaInicial = this.deveExibirTelaNaAbertura();
    if (mostrarTelaInicial) {
      this.registrarTelaChecagemExibida();
    }

    void this.verificarAtualizacao({
      mostrarTela: mostrarTelaInicial,
      timeoutTelaMs: 2200,
      exibirConfirmacaoAtualizado: false,
    });

    // 4. Checagem periódica silenciosa em segundo plano
    setInterval(() => {
      void this.verificarAtualizacao({ mostrarTela: false });
    }, this.INTERVALO_CHECAGEM_MS);

    // 5. Checagem silenciosa ao voltar para o PWA no celular (com debounce de 1 min)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const agora = Date.now();
        if (agora - this.ultimaChecagemTimestamp >= this.DEBOUNCE_VISIBILIDADE_MS) {
          void this.verificarAtualizacao({ mostrarTela: false });
        }
      }
    });

    // 6. Checagem silenciosa quando a conexão voltar (ex: saindo de área sem sinal na academia)
    window.addEventListener('online', () => {
      void this.verificarAtualizacao({ mostrarTela: false });
    });
  }

  /**
   * Acionado manualmente pelo usuário na aba Perfil.
   * Sempre exibe a telinha de "Buscando atualizações" com feedback claro.
   */
  async verificarManualmente(): Promise<void> {
    if (!this.isBrowser) return;

    if (!this.swUpdate || !this.swUpdate.isEnabled) {
      this.limparTimerFechamento();
      this.status.set('up-to-date');
      this.mensagemStatus.set('Você está na versão atual');
      this.subtituloStatus.set('Atualizações automáticas ficam ativas no app instalado (PWA).');
      this.exibirTelaAtualizacao.set(true);
      this.agendarFechamentoTela(2200);
      return;
    }

    if (!navigator.onLine) {
      this.limparTimerFechamento();
      this.status.set('error');
      this.mensagemStatus.set('Sem conexão com a internet');
      this.subtituloStatus.set('Conecte-se para verificar se há novas versões.');
      this.exibirTelaAtualizacao.set(true);
      this.agendarFechamentoTela(2200);
      return;
    }

    this.registrarTelaChecagemExibida();
    await this.verificarAtualizacao({
      mostrarTela: true,
      timeoutTelaMs: 6000,
      exibirConfirmacaoAtualizado: true,
    });
  }

  /**
   * Permite ao usuário continuar usando o app enquanto a checagem segue em segundo plano.
   */
  continuarEmSegundoPlano(): void {
    if (this.status() === 'installing') return;
    this.limparTimerFechamento();
    this.exibirTelaAtualizacao.set(false);
  }

  async verificarAtualizacao(opcoes: VerificarAtualizacaoOpcoes = {}): Promise<boolean> {
    const {
      mostrarTela = false,
      timeoutTelaMs = 2500,
      exibirConfirmacaoAtualizado = false,
    } = opcoes;

    if (!this.isBrowser || !this.swUpdate || !this.swUpdate.isEnabled) return false;
    if (!navigator.onLine) return false;
    if (this.checandoAgora || this.atualizando()) return false;

    this.checandoAgora = true;
    this.ultimaChecagemTimestamp = Date.now();
    this.limparTimerFechamento();

    if (mostrarTela) {
      this.status.set('checking');
      this.mensagemStatus.set('Buscando atualizações...');
      this.subtituloStatus.set('Verificando se há uma nova versão do FIT-PA.');
      this.exibirTelaAtualizacao.set(true);
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    if (mostrarTela && timeoutTelaMs > 0) {
      timeoutHandle = setTimeout(() => {
        if (this.status() === 'checking') {
          this.exibirTelaAtualizacao.set(false);
          this.status.set('idle');
        }
      }, timeoutTelaMs);
    }

    try {
      // Força o navegador a checar se há um novo ngsw-worker.js antes do checkForUpdate()
      await this.atualizarRegistroServiceWorker();

      const encontrouAtualizacao = await this.swUpdate.checkForUpdate();
      this.ultimaVerificacao.set(new Date());

      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }

      if (encontrouAtualizacao) {
        // O evento VERSION_DETECTED / VERSION_READY assumirá o fluxo de download e reload
        if (this.status() === 'checking' || this.status() === 'idle') {
          this.status.set('downloading');
          this.mensagemStatus.set('Nova versão encontrada!');
          this.subtituloStatus.set('Baixando arquivos da atualização...');
          this.exibirTelaAtualizacao.set(true);
        }
        return true;
      }

      if (mostrarTela && this.status() === 'checking') {
        if (exibirConfirmacaoAtualizado) {
          this.status.set('up-to-date');
          this.mensagemStatus.set('FIT-PA já está atualizado!');
          this.subtituloStatus.set('Você já está usando a versão mais recente.');
          this.agendarFechamentoTela(1600);
        } else {
          this.status.set('idle');
          this.exibirTelaAtualizacao.set(false);
        }
      }

      return false;
    } catch (err) {
      console.warn('[PWA] Não foi possível verificar atualização agora:', err);
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }

      if (mostrarTela && this.status() === 'checking') {
        if (exibirConfirmacaoAtualizado) {
          this.status.set('error');
          this.mensagemStatus.set('Falha ao buscar atualizações');
          this.subtituloStatus.set('Tente novamente em alguns instantes.');
          this.agendarFechamentoTela(2000);
        } else {
          this.status.set('idle');
          this.exibirTelaAtualizacao.set(false);
        }
      }
      return false;
    } finally {
      this.checandoAgora = false;
    }
  }

  private deveExibirTelaNaAbertura(): boolean {
    if (!this.isBrowser || !navigator.onLine) return false;
    try {
      const ultimoRaw = localStorage.getItem(this.CHAVE_ULTIMA_TELA_CHECAGEM);
      if (!ultimoRaw) return true;
      const ultimoTs = Number(ultimoRaw);
      if (!Number.isFinite(ultimoTs)) return true;
      return Date.now() - ultimoTs >= this.COOLDOWN_TELA_CHECAGEM_MS;
    } catch {
      return false;
    }
  }

  private registrarTelaChecagemExibida(): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(this.CHAVE_ULTIMA_TELA_CHECAGEM, String(Date.now()));
    } catch {
      // Ignora erro de quota/privacidade no storage
    }
  }

  private async atualizarRegistroServiceWorker(): Promise<void> {
    if (!this.isBrowser || !('serviceWorker' in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    } catch {
      // Falha silenciosa: swUpdate.checkForUpdate() segue normalmente
    }
  }

  private async aplicarAtualizacaoERecarregar(): Promise<void> {
    if (!this.swUpdate) return;

    this.limparTimerFechamento();
    this.status.set('installing');
    this.mensagemStatus.set('Aplicando atualização...');
    this.subtituloStatus.set('Reiniciando o FIT-PA com as novidades.');
    this.exibirTelaAtualizacao.set(true);

    try {
      await this.swUpdate.activateUpdate();
    } catch (err) {
      console.warn('[PWA] Erro ao ativar atualização antes do reload:', err);
    } finally {
      this.recarregarPagina();
    }
  }

  protected recarregarPagina(): void {
    if (this.isBrowser) {
      window.location.reload();
    }
  }

  private agendarFechamentoTela(ms: number): void {
    this.limparTimerFechamento();
    this.fecharOverlayTimeout = setTimeout(() => {
      this.exibirTelaAtualizacao.set(false);
      this.status.set('idle');
    }, ms);
  }

  private limparTimerFechamento(): void {
    if (this.fecharOverlayTimeout) {
      clearTimeout(this.fecharOverlayTimeout);
      this.fecharOverlayTimeout = null;
    }
  }
}
