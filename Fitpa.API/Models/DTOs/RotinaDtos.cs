using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class RotinaCreateDto
    {
        [Required(ErrorMessage = "O nome da rotina é obrigatório.")]
        [StringLength(120, MinimumLength = 1, ErrorMessage = "O nome da rotina deve ter entre 1 e 120 caracteres.")]
        public string Nome { get; set; } = string.Empty;

        [StringLength(60, ErrorMessage = "O dia da semana deve ter no máximo 60 caracteres.")]
        public string? DiaDaSemana { get; set; }

        [Required(ErrorMessage = "Informe os exercícios da rotina.")]
        [MinLength(1, ErrorMessage = "A rotina deve conter pelo menos 1 exercício.")]
        public List<RotinaExercicioDto> Exercicios { get; set; } = new();
    }

    public class RotinaExercicioDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "ExercicioId inválido.")]
        public int ExercicioId { get; set; }

        [Range(1, 30, ErrorMessage = "O número de séries deve estar entre 1 e 30.")]
        public int? Series { get; set; }

        [Range(0, 200, ErrorMessage = "A ordem do exercício é inválida.")]
        public int Ordem { get; set; }

        [Range(0, 600, ErrorMessage = "A duração deve estar entre 0 e 600 minutos.")]
        public int? DuracaoMinutos { get; set; }

        [Range(0, 500, ErrorMessage = "A distância deve estar entre 0 e 500 km.")]
        public decimal? DistanciaKm { get; set; }

        [Range(0, 100, ErrorMessage = "O nível/velocidade deve estar entre 0 e 100.")]
        public int? Nivel { get; set; }
    }

    public class RotinaResponseDto
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string? DiaDaSemana { get; set; }
        public List<RotinaExercicioResponseDto> Exercicios { get; set; } = new();
    }

    public class RotinaExercicioResponseDto
    {
        public int ExercicioId { get; set; }
        public string NomeExercicio { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public int? Series { get; set; }
        public int Ordem { get; set; }
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }

    public class RotinaAdicionarExercicioDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "ExercicioId inválido.")]
        public int ExercicioId { get; set; }

        [Range(1, 30, ErrorMessage = "O número de séries deve estar entre 1 e 30.")]
        public int? Series { get; set; }

        [Range(0, 600, ErrorMessage = "A duração deve estar entre 0 e 600 minutos.")]
        public int? DuracaoMinutos { get; set; }

        [Range(0, 500, ErrorMessage = "A distância deve estar entre 0 e 500 km.")]
        public decimal? DistanciaKm { get; set; }

        [Range(0, 100, ErrorMessage = "O nível/velocidade deve estar entre 0 e 100.")]
        public int? Nivel { get; set; }
    }
}
