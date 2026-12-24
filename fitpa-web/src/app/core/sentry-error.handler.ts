import { ErrorHandler, Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';
import { APP_VERSION } from './app-version';

/**
 * ErrorHandler global para telemetria técnica via Sentry.
 * Carrega @sentry/browser sob demanda (lazy import) para não impactar o bundle inicial (< 500 kB)
 * e mantém erros técnicos 100% separados da tabela de Feedbacks humanos.
 */
@Injectable()
export class SentryErrorHandler implements ErrorHandler {
  private readonly isBrowser: boolean;
  private sentryInitPromise: Promise<typeof import('@sentry/browser') | null> | null = null;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  handleError(error: unknown): void {
    console.error('[FIT-PA Runtime Error]', error);

    if (!this.isBrowser || !environment.sentryDsn) {
      return;
    }

    const erroOriginal =
      error && typeof error === 'object' && 'rejection' in error
        ? (error as { rejection: unknown }).rejection
        : error;

    void this.capturarNoSentry(erroOriginal);
  }

  private async capturarNoSentry(error: unknown): Promise<void> {
    try {
      const sentry = await this.obterSentryInicializado();
      if (!sentry) return;

      sentry.captureException(error, {
        tags: {
          app_version: APP_VERSION,
          route: typeof window !== 'undefined' ? window.location.pathname : 'unknown',
        },
      });
    } catch {
      // Falha na telemetria nunca deve quebrar a aplicação
    }
  }

  private obterSentryInicializado(): Promise<typeof import('@sentry/browser') | null> {
    if (!this.sentryInitPromise) {
      this.sentryInitPromise = import('@sentry/browser')
        .then((Sentry) => {
          Sentry.init({
            dsn: environment.sentryDsn,
            release: `fitpa-web@${APP_VERSION}`,
            environment: environment.production ? 'production' : 'development',
          });
          return Sentry;
        })
        .catch(() => null);
    }
    return this.sentryInitPromise;
  }
}
