namespace Fitpa.API.Models
{
    public class RotinaExercicio
    {
        public int RotinaId { get; set; }
        public Rotina Rotina { get; set; } = null!;

        public int ExercicioId { get; set; }
        public Exercicio Exercicio { get; set; } = null!;

        // Métricas de Musculação
        public int? Series { get; set; }
        public int Ordem { get; set; }

        // Métricas de Cardio
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }
}
