import { describe, it, expect, beforeEach } from 'vitest';
import { TreinoDraftService } from './treino-draft.service';

describe('TreinoDraftService', () => {
  let service: TreinoDraftService;

  beforeEach(() => {
    localStorage.clear();
    service = new TreinoDraftService('browser');
  });

  it('salva e restaura rascunho de treino', () => {
    service.salvar({
      dataTreino: '2026-12-16',
      rotinaOrigemNome: 'Treino A',
      exerciciosExecutados: [{ id: 1 }],
      treinoIdAtual: null,
      modoEdicaoTreino: false,
    });

    const carregado = service.carregar<{ id: number }>();
    expect(carregado?.dataTreino).toBe('2026-12-16');
    expect(carregado?.exerciciosExecutados).toHaveLength(1);
  });

  it('limpa o localStorage quando a lista de exercícios fica vazia', () => {
    service.salvar({
      dataTreino: '2026-12-16',
      rotinaOrigemNome: '',
      exerciciosExecutados: [],
      treinoIdAtual: null,
      modoEdicaoTreino: false,
    });

    expect(service.carregar()).toBeNull();
  });
});
