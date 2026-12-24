import { describe, it, expect, beforeEach } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';

function criarJwtFake(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.assinatura-fake`;
}

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    service = new AuthService({} as HttpClient, 'browser');
  });

  it('valida JWT ativo e extrai claims corretamente', () => {
    const expFuturo = Math.floor(Date.now() / 1000) + 3600;
    const jwt = criarJwtFake({
      nameid: '42',
      unique_name: 'Arthur',
      email: 'arthur@fitpa.dev',
      username: 'arthur',
      exp: expFuturo,
    });

    service.salvarToken(jwt);
    expect(service.isTokenValido()).toBe(true);

    const claims = service.obterDadosDoToken();
    expect(claims).toEqual({
      id: 42,
      nome: 'Arthur',
      username: 'arthur',
      email: 'arthur@fitpa.dev',
      isAdmin: false,
    });
  });

  it('rejeita JWT expirado quando não há refresh token salvo', () => {
    const expPassado = Math.floor(Date.now() / 1000) - 60;
    service.salvarToken(criarJwtFake({ nameid: '1', exp: expPassado }));

    expect(service.isTokenValido()).toBe(false);
    expect(service.obterToken()).toBeNull();
  });

  it('mantém sessão válida quando JWT expirou mas existe refresh token para rotação', () => {
    const expPassado = Math.floor(Date.now() / 1000) - 60;
    service.salvarToken(criarJwtFake({ nameid: '1', exp: expPassado }));
    service.salvarRefreshToken('refresh-token-valido');

    expect(service.isTokenValido()).toBe(true);
  });
});
