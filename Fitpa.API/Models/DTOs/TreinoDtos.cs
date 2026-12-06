namespace Fitpa.API.Models.DTOs
{
    public class TreinoCreateDto
    {
        public DateTime Data { get; set; }
        public List<TreinoExercicioCreateDto> ExerciciosExecutados { get; set; } = new();
    }

    public class TreinoExercicioCreateDto
    {
        public int ExercicioId { get; set; }
        public List<TreinoSerieCreateDto> Series { get; set; } = new();
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }

    public class TreinoSerieCreateDto
    {
        public int Repeticoes { get; set; }
        public double Peso { get; set; }
    }
}
