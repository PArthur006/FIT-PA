using System.Globalization;

namespace Fitpa.API.Helpers
{
    /*
     * Helper Centralizado de Fuso Horário (America/Sao_Paulo) e Semana ISO 8601 (Segunda a Domingo).
     * Garante consistência absoluta entre Home, Evolução, Meta Semanal e Protetores de Sequência.
     */
    public static class SemanaIsoHelper
    {
        private static readonly TimeZoneInfo FusoBrasil = ResolverFusoBrasil();

        public static DateOnly ObterHojeBrasil(DateTime? referenciaUtc = null)
        {
            var utc = referenciaUtc.HasValue
                ? DateTime.SpecifyKind(referenciaUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            var local = TimeZoneInfo.ConvertTimeFromUtc(utc, FusoBrasil);
            return DateOnly.FromDateTime(local);
        }

        public static DateOnly ObterInicioSemanaIso(DateOnly data)
        {
            // Segunda = 0, Terça = 1, ..., Domingo = 6
            var deslocamento = ((int)data.DayOfWeek + 6) % 7;
            return data.AddDays(-deslocamento);
        }

        public static string FormatarAnoSemanaIso(DateOnly data)
        {
            var dt = data.ToDateTime(TimeOnly.MinValue);
            var anoIso = ISOWeek.GetYear(dt);
            var semanaIso = ISOWeek.GetWeekOfYear(dt);
            return $"{anoIso:D4}-W{semanaIso:D2}";
        }

        private static TimeZoneInfo ResolverFusoBrasil()
        {
            foreach (var id in new[] { "America/Sao_Paulo", "E. South America Standard Time" })
            {
                try
                {
                    return TimeZoneInfo.FindSystemTimeZoneById(id);
                }
                catch (TimeZoneNotFoundException)
                {
                }
                catch (InvalidTimeZoneException)
                {
                }
            }

            // Fallback seguro UTC-3 caso o SO não tenha base de timezones instalada
            return TimeZoneInfo.CreateCustomTimeZone("BRT", TimeSpan.FromHours(-3), "Brasilia Time", "BRT");
        }
    }
}
