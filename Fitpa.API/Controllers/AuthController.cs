using Fitpa.API.Data;
using Fitpa.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using OtpNet;
using Microsoft.AspNetCore.Authorization;

namespace Fitpa.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IConfiguration _configuration;

        public AuthController(AppDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        /*
         * Registro
         * Verifica se o e-mail/usuário já existe e cria a conta com a senha criptografada via BCrypt.
         */
        [HttpPost("registrar")]
        public async Task<IActionResult> Registrar([FromBody] RegistroDto request)
        {
            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            var username = string.IsNullOrWhiteSpace(request.Username)
                ? email
                : request.Username.Trim();

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(request.Password))
                return BadRequest(new { mensagem = "Preencha nome, e-mail e senha." });

            if (request.Password.Length < 6)
                return BadRequest(new { mensagem = "A senha deve ter pelo menos 6 caracteres." });

            var jaExiste = await _context.Usuarios.AnyAsync(u =>
                (u.Email != null && u.Email.ToLower() == email) ||
                u.Username.ToLower() == username.ToLower());

            if (jaExiste)
                return BadRequest(new { mensagem = "Já existe uma conta cadastrada com este e-mail ou usuário." });

            var usuario = new Usuario
            {
                Nome = nome,
                Email = email,
                Username = username,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
            };

            _context.Usuarios.Add(usuario);
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Conta criada com sucesso! Faça login para continuar." });
        }

        /*
         * Login
         * Valida credenciais (por e-mail ou username), verifica MFA quando necessário e retorna os tokens.
         */
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto request)
        {
            var identificador = request.Username?.Trim() ?? string.Empty;
            var identificadorLower = identificador.ToLowerInvariant();

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                u.Username.ToLower() == identificadorLower ||
                (u.Email != null && u.Email.ToLower() == identificadorLower));

            if (usuario == null || !BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
                return Unauthorized(new { mensagem = "Usuário ou senha inválidos." });

            bool isDispositivoConfiavel = false;
            if (!string.IsNullOrEmpty(request.TrustToken))
            {
                isDispositivoConfiavel = IsTrustTokenValido(request.TrustToken, usuario.Username);
            }

            bool setupMfaRequired = !usuario.IsMfaEnabled || string.IsNullOrEmpty(usuario.TotpSecret);

            if (usuario.IsMfaEnabled && !string.IsNullOrEmpty(usuario.TotpSecret) && !isDispositivoConfiavel)
            {
                if (string.IsNullOrEmpty(request.MfaCode))
                    return Unauthorized(new { requiresMfa = true, mensagem = "Código MFA obrigatório." });

                var totp = new Totp(Base32Encoding.ToBytes(usuario.TotpSecret));
                bool isValido = totp.VerifyTotp(request.MfaCode, out long timeStepMatched, window: new VerificationWindow(2, 2));

                if (!isValido)
                    return Unauthorized(new { mensagem = "Código MFA inválido." });
            }

            var token = CriarTokenJwt(usuario);

            var tokenHandler = new JwtSecurityTokenHandler();
            var key = Encoding.ASCII.GetBytes(_configuration["Jwt:Key"]!);
            var trustTokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, usuario.Username),
                    new Claim("TokenType", "MfaTrust")
                }),
                Expires = DateTime.UtcNow.AddDays(30),
                SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256Signature)
            };
            var trustToken = tokenHandler.WriteToken(tokenHandler.CreateToken(trustTokenDescriptor));

            var temaPreferido = NormalizarTema(usuario.TemaPreferido);

            return Ok(new { token, trustToken, setupMfaRequired, temaPreferido });
        }

        /*
         * Token JWT
         * Monta o token principal com as claims do usuário autenticado.
         */
        private string CriarTokenJwt(Usuario usuario)
        {
            var nomeExibicao = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome;

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
                new Claim(ClaimTypes.Name, nomeExibicao),
                new Claim("username", usuario.Username)
            };

            if (!string.IsNullOrWhiteSpace(usuario.Email))
            {
                claims.Add(new Claim(ClaimTypes.Email, usuario.Email));
            }

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256Signature);

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddDays(29), // Token expira em 29 dias
                SigningCredentials = creds,
                Issuer = _configuration["Jwt:Issuer"],
                Audience = _configuration["Jwt:Audience"]
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);

            return tokenHandler.WriteToken(token);
        }

        /*
         * Perfil do Usuário
         * Retorna os dados básicos do usuário autenticado e o status do MFA.
         */
        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> ObterPerfil()
        {
            var claimId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (claimId == null) return Unauthorized();
            var usuarioId = int.Parse(claimId);

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null) return NotFound("Usuário não encontrado.");

            return Ok(new
            {
                id = usuario.Id,
                username = usuario.Username,
                nome = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome,
                email = usuario.Email,
                isMfaEnabled = usuario.IsMfaEnabled,
                temaPreferido = NormalizarTema(usuario.TemaPreferido)
            });
        }

        /*
         * Preferência de Tema (System / Dark / Light)
         * Persiste o tema escolhido pelo usuário no banco para sincronização entre dispositivos.
         */
        [Authorize]
        [HttpPut("tema")]
        public async Task<IActionResult> AtualizarTema([FromBody] AtualizarTemaDto request)
        {
            var claimId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (claimId == null) return Unauthorized();
            var usuarioId = int.Parse(claimId);

            var temaNormalizado = request.Tema?.Trim().ToLowerInvariant();
            if (temaNormalizado != "dark" && temaNormalizado != "light" && temaNormalizado != "system")
                return BadRequest(new { mensagem = "Tema inválido. Use 'system', 'dark' ou 'light'." });

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null) return NotFound(new { mensagem = "Usuário não encontrado." });

            usuario.TemaPreferido = temaNormalizado;
            await _context.SaveChangesAsync();

            return Ok(new
            {
                temaPreferido = usuario.TemaPreferido,
                mensagem = "Preferência de tema atualizada."
            });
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

        /*
         * Edição de Perfil
         * Atualiza Nome e E-mail do usuário autenticado e emite um novo JWT com as Claims atualizadas.
         */
        [Authorize]
        [HttpPut("perfil")]
        public async Task<IActionResult> AtualizarPerfil([FromBody] AtualizarPerfilDto request)
        {
            var claimId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (claimId == null) return Unauthorized();
            var usuarioId = int.Parse(claimId);

            var nome = request.Nome?.Trim() ?? string.Empty;
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(nome) || string.IsNullOrWhiteSpace(email))
                return BadRequest(new { mensagem = "Preencha nome e e-mail." });

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null) return NotFound(new { mensagem = "Usuário não encontrado." });

            var emailEmUso = await _context.Usuarios.AnyAsync(u =>
                u.Id != usuarioId &&
                ((u.Email != null && u.Email.ToLower() == email) || u.Username.ToLower() == email));

            if (emailEmUso)
                return BadRequest(new { mensagem = "E-mail já em uso." });

            usuario.Nome = nome;
            usuario.Email = email;
            await _context.SaveChangesAsync();

            var novoToken = CriarTokenJwt(usuario);

            return Ok(new
            {
                mensagem = "Perfil atualizado com sucesso!",
                token = novoToken
            });
        }

        /*
         * Esqueci Minha Senha (Fluxo Simulado)
         * Gera token temporário de 15 minutos e retorna na resposta para simulação de e-mail.
         */
        [HttpPost("esqueci-senha")]
        public async Task<IActionResult> EsqueciSenha([FromBody] EsqueciSenhaDto request)
        {
            var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(email))
                return BadRequest(new { mensagem = "Informe o e-mail cadastrado." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                (u.Email != null && u.Email.ToLower() == email) ||
                u.Username.ToLower() == email);

            if (usuario == null)
            {
                // Retorna 200 OK mesmo quando não encontra para não vazar e-mails cadastrados
                return Ok(new { mensagem = "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação." });
            }

            usuario.ResetSenhaToken = Guid.NewGuid().ToString("N");
            usuario.ResetSenhaExpiracao = DateTime.UtcNow.AddMinutes(15);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                mensagem = "Link de recuperação gerado com sucesso.",
                token = usuario.ResetSenhaToken
            });
        }

        /*
         * Redefinir Senha
         * Valida o token e expiração, aplica hash BCrypt na nova senha e invalida o token.
         */
        [HttpPost("redefinir-senha")]
        public async Task<IActionResult> RedefinirSenha([FromBody] RedefinirSenhaDto request)
        {
            var token = request.Token?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(request.NovaSenha))
                return BadRequest(new { mensagem = "Token e nova senha são obrigatórios." });

            if (request.NovaSenha.Length < 6)
                return BadRequest(new { mensagem = "A nova senha deve ter pelo menos 6 caracteres." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.ResetSenhaToken == token);

            if (usuario == null || usuario.ResetSenhaExpiracao == null || usuario.ResetSenhaExpiracao < DateTime.UtcNow)
                return BadRequest(new { mensagem = "Token inválido ou expirado." });

            usuario.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NovaSenha);
            usuario.ResetSenhaToken = null;
            usuario.ResetSenhaExpiracao = null;
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Senha redefinida com sucesso! Faça login com sua nova senha." });
        }

        /*
         * Gerar MFA
         * Cria a chave secreta, salva no banco e devolve a URI do QR Code.
         */
        [Authorize]
        [HttpPost("mfa/gerar")]
        public async Task<IActionResult> GerarChaveMfa()
        {
            var claimId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (claimId == null) return Unauthorized();
            var usuarioId = int.Parse(claimId);

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null) return NotFound("Usuário não encontrado.");

            if (usuario.IsMfaEnabled)
                return BadRequest("MFA já está ativado para esta conta.");
            
            var secretKey = KeyGeneration.GenerateRandomKey(20);
            var base32Secret = Base32Encoding.ToString(secretKey);

            usuario.TotpSecret = base32Secret;
            await _context.SaveChangesAsync();

            var issuer = "FitPA";
            var uri = $"otpauth://totp/{issuer}:{usuario.Username}?secret={base32Secret}&issuer={issuer}";

            return Ok(new
            {
                mensagem = "Chave gerada. Escaneie o QR Code no app Authenticator.",
                qrCodeUri = uri,
                chaveManual = base32Secret
            });
        }

        /*
         * Ativar MFA
         * Valida o código informado e marca o MFA como ativo para o usuário.
         */
        [Authorize]
        [HttpPost("mfa/ativar")]
        public async Task<IActionResult> AtivarMfa([FromBody] MfaAtivarDto request)
        {
            var claimId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (claimId == null) return Unauthorized();
            var usuarioId = int.Parse(claimId);

            var usuario = await _context.Usuarios.FindAsync(usuarioId);
            if (usuario == null || string.IsNullOrEmpty(usuario.TotpSecret))
                return BadRequest("MFA não foi iniciado.");

            var totp = new Totp(Base32Encoding.ToBytes(usuario.TotpSecret));

            bool isValido = totp.VerifyTotp(request.Codigo, out long timeStepMatched, window: new VerificationWindow(2, 2));

            if (!isValido) return BadRequest("Código MFA inválido.");

            usuario.IsMfaEnabled = true;
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "MFA ativado com sucesso." });
        }

        /*
         * Trust Token
         * Valida se o token informado pertence ao usuário e ainda está dentro do prazo.
         */
        private bool IsTrustTokenValido(string token, string username)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var key = Encoding.ASCII.GetBytes(_configuration["Jwt:Key"]!);

                var principal = tokenHandler.ValidateToken(token, new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                }, out _);

                var tokenUsername = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var tokenType = principal.FindFirst("TokenType")?.Value;

                return tokenUsername == username && tokenType == "MfaTrust";
            }
            catch (Exception ex)
            {
                Console.WriteLine($"\n[FALHA TRUST TOKEN]: {ex.Message}\n");
                return false;
            }
        }
    }
}