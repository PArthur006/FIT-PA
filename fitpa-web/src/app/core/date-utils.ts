/**
 * Retorna a data local do dispositivo no formato ISO puro 'YYYY-MM-DD'
 * sem o deslocamento de fuso horário UTC (evita erro após 21h em UTC-3).
 */
export function obterDataLocalYMD(data: Date = new Date()): string {
  const offsetMs = data.getTimezoneOffset() * 60_000;
  return new Date(data.getTime() - offsetMs).toISOString().slice(0, 10);
}
