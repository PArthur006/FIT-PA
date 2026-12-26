import { of } from 'rxjs';
import { comCacheSwr, limparTodoCacheSwr } from './swr-cache.util';

describe('swr-cache.util', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('deve emitir cache imediatamente e atualizar com dados frescos da rede', () => {
    const chave = 'fitpa_swr_1_rotinas';
    localStorage.setItem(chave, JSON.stringify([{ id: 1, nome: 'Cache' }]));

    const emissoes: Array<{ id: number; nome: string }[]> = [];
    comCacheSwr(chave, of([{ id: 1, nome: 'Rede' }])).subscribe((val) => emissoes.push(val));

    expect(emissoes).toEqual([[{ id: 1, nome: 'Cache' }], [{ id: 1, nome: 'Rede' }]]);
    expect(JSON.parse(localStorage.getItem(chave)!)).toEqual([{ id: 1, nome: 'Rede' }]);
  });

  it('deve limpar apenas chaves fitpa_swr_* no logout', () => {
    localStorage.setItem('fitpa_swr_1_rotinas', '[]');
    localStorage.setItem('fitpa_swr_1_pesagens', '[]');
    localStorage.setItem('fitpa_theme_preference', 'dark');

    limparTodoCacheSwr();

    expect(localStorage.getItem('fitpa_swr_1_rotinas')).toBeNull();
    expect(localStorage.getItem('fitpa_swr_1_pesagens')).toBeNull();
    expect(localStorage.getItem('fitpa_theme_preference')).toBe('dark');
  });
});
