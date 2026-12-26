import { describe, expect, it } from 'vitest';
import {
  formatarCronometroTreino,
  formatarFaltamSemanas,
  formatarNumeroPtBr,
  formatarPesoKg,
  formatarSeries,
  formatarTonagemKg,
  pluralizar,
  PluralizarPipe,
  PtBrNumberPipe,
  rotuloPlural,
} from './format-utils';

describe('format-utils (pt-BR & pluralização)', () => {
  it('formata números com vírgula decimal e ponto de milhar em pt-BR', () => {
    expect(formatarNumeroPtBr(91.85, 1, 2)).toBe('91,85');
    expect(formatarNumeroPtBr(1850, 0, 0)).toBe('1.850');
    expect(formatarNumeroPtBr(24508, 0, 0)).toBe('24.508');
    expect(formatarNumeroPtBr(80, 1, 2)).toBe('80,0');
    expect(formatarNumeroPtBr(null)).toBe('--');
    expect(formatarNumeroPtBr(undefined)).toBe('--');
    expect(formatarNumeroPtBr(Number.NaN)).toBe('--');
  });

  it('formata pesos, tonagem e séries decimais corretamente', () => {
    expect(formatarPesoKg(91.85)).toBe('91,85 kg');
    expect(formatarPesoKg(80, true, 1, 2)).toBe('80,0 kg');
    expect(formatarPesoKg(null)).toBe('--');
    expect(formatarTonagemKg(24508)).toBe('24.508 kg');
    expect(formatarTonagemKg(1850, false)).toBe('1.850');
    expect(formatarSeries(3.5)).toBe('3,5');
    expect(formatarSeries(12)).toBe('12');
  });

  it('aplica pluralização correta em pt-BR (singular, plural e zero)', () => {
    expect(pluralizar(1, 'dia', 'dias')).toBe('1 dia');
    expect(pluralizar(0, 'dia', 'dias')).toBe('0 dias');
    expect(pluralizar(5, 'dia', 'dias')).toBe('5 dias');
    expect(pluralizar(1, 'série', 'séries')).toBe('1 série');
    expect(pluralizar(3.5, 'série', 'séries')).toBe('3,5 séries');
    expect(pluralizar(1, 'movimento', 'movimentos')).toBe('1 movimento');
    expect(rotuloPlural(1, 'exercício', 'exercícios')).toBe('exercício');
    expect(rotuloPlural(2, 'exercício', 'exercícios')).toBe('exercícios');
  });

  it('conjuga corretamente falta/faltam para semanas restantes no ano', () => {
    expect(formatarFaltamSemanas(1)).toBe('falta 1 semana');
    expect(formatarFaltamSemanas(4)).toBe('faltam 4 semanas');
    expect(formatarFaltamSemanas(0)).toBe('faltam 0 semanas');
  });

  it('formata o cronômetro de treino em MM:SS e expande em +3 chars (HH:) a partir de 1 hora', () => {
    expect(formatarCronometroTreino(0)).toBe('00:00');
    expect(formatarCronometroTreino(9)).toBe('00:09');
    expect(formatarCronometroTreino(59)).toBe('00:59');
    expect(formatarCronometroTreino(60)).toBe('01:00');
    expect(formatarCronometroTreino(3599)).toBe('59:59');
    expect(formatarCronometroTreino(3600)).toBe('01:00:00');
    expect(formatarCronometroTreino(3661)).toBe('01:01:01');
    expect(formatarCronometroTreino(7325)).toBe('02:02:05');
    expect(formatarCronometroTreino(36000)).toBe('10:00:00');
    expect(formatarCronometroTreino(-10)).toBe('00:00');
    expect(formatarCronometroTreino(null)).toBe('00:00');
    expect(formatarCronometroTreino(undefined)).toBe('00:00');
    expect(formatarCronometroTreino(Number.NaN)).toBe('00:00');
  });

  it('expõe pipes standalone funcionais para templates Angular', () => {
    const numPipe = new PtBrNumberPipe();
    const plurPipe = new PluralizarPipe();

    expect(numPipe.transform(1234.5, 1, 2)).toBe('1.234,5');
    expect(plurPipe.transform(1, 'dia', 'dias')).toBe('1 dia');
    expect(plurPipe.transform(12, 'série', 'séries')).toBe('12 séries');
  });
});
