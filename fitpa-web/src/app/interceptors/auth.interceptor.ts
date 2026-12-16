import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, finalize, retry, switchMap, take, throwError, timeout, timer } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NetworkErrorService } from '../services/network-error.service';

const COLD_START_TIMEOUT_MS = 70_000;

let renovacaoEmAndamento = false;
const tokenRenovado$ = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const networkErrorService = inject(NetworkErrorService);
  const router = inject(Router);
  const token = authService.obterToken();

  const isAuthEndpoint =
    req.url.includes('/Auth/login') ||
    req.url.includes('/Auth/refresh') ||
    req.url.includes('/Auth/registrar');

  const authReq =
    token && !isAuthEndpoint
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
        } else if (error.status === 401 && !isAuthEndpoint) {
          const refreshToken = authService.obterRefreshToken();
          if (refreshToken) {
            if (!renovacaoEmAndamento) {
              renovacaoEmAndamento = true;
              tokenRenovado$.next(null);

              return authService.renovarToken(refreshToken).pipe(
                switchMap((res) => {
                  authService.salvarToken(res.token);
                  if (res.refreshToken) {
                    authService.salvarRefreshToken(res.refreshToken);
                  }
                  tokenRenovado$.next(res.token);
                  return next(
                    req.clone({
                      setHeaders: { Authorization: `Bearer ${res.token}` },
                    })
                  );
                }),
                catchError((refreshErr) => {
                  authService.sair();
                  router.navigate(['/login']);
                  return throwError(() => refreshErr);
                }),
                finalize(() => {
                  renovacaoEmAndamento = false;
                })
              );
            }

            return tokenRenovado$.pipe(
              filter((novoToken): novoToken is string => novoToken !== null),
              take(1),
              switchMap((novoToken) =>
                next(
                  req.clone({
                    setHeaders: { Authorization: `Bearer ${novoToken}` },
                  })
                )
              )
            );
          }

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
