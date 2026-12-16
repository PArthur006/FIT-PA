using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;
// [MFA STANDBY] using OtpNet;

namespace Fitpa.API.Services
{
    public interface IAuthService
    {
        Task<ServiceResult> RegistrarAsync(RegistroDto request, CancellationToken ct = default);
        Task<ServiceResult> LoginAsync(LoginDto request, CancellationToken ct = default);
        Task<ServiceResult> ObterPerfilAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult> AtualizarTemaAsync(int usuarioId, AtualizarTemaDto request, CancellationToken ct = default);
        Task<ServiceResult> AtualizarPerfilAsync(int usuarioId, AtualizarPerfilDto request, CancellationToken ct = default);
        Task<ServiceResult> EsqueciSenhaAsync(EsqueciSenhaDto request, CancellationToken ct = default);
        Task<ServiceResult> RedefinirSenhaAsync(RedefinirSenhaDto request, CancellationToken ct = default);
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

        public async Task<ServiceResult> RegistrarAsync(RegistroDto request, CancellationToken ct = default)
        {
            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            var username = string.IsNullOrWhiteSpace(request.Username)
                ? email
                : request.Username.Trim();

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(request.Password))
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Preencha nome, e-mail e senha." });

            if (request.Password.Length < 6)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "A senha deve ter pelo menos 6 caracteres." });

            var jaExiste = await _context.Usuarios.AnyAsync(u =>
                u.Email == email ||
                u.Username.ToLower() == username.ToLower(), ct);

            if (jaExiste)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Já existe uma conta cadastrada com este e-mail ou usuário." });

            var usuario = new Usuario
            {
                Nome = nome,
                Email = email,
                Username = username,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
            };

            _context.Usuarios.Add(usuario);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Conta criada com sucesso! Faça login para continuar." });
        }

        public async Task<ServiceResult> LoginAsync(LoginDto request, CancellationToken ct = default)
        {
            var identificador = request.Username?.Trim() ?? string.Empty;
            var identificadorLower = identificador.ToLowerInvariant();

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                u.Email == identificadorLower ||
                u.Username.ToLower() == identificadorLower, ct);

            if (usuario == null || !BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
                return new ServiceResult(StatusCodes.Status401Unauthorized, new MensagemResponseDto { Mensagem = "Usuário ou senha inválidos." });

            /*
             * [MFA STANDBY] Verificação TOTP / TrustToken desativada temporariamente.
             * ...
             */

            var token = _tokenService.CriarTokenJwt(usuario);
            var temaPreferido = NormalizarTema(usuario.TemaPreferido);

            return new ServiceResult(StatusCodes.Status200OK, new AuthLoginResponseDto
            {
                Token = token,
                TrustToken = string.Empty,
                SetupMfaRequired = false,
                TemaPreferido = temaPreferido
            });
        }

        public async Task<ServiceResult> ObterPerfilAsync(int usuarioId, CancellationToken ct = default)
        {
            var usuario = await _context.Usuarios
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Id == usuarioId, ct);

            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

            return new ServiceResult(StatusCodes.Status200OK, new PerfilResponseDto
            {
                Id = usuario.Id,
                Username = usuario.Username,
                Nome = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome,
                Email = usuario.Email,
                IsMfaEnabled = usuario.IsMfaEnabled,
                TemaPreferido = NormalizarTema(usuario.TemaPreferido)
            });
        }

        public async Task<ServiceResult> AtualizarTemaAsync(int usuarioId, AtualizarTemaDto request, CancellationToken ct = default)
        {
            var temaNormalizado = request.Tema?.Trim().ToLowerInvariant();
            if (temaNormalizado != "dark" && temaNormalizado != "light" && temaNormalizado != "system")
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Tema inválido. Use 'system', 'dark' ou 'light'." });

            var usuario = await _context.Usuarios.FindAsync(new object[] { usuarioId }, ct);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

            usuario.TemaPreferido = temaNormalizado;
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new AtualizarTemaResponseDto
            {
                TemaPreferido = usuario.TemaPreferido,
                Mensagem = "Preferência de tema atualizada."
            });
        }

        public async Task<ServiceResult> AtualizarPerfilAsync(int usuarioId, AtualizarPerfilDto request, CancellationToken ct = default)
        {
            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email))
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Preencha nome e e-mail." });

            var usuario = await _context.Usuarios.FindAsync(new object[] { usuarioId }, ct);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

            var emailEmUso = await _context.Usuarios.AnyAsync(u =>
                u.Id != usuarioId &&
                (u.Email == email || u.Username.ToLower() == email), ct);

            if (emailEmUso)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "E-mail já em uso." });

            usuario.Nome = nome;
            usuario.Email = email;
            await _context.SaveChangesAsync(ct);

            var novoToken = _tokenService.CriarTokenJwt(usuario);

            return new ServiceResult(StatusCodes.Status200OK, new AtualizarPerfilResponseDto
            {
                Mensagem = "Perfil atualizado com sucesso!",
                Token = novoToken
            });
        }

        public async Task<ServiceResult> EsqueciSenhaAsync(EsqueciSenhaDto request, CancellationToken ct = default)
        {
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(email))
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Informe o e-mail cadastrado." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                u.Email == email ||
                u.Username.ToLower() == email, ct);

            if (usuario == null)
            {
                return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto
                {
                    Mensagem = "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação."
                });
            }

            usuario.ResetSenhaToken = Guid.NewGuid().ToString("N");
            usuario.ResetSenhaExpiracao = DateTime.UtcNow.AddMinutes(15);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                mensagem = "Link de recuperação gerado com sucesso.",
                token = usuario.ResetSenhaToken
            });
        }

        public async Task<ServiceResult> RedefinirSenhaAsync(RedefinirSenhaDto request, CancellationToken ct = default)
        {
            var token = request.Token?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(request.NovaSenha))
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Token e nova senha são obrigatórios." });

            if (request.NovaSenha.Length < 6)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "A nova senha deve ter pelo menos 6 caracteres." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.ResetSenhaToken == token, ct);

            if (usuario == null || usuario.ResetSenhaExpiracao == null || usuario.ResetSenhaExpiracao < DateTime.UtcNow)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Token inválido ou expirado." });

            usuario.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NovaSenha);
            usuario.ResetSenhaToken = null;
            usuario.ResetSenhaExpiracao = null;
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Senha redefinida com sucesso! Faça login com sua nova senha." });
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
