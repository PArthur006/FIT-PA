import { describe, it, expect } from 'vitest';
import { calcularOneRmEpley } from './fitness-math';

describe('fitness-math (calcularOneRmEpley)', () => {
  it('retorna 0 para peso ou repetições inválidas', () => {
    expect(calcularOneRmEpley(0, 10)).toBe(0);
    expect(calcularOneRmEpley(80, 0)).toBe(0);
    expect(calcularOneRmEpley(-10, 5)).toBe(0);
  });

  it('retorna o próprio peso quando repetições === 1', () => {
    expect(calcularOneRmEpley(100, 1)).toBe(100);
  });

  it('calcula 1RM pela fórmula de Epley corretamente', () => {
    // 80 * (1 + 8/30) = 101.333... -> 101.3
    expect(calcularOneRmEpley(80, 8)).toBe(101.3);
    // 60 * (1 + 10/30) = 80
    expect(calcularOneRmEpley(60, 10)).toBe(80);
  });
});
