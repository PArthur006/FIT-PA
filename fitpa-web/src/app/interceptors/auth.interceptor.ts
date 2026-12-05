import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth/auth.service';
import { NetworkErrorService } from '../services/network-error.service';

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

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0 || error.status >= 500) {
        networkErrorService.notificarErro(
          'Falha ao conectar com o servidor. Verifique sua rede e tente novamente.'
        );
      } else if (error.status === 401 && !req.url.includes('/Auth/login')) {
        authService.sair();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
