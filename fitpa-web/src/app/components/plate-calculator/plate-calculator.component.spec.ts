import { describe, it, expect } from 'vitest';
import { PlateCalculatorComponent } from './plate-calculator.component';

describe('PlateCalculatorComponent', () => {
  it('calcula 80kg com barra de 20kg corretamente (1x25 + 1x5 por lado)', () => {
    const calc = new PlateCalculatorComponent('browser');
    calc.pesoBarra = 20;
    calc.pesoAlvo = 80;

    const res = calc.resultado;
    expect(res.pesoPorLado).toBe(30);
    expect(res.pesoTotalMontado).toBe(80);
    expect(res.diferencaKg).toBe(0);
    expect(res.anilhasPorLado.map((a) => `${a.quantidadePorLado}x${a.peso}`)).toEqual(['1x25', '1x5']);
  });

  it('recalcula sem anilhas de 25kg (80kg = 2x20 + 2x10 + barra 20kg)', () => {
    const calc = new PlateCalculatorComponent('browser');
    calc.pesoBarra = 20;
    calc.pesoAlvo = 80;
    calc.anilhasAtivas[25] = false;

    const res = calc.resultado;
    expect(res.pesoTotalMontado).toBe(80);
    expect(res.anilhasPorLado.map((a) => `${a.quantidadePorLado}x${a.peso}`)).toEqual(['1x20', '1x10']);
    expect(res.resumoTotal).toContain('2× 20kg + 2× 10kg + Barra 20kg');
  });

  it('informa diferença quando peso exato não pode ser montado com as anilhas disponíveis', () => {
    const calc = new PlateCalculatorComponent('browser');
    calc.pesoBarra = 20;
    calc.pesoAlvo = 31;
    calc.anilhasAtivas[2.5] = false;
    calc.anilhasAtivas[1.25] = false;

    const res = calc.resultado;
    expect(res.pesoTotalMontado).toBe(30);
    expect(res.diferencaKg).toBe(1);
  });
});
