using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models
{
    public class TreinoSerie
    {
        public int Id { get; set; }
        public int TreinoExercicioId { get; set; }
        public TreinoExercicio TreinoExercicio { get; set; } = null!;
        public int Repeticoes { get; set; }
        public double Peso { get; set; }

        [MaxLength(200)]
        public string? Nota { get; set; }
    }
}