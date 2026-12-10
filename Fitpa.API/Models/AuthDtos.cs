namespace Fitpa.API.Models
{
    /*
     * Registro
     * Transporta os dados necessários para criar um novo usuário.
     */
    public class RegistroDto
    {
        public string Nome { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? Username { get; set; }
        public string Password { get; set; } = string.Empty;
    }

    /*
     * Login
     * Transporta os dados usados na autenticação e no fluxo de MFA.
     */
    public class LoginDto
    {
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string? MfaCode { get; set; }
        public string? TrustToken { get; set; }
    }

    /*
     * Ativação de MFA
     * Transporta o código informado pelo aplicativo autenticador.
     */
    public class MfaAtivarDto
    {
        public string Codigo { get; set; } = string.Empty;
    }

    /*
     * Recuperação de Senha (Solicitação)
     * Transporta o e-mail para geração do token de redefinição.
     */
    public class EsqueciSenhaDto
    {
        public string Email { get; set; } = string.Empty;
    }

    /*
     * Recuperação de Senha (Confirmação)
     * Transporta o token de recuperação e a nova senha desejada.
     */
    public class RedefinirSenhaDto
    {
        public string Token { get; set; } = string.Empty;
        public string NovaSenha { get; set; } = string.Empty;
    }

    /*
     * Atualização de Perfil
     * Transporta o novo nome e e-mail do usuário autenticado.
     */
    public class AtualizarPerfilDto
    {
        public string Nome { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
    }

    /*
     * Preferência de Tema
     * Transporta a escolha visual do usuário ("dark" ou "light").
     */
    public class AtualizarTemaDto
    {
        public string Tema { get; set; } = "dark";
    }
}
