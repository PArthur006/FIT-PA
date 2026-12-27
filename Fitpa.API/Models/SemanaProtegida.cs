using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class SemanaProtegida
    {
        public int Id { get; set; }

        public int UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario Usuario { get; set; } = null!;

        // Formato ISO 8601: "YYYY-Www" (ex: "2026-W52")
        [MaxLength(10)]
        public string AnoSemanaIso { get; set; } = string.Empty;

        public DateTime CriadoEmUtc { get; set; } = DateTime.UtcNow;
    }
}
