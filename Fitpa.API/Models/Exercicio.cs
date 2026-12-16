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

        // Relacionamento reverso para o EF Core
        public ICollection<Rotina> Rotinas { get; set; } = new List<Rotina>();
    }
}
