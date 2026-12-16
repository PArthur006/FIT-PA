import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, retry, throwError, timeout, timer } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NetworkErrorService } from '../services/network-error.service';

const COLD_START_TIMEOUT_MS = 70_000;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const networkErrorService = inject(NetworkErrorService);
  const router = inject(Router);
  const token = authService.obterToken();

  /*
   * Authorization
   * Adiciona o token JWT ao header quando o usuário está autenticado.
   */
  const authReq = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      })
    : req;

  const isIdempotentGet = req.method.toUpperCase() === 'GET';

  return next(authReq).pipe(
    timeout(COLD_START_TIMEOUT_MS),
    retry({
      count: isIdempotentGet ? 2 : 0,
      delay: (error: unknown, retryCount: number) => {
        const isTransient =
          error instanceof HttpErrorResponse &&
          (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504);

        if (!isTransient) {
          return throwError(() => error);
        }

        // Aguarda o Render acordar do modo hibernação (Cold Start)
        return timer(retryCount * 3000);
      },
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 0 || error.status >= 500) {
          networkErrorService.notificarErro(
            'Falha ao conectar com o servidor. Se a API estiver iniciando, aguarde alguns segundos e tente novamente.'
          );
        } else if (error.status === 429) {
          const msgRateLimit =
            (typeof error.error === 'object' && error.error?.mensagem) ||
            'Muitas requisições em sequência. Aguarde um minuto e tente novamente.';
          networkErrorService.notificarErro(msgRateLimit);
        } else if (error.status === 401 && !req.url.includes('/Auth/login')) {
          authService.sair();
          router.navigate(['/login']);
        }
      } else {
        networkErrorService.notificarErro(
          'Tempo limite excedido ao conectar com o servidor. Tente novamente em instantes.'
        );
      }

      return throwError(() => error);
    })
  );
};
