/**
 * Calcula a estimativa de 1RM (Uma Repetição Máxima) pela fórmula de Epley.
 * Retorna 0 para entradas inválidas e o próprio peso para 1 repetição.
 */
export function calcularOneRmEpley(peso: number, repeticoes: number): number {
  if (!Number.isFinite(peso) || !Number.isFinite(repeticoes) || peso <= 0 || repeticoes <= 0) {
    return 0;
  }
  if (repeticoes === 1) {
    return Math.round(peso * 10) / 10;
  }
  return Math.round(peso * (1 + repeticoes / 30) * 10) / 10;
}
