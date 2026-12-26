import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formata um número no padrão brasileiro (pt-BR):
 * vírgula como separador decimal e ponto como separador de milhar.
 */
export function formatarNumeroPtBr(
  valor: number | null | undefined,
  minFractionDigits = 0,
  maxFractionDigits = 2
): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return '--';
  }
  const min = Math.max(0, Math.min(20, Math.trunc(minFractionDigits)));
  const max = Math.max(min, Math.min(20, Math.trunc(maxFractionDigits)));
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(valor);
}

/**
 * Formata peso corporal ou carga em quilogramas no padrão pt-BR (ex: "91,85 kg", "80 kg").
 */
export function formatarPesoKg(
  valor: number | null | undefined,
  incluirUnidade = true,
  minFractionDigits = 0,
  maxFractionDigits = 2
): string {
  const formatado = formatarNumeroPtBr(valor, minFractionDigits, maxFractionDigits);
  if (formatado === '--') return '--';
  return incluirUnidade ? `${formatado} kg` : formatado;
}

/**
 * Formata tonagem/volume total de treino em pt-BR sem casas decimais (ex: "24.508 kg").
 */
export function formatarTonagemKg(
  valor: number | null | undefined,
  incluirUnidade = true
): string {
  const formatado = formatarNumeroPtBr(valor, 0, 0);
  if (formatado === '--') return '--';
  return incluirUnidade ? `${formatado} kg` : formatado;
}

/**
 * Formata contagem de séries (incluindo meios estímulos auxiliares, ex: "3,5" ou "12").
 */
export function formatarSeries(valor: number | null | undefined): string {
  return formatarNumeroPtBr(valor, 0, 1);
}

/**
 * Retorna a forma singular ou plural em pt-BR acompanhada do valor numérico.
 * Ex: pluralizar(1, 'dia', 'dias') => "1 dia"
 */
export function pluralizar(
  valor: number | null | undefined,
  singular: string,
  plural: string
): string {
  const n = valor ?? 0;
  const termo = Math.abs(n) === 1 ? singular : plural;
  return `${formatarNumeroPtBr(n, 0, 1)} ${termo}`;
}

/**
 * Retorna apenas o rótulo singular ou plural (sem repetir o número).
 */
export function rotuloPlural(
  valor: number | null | undefined,
  singular: string,
  plural: string
): string {
  return Math.abs(valor ?? 0) === 1 ? singular : plural;
}

/**
 * Formata a duração do cronômetro de treino em tempo real:
 * - Abaixo de 1 hora: "MM:SS" (5 caracteres, ex: "00:00", "05:42", "59:59")
 * - A partir de 1 hora: estende em +3 caracteres para "HH:MM:SS" (ex: "01:00:00", "02:15:33")
 */
export function formatarCronometroTreino(segundos: number | null | undefined): string {
  const valor = Number(segundos);
  const total = Number.isFinite(valor) ? Math.max(0, Math.floor(valor)) : 0;
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segs = total % 60;
  const mm = String(minutos).padStart(2, '0');
  const ss = String(segs).padStart(2, '0');

  if (horas > 0) {
    const hh = String(horas).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  return `${mm}:${ss}`;
}

/**
 * Concordância verbal para contagem regressiva de semanas no ano.
 * Ex: 1 => "falta 1 semana", 4 => "faltam 4 semanas"
 */
export function formatarFaltamSemanas(semanas: number): string {
  const n = Math.max(0, Math.trunc(semanas));
  const verbo = n === 1 ? 'falta' : 'faltam';
  const substantivo = n === 1 ? 'semana' : 'semanas';
  return `${verbo} ${formatarNumeroPtBr(n, 0, 0)} ${substantivo}`;
}

/**
 * Pipe standalone para formatar números em pt-BR diretamente nos templates Angular.
 * Uso: {{ valor | ptBrNumber:1:2 }} ou {{ valor | ptBrNumber:0:0 }}
 */
@Pipe({
  name: 'ptBrNumber',
  standalone: true,
})
export class PtBrNumberPipe implements PipeTransform {
  transform(
    valor: number | null | undefined,
    minFractionDigits = 0,
    maxFractionDigits = 2
  ): string {
    return formatarNumeroPtBr(valor, minFractionDigits, maxFractionDigits);
  }
}

/**
 * Pipe standalone para pluralização consistente em pt-BR.
 * Uso: {{ total | pluralizar:'dia':'dias' }}
 */
@Pipe({
  name: 'pluralizar',
  standalone: true,
})
export class PluralizarPipe implements PipeTransform {
  transform(
    valor: number | null | undefined,
    singular: string,
    plural: string
  ): string {
    return pluralizar(valor, singular, plural);
  }
}
