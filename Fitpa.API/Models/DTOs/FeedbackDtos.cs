using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class FeedbackCreateDto
    {
        [Required(ErrorMessage = "Selecione o tipo de feedback (Erro, Melhoria ou Elogio).")]
        [MaxLength(30)]
        public string Tipo { get; set; } = "Melhoria";

        [Required(ErrorMessage = "Digite a mensagem do feedback.")]
        [MinLength(3, ErrorMessage = "A mensagem deve ter pelo menos 3 caracteres.")]
        [MaxLength(1500, ErrorMessage = "A mensagem pode ter no máximo 1500 caracteres.")]
        public string Mensagem { get; set; } = string.Empty;

        [MaxLength(120)]
        public string? RotaOrigem { get; set; }
    }

    public class FeedbackResponseDto
    {
        public int Id { get; set; }
        public int UsuarioId { get; set; }
        public string AutorNome { get; set; } = string.Empty;
        public string? AutorEmail { get; set; }
        public string Tipo { get; set; } = string.Empty;
        public string Mensagem { get; set; } = string.Empty;
        public string? RotaOrigem { get; set; }
        public DateTime CriadoEmUtc { get; set; }
    }
}
