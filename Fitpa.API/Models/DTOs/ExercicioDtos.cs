namespace Fitpa.API.Models.DTOs
{
    public class ExercicioResponseDto
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; }
        public List<string> Tags { get; set; } = new();
    }

    public class ExercicioSimilarDto : ExercicioResponseDto
    {
        public List<string> TagsEmComum { get; set; } = new();
    }
}
