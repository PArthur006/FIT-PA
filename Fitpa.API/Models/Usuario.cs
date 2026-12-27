using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Fitpa.API.Models
{
    public class Usuario
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? Nome { get; set; }
        public string? Email { get; set; }
        public string PasswordHash { get; set; } = string.Empty;

        // Campos para o MFA
        public string? TotpSecret { get; set; }
        public bool IsMfaEnabled { get; set; } = false;

        // Campos para Recuperação de Senha
        public string? ResetSenhaToken { get; set; }
        public DateTime? ResetSenhaExpiracao { get; set; }

        // Preferência de Tema ("system", "dark" ou "light")
        public string TemaPreferido { get; set; } = "system";

        // Meta semanal de treinos para Streak Protection (1 a 7 dias/semana)
        public int MetaSemanalTreinos { get; set; } = 4;

        // Gamificação: Créditos e Protetores de Sequência (máx. 2)
        public int SaldoCreditos { get; set; } = 0;
        public int ProtetoresSequencia { get; set; } = 0;

        // Perfil estendido (opcionais) e Avatar sem storage externo
        public DateOnly? DataNascimento { get; set; }

        [MaxLength(30)]
        public string? Sexo { get; set; }

        [MaxLength(20)]
        public string AvatarTipo { get; set; } = "inicial";

        [MaxLength(40)]
        public string AvatarValor { get; set; } = "#9333EA";

        // Relação 1:N com as pesagens
        [JsonIgnore] // Evita referência circular durante a serialização
        public ICollection<Pesagem> Pesagens { get; set; } = new List<Pesagem>();

        // Relação 1:N com os treinos
        [JsonIgnore]
        public ICollection<Treino> Treinos { get; set; } = new List<Treino>();
    }
}
