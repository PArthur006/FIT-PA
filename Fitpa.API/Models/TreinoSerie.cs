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

        // Tempo em segundos por série para exercícios isométricos (ex: Prancha, Wall Sit)
        public int? DuracaoSegundos { get; set; }

        [MaxLength(200)]
        public string? Nota { get; set; }

        [MaxLength(30)]
        public string TipoSerie { get; set; } = "Trabalho"; // Trabalho | Aquecimento | DropSet | Falha

        public decimal? Rpe { get; set; } // 1.0 a 10.0

        public bool Concluida { get; set; } = true;
    }
}