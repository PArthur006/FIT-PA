using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class ExercicioResponseDto
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; }
        public bool Customizado { get; set; }
        public List<string> Tags { get; set; } = new();
        public List<string> MidiaUrls { get; set; } = new();
        public List<string> Instrucoes { get; set; } = new();
    }

    public class ExercicioSimilarDto : ExercicioResponseDto
    {
        public List<string> TagsEmComum { get; set; } = new();
    }

    public class ExercicioCreateUpdateDto
    {
        [Required(ErrorMessage = "O nome do exercício é obrigatório.")]
        [StringLength(120, MinimumLength = 2, ErrorMessage = "O nome deve ter entre 2 e 120 caracteres.")]
        public string Nome { get; set; } = string.Empty;

        [Required(ErrorMessage = "O grupo muscular é obrigatório.")]
        [StringLength(60, MinimumLength = 2, ErrorMessage = "O grupo muscular deve ter entre 2 e 60 caracteres.")]
        public string GrupoMuscular { get; set; } = string.Empty;

        [StringLength(20)]
        public string Tipo { get; set; } = "Musculacao";

        public bool ProgressaoInversa { get; set; } = false;

        public List<string>? Tags { get; set; }
        public List<string>? MidiaUrls { get; set; }
        public List<string>? Instrucoes { get; set; }
    }
}
