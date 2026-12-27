using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public static class TipoTransacaoCredito
    {
        public const string TreinoConcluido = "TreinoConcluido";
        public const string NovoPR = "NovoPR";
        public const string MetaSemanal = "MetaSemanal";
        public const string CompraProtetor = "CompraProtetor";
        public const string UsoProtetor = "UsoProtetor";
    }

    public class TransacaoCredito
    {
        public int Id { get; set; }

        public int UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario Usuario { get; set; } = null!;

        // Positivo para ganho, negativo para gasto, 0 para consumo de item (UsoProtetor)
        public int Quantidade { get; set; }

        [MaxLength(30)]
        public string Tipo { get; set; } = string.Empty;

        [MaxLength(80)]
        public string ReferenciaUnica { get; set; } = string.Empty;

        [MaxLength(160)]
        public string Descricao { get; set; } = string.Empty;

        public DateTime CriadoEmUtc { get; set; } = DateTime.UtcNow;
    }
}
