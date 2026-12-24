using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class Treino
    {
        public int Id { get; set; }
        public int UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario Usuario { get; set; } = null!;

        public DateTime Data { get; set; }

        [System.ComponentModel.DataAnnotations.MaxLength(64)]
        public string? OperationId { get; set; }

        // Duração total da sessão (s) separada do tempo acumulado de descanso (s)
        public int? DuracaoTotalSegundos { get; set; }
        public int? TempoDescansoSegundos { get; set; }

        public ICollection<TreinoExercicio> ExerciciosPraticados { get; set; } = new List<TreinoExercicio>();
    }
}