import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { IsometricTimerComponent } from './isometric-timer.component';

describe('IsometricTimerComponent', () => {
  it('deve formatar o tempo corretamente e alternar entre modo regressivo (Meta) e livre', async () => {
    await TestBed.configureTestingModule({
      imports: [IsometricTimerComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    }).compileComponents();

    const fixture = TestBed.createComponent(IsometricTimerComponent);
    const comp = fixture.componentInstance;

    comp.selecionarPreset(90);
    expect(comp.modo).toBe('regressivo');
    expect(comp.segundosExibidos).toBe(90);
    expect(comp.tempoFormatado).toBe('01:30');

    comp.selecionarModo('livre');
    expect(comp.modo).toBe('livre');
    expect(comp.segundosExibidos).toBe(0);
    expect(comp.tempoFormatado).toBe('00:00');
  });
});
