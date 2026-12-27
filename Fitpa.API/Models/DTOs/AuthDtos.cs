using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    /*
     * Registro
     * Transporta os dados necessários para criar um novo usuário.
     */
    public class RegistroDto
    {
        [Required(ErrorMessage = "O nome é obrigatório.")]
        [StringLength(120, MinimumLength = 2, ErrorMessage = "O nome deve ter entre 2 e 120 caracteres.")]
        public string Nome { get; set; } = string.Empty;

        [Required(ErrorMessage = "O e-mail é obrigatório.")]
        [EmailAddress(ErrorMessage = "Informe um endereço de e-mail válido.")]
        public string Email { get; set; } = string.Empty;

        public string? Username { get; set; }

        [Required(ErrorMessage = "A senha é obrigatória.")]
        [MinLength(6, ErrorMessage = "A senha deve ter pelo menos 6 caracteres.")]
        public string Password { get; set; } = string.Empty;
    }

    /*
     * Login
     * Transporta os dados usados na autenticação (campos de MFA mantidos opcionais em standby).
     */
    public class LoginDto
    {
        [Required(ErrorMessage = "Informe seu e-mail ou usuário.")]
        public string Username { get; set; } = string.Empty;

        [Required(ErrorMessage = "Informe sua senha.")]
        public string Password { get; set; } = string.Empty;
    }

    /*
     * Recuperação de Senha (Solicitação)
     * Transporta o e-mail para geração do token de redefinição.
     */
    public class EsqueciSenhaDto
    {
        [Required(ErrorMessage = "Informe o e-mail cadastrado.")]
        [EmailAddress(ErrorMessage = "Informe um e-mail válido.")]
        public string Email { get; set; } = string.Empty;
    }

    /*
     * Recuperação de Senha (Confirmação)
     * Transporta o token de recuperação e a nova senha desejada.
     */
    public class RedefinirSenhaDto
    {
        [Required(ErrorMessage = "O token de recuperação é obrigatório.")]
        public string Token { get; set; } = string.Empty;

        [Required(ErrorMessage = "A nova senha é obrigatória.")]
        [MinLength(6, ErrorMessage = "A nova senha deve ter pelo menos 6 caracteres.")]
        public string NovaSenha { get; set; } = string.Empty;
    }

    /*
     * Atualização de Perfil
     * Transporta nome, e-mail, dados opcionais e preferências de avatar do usuário autenticado.
     */
    public class AtualizarPerfilDto
    {
        [Required(ErrorMessage = "O nome é obrigatório.")]
        [StringLength(120, MinimumLength = 2, ErrorMessage = "O nome deve ter entre 2 e 120 caracteres.")]
        public string Nome { get; set; } = string.Empty;

        [Required(ErrorMessage = "O e-mail é obrigatório.")]
        [EmailAddress(ErrorMessage = "Informe um e-mail válido.")]
        public string Email { get; set; } = string.Empty;

        public DateOnly? DataNascimento { get; set; }

        [MaxLength(30)]
        public string? Sexo { get; set; }

        [MaxLength(20)]
        public string? AvatarTipo { get; set; }

        [MaxLength(40)]
        public string? AvatarValor { get; set; }
    }

    /*
     * Preferência de Tema
     * Transporta a escolha visual do usuário ("system", "dark" ou "light").
     */
    public class AtualizarTemaDto
    {
        [Required]
        public string Tema { get; set; } = "system";
    }

    public class AtualizarMetaSemanalDto
    {
        [Range(1, 7, ErrorMessage = "A meta semanal deve estar entre 1 e 7 treinos por semana.")]
        public int MetaSemanalTreinos { get; set; } = 4;
    }

    public class MensagemResponseDto
    {
        public string Mensagem { get; set; } = string.Empty;
    }

    public class AuthLoginResponseDto
    {
        public string Token { get; set; } = string.Empty;
        public string RefreshToken { get; set; } = string.Empty;
        public string TrustToken { get; set; } = string.Empty;
        public bool SetupMfaRequired { get; set; }
        public string TemaPreferido { get; set; } = "system";
        public string AvatarTipo { get; set; } = "inicial";
        public string AvatarValor { get; set; } = "#9333EA";
    }

    public class RefreshTokenRequestDto
    {
        [Required(ErrorMessage = "Refresh token é obrigatório.")]
        public string RefreshToken { get; set; } = string.Empty;
    }

    public class LogoutRequestDto
    {
        public string? RefreshToken { get; set; }
    }

    public class ExcluirContaDto
    {
        [Required(ErrorMessage = "Informe sua senha atual para confirmar a exclusão da conta.")]
        public string SenhaAtual { get; set; } = string.Empty;
    }

    public class SessaoAtivaDto
    {
        public int Id { get; set; }
        public string Dispositivo { get; set; } = string.Empty;
        public DateTime CriadoEmUtc { get; set; }
        public DateTime ExpiraEmUtc { get; set; }
        public bool IsAtual { get; set; }
    }

    public class PerfilResponseDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Nome { get; set; } = string.Empty;
        public string? Email { get; set; }
        public bool IsMfaEnabled { get; set; }
        public bool IsAdmin { get; set; }
        public string TemaPreferido { get; set; } = "system";
        public int MetaSemanalTreinos { get; set; } = 4;
        public DateOnly? DataNascimento { get; set; }
        public string? Sexo { get; set; }
        public string AvatarTipo { get; set; } = "inicial";
        public string AvatarValor { get; set; } = "#9333EA";
    }

    public class AtualizarPerfilResponseDto
    {
        public string Mensagem { get; set; } = string.Empty;
        public string Token { get; set; } = string.Empty;
        public DateOnly? DataNascimento { get; set; }
        public string? Sexo { get; set; }
        public string AvatarTipo { get; set; } = "inicial";
        public string AvatarValor { get; set; } = "#9333EA";
    }

    public class AtualizarTemaResponseDto
    {
        public string TemaPreferido { get; set; } = "system";
        public string Mensagem { get; set; } = string.Empty;
    }
}
