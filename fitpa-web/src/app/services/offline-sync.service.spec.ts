import { describe, it, expect, beforeEach } from 'vitest';
import { OfflineSyncService } from './offline-sync.service';
import { TreinoService } from './treino.service';
import { PesagemService } from './pesagem.service';

describe('OfflineSyncService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('enfileira treinos e pesagens offline atualizando pendentesCount', () => {
    const service = new OfflineSyncService({} as TreinoService, {} as PesagemService, 'browser');
    expect(service.pendentesCount()).toBe(0);

    service.enfileirarTreino({
      data: '2026-12-16T12:00:00Z',
      exerciciosExecutados: [{ exercicioId: 1, series: [{ repeticoes: 10, peso: 60 }] }],
    });
    expect(service.pendentesCount()).toBe(1);

    service.enfileirarPesagem('2026-12-16', 81.4);
    expect(service.pendentesCount()).toBe(2);

    service.limparFila();
    expect(service.pendentesCount()).toBe(0);
  });
});
