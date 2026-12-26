using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class Exercicio
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; } = false;
        public List<string> Tags { get; set; } = new List<string>();

        // URLs de demonstração visual (ex: 2 fotos de alternância do free-exercise-db / R2, ou 1 vídeo/WebP)
        public List<string> MidiaUrls { get; set; } = new List<string>();

        // Passos curtos de execução técnica exibidos no modal de demonstração
        public List<string> Instrucoes { get; set; } = new List<string>();

        // NULL = catálogo global; preenchido = exercício customizado exclusivo do usuário
        public int? UsuarioId { get; set; }

        [JsonIgnore]
        public Usuario? Usuario { get; set; }

        // Relacionamento reverso para o EF Core
        public ICollection<Rotina> Rotinas { get; set; } = new List<Rotina>();
    }
}
