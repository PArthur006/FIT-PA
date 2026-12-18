import { describe, expect, it } from 'vitest';
import { ThemeService } from './theme.service';

class AuthServiceStub {
  estaLogado(): boolean {
    return false;
  }

  atualizarTema(): never {
    throw new Error('não deve ser chamado neste teste');
  }
}

describe('ThemeService', () => {
  it('persiste o tema escuro e atualiza o estado efetivo', () => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('dark'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    })) as typeof window.matchMedia;

    const service = new ThemeService('browser', new AuthServiceStub() as never);

    service.setTema('dark', false);

    expect(service.temaAtual).toBe('dark');
    expect(service.isEscuroAtivo).toBe(true);
    expect(localStorage.getItem('fitpa_theme_preference')).toBe('dark');
  });
});
