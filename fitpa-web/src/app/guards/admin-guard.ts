import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const dados = authService.obterDadosDoToken();
  if (dados?.isAdmin) {
    return true;
  }

  return router.createUrlTree(['/perfil']);
};
