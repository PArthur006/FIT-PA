import { describe, expect, it } from 'vitest';
import { RestTimerComponent } from './rest-timer.component';

class ChangeDetectorRefStub {
  detectChanges(): void {}
}

describe('RestTimerComponent', () => {
  it('seleciona presets e formata o tempo corretamente', () => {
    const component = new RestTimerComponent('browser', new ChangeDetectorRefStub() as never);

    component.selecionarPreset(90);

    expect(component.tempoPadraoSegundos).toBe(90);
    expect(component.tempoFormatado).toBe('01:30');
    expect(component.progressoPercentual).toBe(100);
  });

  it('limita ajustes de tempo ao intervalo seguro', () => {
    const component = new RestTimerComponent('browser', new ChangeDetectorRefStub() as never);

    component.ajustarTempo(-1000);

    expect(component.segundosRestantes).toBe(5);
  });
});
