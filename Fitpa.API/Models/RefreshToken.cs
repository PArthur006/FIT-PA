using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class RefreshToken
    {
        public int Id { get; set; }
        public int UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario Usuario { get; set; } = null!;

        [MaxLength(128)]
        public string TokenHash { get; set; } = string.Empty;

        [MaxLength(160)]
        public string Dispositivo { get; set; } = "Navegador / PWA";

        public DateTime CriadoEmUtc { get; set; } = DateTime.UtcNow;
        public DateTime ExpiraEmUtc { get; set; }
        public DateTime? RevogadoEmUtc { get; set; }
    }
}
