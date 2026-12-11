using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;
// [MFA STANDBY] using OtpNet;

namespace Fitpa.API.Services
{
    public record ServiceResult(int StatusCode, object Body);

    public interface IAuthService
    {
        Task<ServiceResult> RegistrarAsync(RegistroDto request);
        Task<ServiceResult> LoginAsync(LoginDto request);
        Task<ServiceResult> ObterPerfilAsync(int usuarioId);
        Task<ServiceResult> AtualizarTemaAsync(int usuarioId, AtualizarTemaDto request);
        Task<ServiceResult> AtualizarPerfilAsync(int usuarioId, AtualizarPerfilDto request);
        Task<ServiceResult> EsqueciSenhaAsync(EsqueciSenhaDto request);
        Task<ServiceResult> RedefinirSenhaAsync(RedefinirSenhaDto request);
    }

    /*
     * Serviço de Autenticação e Governança de Conta
     * Nota: Fluxo de MFA (TOTP) mantido comentado em standby para ativação futura.
     */
    public class AuthService : IAuthService
    {
        private readonly AppDbContext _context;
        private readonly ITokenService _tokenService;

        public AuthService(AppDbContext context, ITokenService tokenService)
        {
            _context = context;
            _tokenService = tokenService;
        }

        public async Task<ServiceResult> RegistrarAsync(RegistroDto request)
        {
            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            var username = string.IsNullOrWhiteSpace(request.Username)
                ? email
                : request.Username.Trim();

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(request.Password))
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Preencha nome, e-mail e senha." });

            if (request.Password.Length < 6)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "A senha deve ter pelo menos 6 caracteres." });

            var jaExiste = await _context.Usuarios.AnyAsync(u =>
                (u.Email != null && u.Email.ToLower() == email) ||
                u.Username.ToLower() == username.ToLower());

            if (jaExiste)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Já existe uma conta cadastrada com este e-mail ou usuário." });

            var usuario = new Usuario
            {
                Nome = nome,
                Email = email,
                Username = username,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
            };

            _context.Usuarios.Add(usuario);
            await _context.SaveChangesAsync();

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Conta criada com sucesso! Faça login para continuar." });
        }

        public async Task<ServiceResult> LoginAsync(LoginDto request)
        {
            var identificador = request.Username?.Trim() ?? string.Empty;
            var identificadorLower = identificador.ToLowerInvariant();

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                u.Username.ToLower() == identificadorLower ||
                (u.Email != null && u.Email.ToLower() == identificadorLower));

            if (usuario == null || !BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
                return new ServiceResult(StatusCodes.Status401Unauthorized, new { mensagem = "Usuário ou senha inválidos." });

            /*
             * [MFA STANDBY] Verificação TOTP / TrustToken desativada temporariamente.
             *
            bool isDispositivoConfiavel = false;
            if (!string.IsNullOrEmpty(request.TrustToken))
            {
                isDispositivoConfiavel = _tokenService.IsTrustTokenValido(request.TrustToken, usuario.Username);
            }

            bool setupMfaRequired = !usuario.IsMfaEnabled || string.IsNullOrEmpty(usuario.TotpSecret);

            if (usuario.IsMfaEnabled && !string.IsNullOrEmpty(usuario.TotpSecret) && !isDispositivoConfiavel)
            {
                if (string.IsNullOrEmpty(request.MfaCode))
                    return new ServiceResult(StatusCodes.Status401Unauthorized, new { requiresMfa = true, mensagem = "Código MFA obrigatório." });

                var totp = new Totp(Base32Encoding.ToBytes(usuario.TotpSecret));
                bool isValido = totp.VerifyTotp(request.MfaCode, out _, window: new VerificationWindow(2, 2));

                if (!isValido)
                    return new ServiceResult(StatusCodes.Status401Unauthorized, new { mensagem = "Código MFA inválido." });
            }
            */

            var token = _tokenService.CriarTokenJwt(usuario);
            var temaPreferido = NormalizarTema(usuario.TemaPreferido);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                token,
                trustToken = string.Empty,
                setupMfaRequired = false,
                temaPreferido
            });
        }

        public async Task<ServiceResult> ObterPerfilAsync(int usuarioId)
        {
            var usuario = await _context.Usuarios
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Id == usuarioId);

            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Usuário não encontrado." });

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                id = usuario.Id,
                username = usuario.Username,
                nome = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome,
                email = usuario.Email,
                isMfaEnabled = usuario.IsMfaEnabled,
                temaPreferido = NormalizarTema(usuario.TemaPreferido)
            });
        }

        public async Task<ServiceResult> AtualizarTemaAsync(int usuarioId, AtualizarTemaDto request)
        {
            var temaNormalizado = request.Tema?.Trim().ToLowerInvariant();
            if (temaNormalizado != "dark" && temaNormalizado != "light" && temaNormalizado != "system")
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Tema inválido. Use 'system', 'dark' ou 'light'." });

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Usuário não encontrado." });

            usuario.TemaPreferido = temaNormalizado;
            await _context.SaveChangesAsync();

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                temaPreferido = usuario.TemaPreferido,
                mensagem = "Preferência de tema atualizada."
            });
        }

        public async Task<ServiceResult> AtualizarPerfilAsync(int usuarioId, AtualizarPerfilDto request)
        {
            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email))
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Preencha nome e e-mail." });

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Usuário não encontrado." });

            var emailEmUso = await _context.Usuarios.AnyAsync(u =>
                u.Id != usuarioId &&
                ((u.Email != null && u.Email.ToLower() == email) || u.Username.ToLower() == email));

            if (emailEmUso)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "E-mail já em uso." });

            usuario.Nome = nome;
            usuario.Email = email;
            await _context.SaveChangesAsync();

            var novoToken = _tokenService.CriarTokenJwt(usuario);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                mensagem = "Perfil atualizado com sucesso!",
                token = novoToken
            });
        }

        public async Task<ServiceResult> EsqueciSenhaAsync(EsqueciSenhaDto request)
        {
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(email))
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Informe o e-mail cadastrado." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                (u.Email != null && u.Email.ToLower() == email) ||
                u.Username.ToLower() == email);

            if (usuario == null)
            {
                return new ServiceResult(StatusCodes.Status200OK, new
                {
                    mensagem = "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação."
                });
            }

            usuario.ResetSenhaToken = Guid.NewGuid().ToString("N");
            usuario.ResetSenhaExpiracao = DateTime.UtcNow.AddMinutes(15);
            await _context.SaveChangesAsync();

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                mensagem = "Link de recuperação gerado com sucesso.",
                token = usuario.ResetSenhaToken
            });
        }

        public async Task<ServiceResult> RedefinirSenhaAsync(RedefinirSenhaDto request)
        {
            var token = request.Token?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(request.NovaSenha))
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Token e nova senha são obrigatórios." });

            if (request.NovaSenha.Length < 6)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "A nova senha deve ter pelo menos 6 caracteres." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.ResetSenhaToken == token);

            if (usuario == null || usuario.ResetSenhaExpiracao == null || usuario.ResetSenhaExpiracao < DateTime.UtcNow)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Token inválido ou expirado." });

            usuario.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NovaSenha);
            usuario.ResetSenhaToken = null;
            usuario.ResetSenhaExpiracao = null;
            await _context.SaveChangesAsync();

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Senha redefinida com sucesso! Faça login com sua nova senha." });
        }

        private static string NormalizarTema(string? tema)
        {
            return tema?.Trim().ToLowerInvariant() switch
            {
                "light" => "light",
                "dark" => "dark",
                _ => "system"
            };
        }
    }
}
