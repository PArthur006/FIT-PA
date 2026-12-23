using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Fitpa.API.Models
{
    public class Feedback
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UsuarioId { get; set; }

        [ForeignKey(nameof(UsuarioId))]
        public Usuario Usuario { get; set; } = null!;

        [Required]
        [MaxLength(30)]
        public string Tipo { get; set; } = "Melhoria"; // "Erro", "Melhoria", "Elogio"

        [Required]
        [MaxLength(1500)]
        public string Mensagem { get; set; } = string.Empty;

        [MaxLength(120)]
        public string? RotaOrigem { get; set; }

        public DateTime CriadoEmUtc { get; set; } = DateTime.UtcNow;
    }
}
