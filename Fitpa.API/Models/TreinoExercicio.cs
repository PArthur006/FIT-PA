namespace Fitpa.API.Models
{
    public class TreinoExercicio
    {
        public int Id { get; set; }
        public int TreinoId { get; set; }
        public Treino Treino { get; set; } = null!;
        public int ExercicioId { get; set; }
        public Exercicio Exercicio { get; set; } = null!;
        public int Ordem { get; set; }

        // Métricas de Musculação (1:N com séries)
        public ICollection<TreinoSerie> Series { get; set; } = new List<TreinoSerie>();

        // Métricas de Cardio
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }
}
