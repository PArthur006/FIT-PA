using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class MedidaCorporal
    {
        public int Id { get; set; }
        public int UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario Usuario { get; set; } = null!;

        public DateOnly Data { get; set; }
        public decimal? AlturaCm { get; set; }
        public decimal? CinturaCm { get; set; }
        public decimal? AbdomenCm { get; set; }
        public decimal? ToraxCm { get; set; }
        public decimal? BracoDireitoCm { get; set; }
        public decimal? BracoEsquerdoCm { get; set; }
        public decimal? CoxaDireitaCm { get; set; }
        public decimal? CoxaEsquerdaCm { get; set; }
    }
}
