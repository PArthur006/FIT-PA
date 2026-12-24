import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  BehaviorSubject,
  catchError,
  filter,
  finalize,
  retry,
  switchMap,
  take,
  throwError,
  timeout,
  timer,
} from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NetworkErrorService } from '../services/network-error.service';

const COLD_START_TIMEOUT_MS = 70_000;

type RefreshState =
  | { status: 'pending' }
  | { status: 'ok'; token: string }
  | { status: 'failed'; error: unknown };

let renovacaoEmAndamento = false;
const refreshState$ = new BehaviorSubject<RefreshState>({ status: 'pending' });

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const networkErrorService = inject(NetworkErrorService);
  const router = inject(Router);
  const token = authService.obterToken();

  const isPublicAuthEndpoint =
    req.url.includes('/Auth/login') ||
    req.url.includes('/Auth/refresh') ||
    req.url.includes('/Auth/registrar');

  const isLogoutEndpoint = req.url.includes('/Auth/logout');

  const authReq =
    token && !isPublicAuthEndpoint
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
        } else if (error.status === 401 && !isPublicAuthEndpoint && !isLogoutEndpoint) {
          const refreshToken = authService.obterRefreshToken();
          if (refreshToken) {
            if (!renovacaoEmAndamento) {
              renovacaoEmAndamento = true;
              refreshState$.next({ status: 'pending' });

              return authService.renovarToken(refreshToken).pipe(
                switchMap((res) => {
                  authService.salvarToken(res.token);
                  if (res.refreshToken) {
                    authService.salvarRefreshToken(res.refreshToken);
                  }
                  refreshState$.next({ status: 'ok', token: res.token });
                  return next(
                    req.clone({
                      setHeaders: { Authorization: `Bearer ${res.token}` },
                    })
                  );
                }),
                catchError((refreshErr) => {
                  // Libera imediatamente todas as requisições paralelas aguardando o refresh (evita deadlock)
                  refreshState$.next({ status: 'failed', error: refreshErr });
                  authService.sair(false);
                  router.navigate(['/login']);
                  return throwError(() => refreshErr);
                }),
                finalize(() => {
                  renovacaoEmAndamento = false;
                })
              );
            }

            return refreshState$.pipe(
              filter((state) => state.status !== 'pending'),
              take(1),
              switchMap((state) => {
                if (state.status === 'failed') {
                  return throwError(() => state.error);
                }
                return next(
                  req.clone({
                    setHeaders: { Authorization: `Bearer ${state.token}` },
                  })
                );
              })
            );
          }

          authService.sair(false);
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
