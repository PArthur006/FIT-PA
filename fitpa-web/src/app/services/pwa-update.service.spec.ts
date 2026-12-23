import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { PwaUpdateService } from './pwa-update.service';

describe('PwaUpdateService', () => {
  let versionUpdates$: Subject<VersionEvent>;
  let unrecoverable$: Subject<{ reason: string }>;
  let swUpdateMock: {
    isEnabled: boolean;
    versionUpdates: Subject<VersionEvent>;
    unrecoverable: Subject<{ reason: string }>;
    checkForUpdate: ReturnType<typeof vi.fn>;
    activateUpdate: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    versionUpdates$ = new Subject<VersionEvent>();
    unrecoverable$ = new Subject<{ reason: string }>();
    swUpdateMock = {
      isEnabled: true,
      versionUpdates: versionUpdates$,
      unrecoverable: unrecoverable$,
      checkForUpdate: vi.fn().mockResolvedValue(false),
      activateUpdate: vi.fn().mockResolvedValue(true),
    };
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('deve exibir a tela na primeira abertura e pular a tela dentro do cooldown de 12h', async () => {
    // 1. Primeira abertura sem histórico de checagem: exibe a tela brevemente
    let resolverCheck!: (val: boolean) => void;
    swUpdateMock.checkForUpdate.mockImplementation(
      () => new Promise<boolean>((resolve) => (resolverCheck = resolve))
    );

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: SwUpdate, useValue: swUpdateMock },
      ],
    });

    const service1 = TestBed.inject(PwaUpdateService);
    expect(service1.exibirTelaAtualizacao()).toBe(true);
    expect(service1.status()).toBe('checking');

    // Aguarda o microtask de atualizarRegistroServiceWorker() antes de checkForUpdate()
    await Promise.resolve();
    resolverCheck(false);
    await Promise.resolve();
    await Promise.resolve();

    expect(service1.exibirTelaAtualizacao()).toBe(false);
    expect(service1.status()).toBe('idle');
    expect(localStorage.getItem('fitpa_pwa_last_splash_check')).not.toBeNull();

    // 2. Segunda abertura logo em seguida (dentro das 12h): checagem silenciosa sem tela
    TestBed.resetTestingModule();
    swUpdateMock.checkForUpdate.mockImplementation(() => new Promise<boolean>(() => {}));

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: SwUpdate, useValue: swUpdateMock },
      ],
    });

    const service2 = TestBed.inject(PwaUpdateService);
    expect(service2.exibirTelaAtualizacao()).toBe(false);
    expect(service2.status()).toBe('idle');
  });

  it('deve exibir a tela de atualização ao detectar nova versão e ativar quando pronta', async () => {
    localStorage.setItem('fitpa_pwa_last_splash_check', String(Date.now()));

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: SwUpdate, useValue: swUpdateMock },
      ],
    });

    const service = TestBed.inject(PwaUpdateService);
    const reloadSpy = vi
      .spyOn(service as unknown as { recarregarPagina: () => void }, 'recarregarPagina')
      .mockImplementation(() => {});

    versionUpdates$.next({ type: 'VERSION_DETECTED', version: { hash: 'v2' } });
    expect(service.exibirTelaAtualizacao()).toBe(true);
    expect(service.status()).toBe('downloading');
    expect(service.atualizando()).toBe(true);

    versionUpdates$.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'v1' },
      latestVersion: { hash: 'v2' },
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(swUpdateMock.activateUpdate).toHaveBeenCalledTimes(1);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('deve permitir busca manual exibindo confirmação quando já estiver atualizado', async () => {
    localStorage.setItem('fitpa_pwa_last_splash_check', String(Date.now()));

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: SwUpdate, useValue: swUpdateMock },
      ],
    });

    const service = TestBed.inject(PwaUpdateService);
    await Promise.resolve();
    await Promise.resolve();

    await service.verificarManualmente();

    expect(service.exibirTelaAtualizacao()).toBe(true);
    expect(service.status()).toBe('up-to-date');
    expect(service.mensagemStatus()).toContain('atualizado');
  });
});
