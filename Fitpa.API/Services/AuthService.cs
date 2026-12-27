using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;
using System.Text;
using System.Text.Json;

namespace Fitpa.API.Services
{
    public interface IAuthService
    {
        Task<ServiceResult> RegistrarAsync(RegistroDto request, CancellationToken ct = default);
        Task<ServiceResult> LoginAsync(LoginDto request, string? dispositivo = null, CancellationToken ct = default);
        Task<ServiceResult> RenovarTokenAsync(RefreshTokenRequestDto request, string? dispositivo = null, CancellationToken ct = default);
        Task<ServiceResult> LogoutAsync(int usuarioId, LogoutRequestDto request, CancellationToken ct = default);
        Task<List<SessaoAtivaDto>> ListarSessoesAtivasAsync(int usuarioId, string? refreshTokenAtual = null, CancellationToken ct = default);
        Task<ServiceResult> RevogarSessaoAsync(int usuarioId, int sessaoId, CancellationToken ct = default);
        Task<ServiceResult> RevogarTodasSessoesAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult> ObterPerfilAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult> AtualizarTemaAsync(int usuarioId, AtualizarTemaDto request, CancellationToken ct = default);
        Task<ServiceResult> AtualizarMetaSemanalAsync(int usuarioId, AtualizarMetaSemanalDto request, CancellationToken ct = default);
        Task<ServiceResult> AtualizarPerfilAsync(int usuarioId, AtualizarPerfilDto request, CancellationToken ct = default);
        Task<ServiceResult> EsqueciSenhaAsync(EsqueciSenhaDto request, CancellationToken ct = default);
        Task<ServiceResult> RedefinirSenhaAsync(RedefinirSenhaDto request, CancellationToken ct = default);
        Task<byte[]?> ExportarDadosLgpdAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult> ExcluirContaAsync(int usuarioId, ExcluirContaDto request, CancellationToken ct = default);
    }

    /*
     * Serviço de Autenticação e Governança de Conta
     */
    public class AuthService : IAuthService
    {
        private static readonly DateOnly DataNascimentoMinima = new(1920, 1, 1);

        private static readonly Dictionary<string, string> SexosPermitidos = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Masculino"] = "Masculino",
            ["Feminino"] = "Feminino",
            ["Outro"] = "Outro",
            ["PrefiroNaoInformar"] = "PrefiroNaoInformar"
        };

        private static readonly HashSet<string> AvatarCoresPermitidas = new(StringComparer.OrdinalIgnoreCase)
        {
            "#9333EA", // Roxo FIT-PA
            "#4F46E5", // Índigo
            "#0E7490", // Ciano
            "#047857", // Esmeralda
            "#B45309", // Âmbar
            "#BE185D", // Rosa
            "#DC2626", // Coral / Vermelho
            "#334155"  // Grafite
        };

        private static readonly HashSet<string> AvatarIconesPermitidos = new(StringComparer.OrdinalIgnoreCase)
        {
            "haltere",
            "fogo",
            "raio",
            "coroa",
            "alvo",
            "foguete",
            "escudo",
            "trofeu"
        };

        private readonly AppDbContext _context;
        private readonly ITokenService _tokenService;
        private readonly IAdminAccessService? _adminAccess;
        private readonly IEmailService? _emailService;
        private readonly IHostEnvironment? _env;

        public AuthService(
            AppDbContext context,
            ITokenService tokenService,
            IAdminAccessService? adminAccess = null,
            IEmailService? emailService = null,
            IHostEnvironment? env = null)
        {
            _context = context;
            _tokenService = tokenService;
            _adminAccess = adminAccess;
            _emailService = emailService;
            _env = env;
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

        public async Task<ServiceResult> LoginAsync(LoginDto request, string? dispositivo = null, CancellationToken ct = default)
        {
            var identificador = request.Username?.Trim() ?? string.Empty;
            var identificadorLower = identificador.ToLowerInvariant();

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u =>
                u.Email == identificadorLower ||
                u.Username.ToLower() == identificadorLower, ct);

            if (usuario == null || !BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
                return new ServiceResult(StatusCodes.Status401Unauthorized, new MensagemResponseDto { Mensagem = "Usuário ou senha inválidos." });

            var token = _tokenService.CriarTokenJwt(usuario);
            var refreshRaw = await CriarEPersistirRefreshTokenAsync(usuario.Id, dispositivo, ct);
            var temaPreferido = NormalizarTema(usuario.TemaPreferido);

            return new ServiceResult(StatusCodes.Status200OK, new AuthLoginResponseDto
            {
                Token = token,
                RefreshToken = refreshRaw,
                TrustToken = string.Empty,
                SetupMfaRequired = false,
                TemaPreferido = temaPreferido,
                AvatarTipo = NormalizarAvatarTipo(usuario.AvatarTipo),
                AvatarValor = NormalizarAvatarValorSeguro(usuario.AvatarTipo, usuario.AvatarValor)
            });
        }

        public async Task<ServiceResult> RenovarTokenAsync(RefreshTokenRequestDto request, string? dispositivo = null, CancellationToken ct = default)
        {
            var raw = request.RefreshToken?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(raw))
                return new ServiceResult(StatusCodes.Status401Unauthorized, new MensagemResponseDto { Mensagem = "Refresh token inválido." });

            var hash = _tokenService.ComputarHashRefreshToken(raw);
            var existente = await _context.RefreshTokens
                .Include(rt => rt.Usuario)
                .FirstOrDefaultAsync(rt => rt.TokenHash == hash, ct);

            if (existente == null || existente.RevogadoEmUtc.HasValue || existente.ExpiraEmUtc <= DateTime.UtcNow)
                return new ServiceResult(StatusCodes.Status401Unauthorized, new MensagemResponseDto { Mensagem = "Sessão expirada ou revogada. Faça login novamente." });

            // Rotação segura: revoga o token anterior e emite um novo par
            Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null;
            if (_context.Database.IsRelational())
                transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);

            try
            {
                existente.RevogadoEmUtc = DateTime.UtcNow;

                var novoRefreshRaw = _tokenService.GerarRefreshTokenRaw();
                var novoRefresh = new RefreshToken
                {
                    UsuarioId = existente.UsuarioId,
                    TokenHash = _tokenService.ComputarHashRefreshToken(novoRefreshRaw),
                    Dispositivo = NormalizarDispositivo(dispositivo ?? existente.Dispositivo),
                    CriadoEmUtc = DateTime.UtcNow,
                    ExpiraEmUtc = DateTime.UtcNow.AddDays(30)
                };

                _context.RefreshTokens.Add(novoRefresh);
                await _context.SaveChangesAsync(ct);

                var novoJwt = _tokenService.CriarTokenJwt(existente.Usuario);

                if (transaction != null)
                    await transaction.CommitAsync(ct);

                return new ServiceResult(StatusCodes.Status200OK, new AuthLoginResponseDto
                {
                    Token = novoJwt,
                    RefreshToken = novoRefreshRaw,
                    TrustToken = string.Empty,
                    SetupMfaRequired = false,
                    TemaPreferido = NormalizarTema(existente.Usuario.TemaPreferido),
                    AvatarTipo = NormalizarAvatarTipo(existente.Usuario.AvatarTipo),
                    AvatarValor = NormalizarAvatarValorSeguro(existente.Usuario.AvatarTipo, existente.Usuario.AvatarValor)
                });
            }
            catch
            {
                if (transaction != null)
                    await transaction.RollbackAsync(ct);
                throw;
            }
            finally
            {
                if (transaction != null)
                    await transaction.DisposeAsync();
            }
        }

        public async Task<ServiceResult> LogoutAsync(int usuarioId, LogoutRequestDto request, CancellationToken ct = default)
        {
            var raw = request.RefreshToken?.Trim();
            if (!string.IsNullOrWhiteSpace(raw))
            {
                var hash = _tokenService.ComputarHashRefreshToken(raw);
                var sessao = await _context.RefreshTokens
                    .FirstOrDefaultAsync(rt => rt.TokenHash == hash && rt.UsuarioId == usuarioId && rt.RevogadoEmUtc == null, ct);

                if (sessao != null)
                {
                    sessao.RevogadoEmUtc = DateTime.UtcNow;
                    await _context.SaveChangesAsync(ct);
                }
            }

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Logout realizado com sucesso." });
        }

        public async Task<List<SessaoAtivaDto>> ListarSessoesAtivasAsync(int usuarioId, string? refreshTokenAtual = null, CancellationToken ct = default)
        {
            var agora = DateTime.UtcNow;
            var hashAtual = !string.IsNullOrWhiteSpace(refreshTokenAtual)
                ? _tokenService.ComputarHashRefreshToken(refreshTokenAtual.Trim())
                : null;

            return await _context.RefreshTokens
                .AsNoTracking()
                .Where(rt => rt.UsuarioId == usuarioId && rt.RevogadoEmUtc == null && rt.ExpiraEmUtc > agora)
                .OrderByDescending(rt => rt.CriadoEmUtc)
                .Select(rt => new SessaoAtivaDto
                {
                    Id = rt.Id,
                    Dispositivo = rt.Dispositivo,
                    CriadoEmUtc = rt.CriadoEmUtc,
                    ExpiraEmUtc = rt.ExpiraEmUtc,
                    IsAtual = hashAtual != null && rt.TokenHash == hashAtual
                })
                .ToListAsync(ct);
        }

        public async Task<ServiceResult> RevogarSessaoAsync(int usuarioId, int sessaoId, CancellationToken ct = default)
        {
            var sessao = await _context.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.Id == sessaoId && rt.UsuarioId == usuarioId && rt.RevogadoEmUtc == null, ct);

            if (sessao == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Sessão não encontrada." });

            sessao.RevogadoEmUtc = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Sessão revogada com sucesso." });
        }

        public async Task<ServiceResult> RevogarTodasSessoesAsync(int usuarioId, CancellationToken ct = default)
        {
            var ativas = await _context.RefreshTokens
                .Where(rt => rt.UsuarioId == usuarioId && rt.RevogadoEmUtc == null)
                .ToListAsync(ct);

            var agora = DateTime.UtcNow;
            foreach (var s in ativas)
            {
                s.RevogadoEmUtc = agora;
            }

            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Todas as sessões foram revogadas." });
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
                IsAdmin = _adminAccess?.EhAdminEmail(usuario.Email) ?? false,
                TemaPreferido = NormalizarTema(usuario.TemaPreferido),
                MetaSemanalTreinos = Math.Clamp(usuario.MetaSemanalTreinos <= 0 ? 4 : usuario.MetaSemanalTreinos, 1, 7),
                DataNascimento = usuario.DataNascimento,
                Sexo = usuario.Sexo,
                AvatarTipo = NormalizarAvatarTipo(usuario.AvatarTipo),
                AvatarValor = NormalizarAvatarValorSeguro(usuario.AvatarTipo, usuario.AvatarValor)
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

        public async Task<ServiceResult> AtualizarMetaSemanalAsync(int usuarioId, AtualizarMetaSemanalDto request, CancellationToken ct = default)
        {
            if (request.MetaSemanalTreinos < 1 || request.MetaSemanalTreinos > 7)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "A meta semanal deve estar entre 1 e 7 treinos por semana." });

            var usuario = await _context.Usuarios.FindAsync(new object[] { usuarioId }, ct);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

            usuario.MetaSemanalTreinos = request.MetaSemanalTreinos;
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                metaSemanalTreinos = usuario.MetaSemanalTreinos,
                mensagem = $"Meta semanal atualizada para {usuario.MetaSemanalTreinos}x por semana."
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

            if (request.DataNascimento.HasValue)
            {
                var hoje = DateOnly.FromDateTime(DateTime.UtcNow);
                if (request.DataNascimento.Value > hoje || request.DataNascimento.Value < DataNascimentoMinima)
                {
                    return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                    {
                        Mensagem = "Data de nascimento inválida. Informe uma data entre 1920 e hoje."
                    });
                }
            }

            string? sexoNormalizado = null;
            if (!string.IsNullOrWhiteSpace(request.Sexo))
            {
                if (!SexosPermitidos.TryGetValue(request.Sexo.Trim(), out var sexoCanonico))
                {
                    return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                    {
                        Mensagem = "Valor de sexo inválido."
                    });
                }
                sexoNormalizado = sexoCanonico;
            }

            var avatarTipoFinal = NormalizarAvatarTipo(usuario.AvatarTipo);
            var avatarValorFinal = NormalizarAvatarValorSeguro(usuario.AvatarTipo, usuario.AvatarValor);

            if (!string.IsNullOrWhiteSpace(request.AvatarTipo) || !string.IsNullOrWhiteSpace(request.AvatarValor))
            {
                var tipoInformado = string.IsNullOrWhiteSpace(request.AvatarTipo)
                    ? avatarTipoFinal
                    : request.AvatarTipo.Trim().ToLowerInvariant();

                if (tipoInformado != "inicial" && tipoInformado != "icone")
                {
                    return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                    {
                        Mensagem = "Tipo de avatar inválido. Use 'inicial' ou 'icone'."
                    });
                }

                var valorInformado = request.AvatarValor?.Trim() ?? string.Empty;
                if (tipoInformado == "inicial")
                {
                    if (string.IsNullOrWhiteSpace(valorInformado))
                    {
                        valorInformado = "#9333EA";
                    }
                    else if (!AvatarCoresPermitidas.Contains(valorInformado))
                    {
                        return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                        {
                            Mensagem = "Cor de avatar inválida."
                        });
                    }
                    avatarValorFinal = valorInformado.ToUpperInvariant();
                }
                else
                {
                    if (!AvatarIconesPermitidos.Contains(valorInformado))
                    {
                        return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                        {
                            Mensagem = "Ícone de avatar inválido."
                        });
                    }
                    avatarValorFinal = valorInformado.ToLowerInvariant();
                }

                avatarTipoFinal = tipoInformado;
            }

            usuario.Nome = nome;
            usuario.Email = email;
            usuario.DataNascimento = request.DataNascimento;
            usuario.Sexo = sexoNormalizado;
            usuario.AvatarTipo = avatarTipoFinal;
            usuario.AvatarValor = avatarValorFinal;
            await _context.SaveChangesAsync(ct);

            var novoToken = _tokenService.CriarTokenJwt(usuario);

            return new ServiceResult(StatusCodes.Status200OK, new AtualizarPerfilResponseDto
            {
                Mensagem = "Perfil atualizado com sucesso!",
                Token = novoToken,
                DataNascimento = usuario.DataNascimento,
                Sexo = usuario.Sexo,
                AvatarTipo = usuario.AvatarTipo,
                AvatarValor = usuario.AvatarValor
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

            var mensagemPadrao = "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.";

            // 1. Prioridade: envio real via Resend (sem nunca expor o token na resposta HTTP)
            if (_emailService != null && _emailService.EstaConfigurado && !string.IsNullOrWhiteSpace(usuario.Email))
            {
                var nome = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome;
                await _emailService.EnviarRecuperacaoSenhaAsync(usuario.Email, nome, usuario.ResetSenhaToken, ct);
                return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = mensagemPadrao });
            }

            // 2. Fallback seguro: simulação local permitida APENAS em ambiente Development
            if (_env != null && _env.IsDevelopment())
            {
                return new ServiceResult(StatusCodes.Status200OK, new
                {
                    mensagem = "Link de recuperação gerado (modo desenvolvimento).",
                    token = usuario.ResetSenhaToken
                });
            }

            // 3. Produção sem provedor de e-mail configurado: nunca vaza o token no corpo JSON
            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = mensagemPadrao });
        }

        public async Task<byte[]?> ExportarDadosLgpdAsync(int usuarioId, CancellationToken ct = default)
        {
            var usuario = await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => new
                {
                    u.Id,
                    u.Username,
                    u.Nome,
                    u.Email,
                    u.TemaPreferido,
                    DataNascimento = u.DataNascimento.HasValue ? u.DataNascimento.Value.ToString("yyyy-MM-dd") : null,
                    u.Sexo,
                    u.AvatarTipo,
                    u.AvatarValor
                })
                .FirstOrDefaultAsync(ct);

            if (usuario == null)
                return null;

            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => new { p.Id, Data = p.Data.ToString("yyyy-MM-dd"), p.Peso })
                .ToListAsync(ct);

            var medidas = await _context.MedidasCorporais
                .AsNoTracking()
                .Where(m => m.UsuarioId == usuarioId)
                .OrderByDescending(m => m.Data)
                .Select(m => new
                {
                    m.Id,
                    Data = m.Data.ToString("yyyy-MM-dd"),
                    m.AlturaCm,
                    m.CinturaCm,
                    m.AbdomenCm,
                    m.ToraxCm,
                    m.BracoDireitoCm,
                    m.BracoEsquerdoCm,
                    m.CoxaDireitaCm,
                    m.CoxaEsquerdaCm
                })
                .ToListAsync(ct);

            var exerciciosCustomizados = await _context.Exercicios
                .AsNoTracking()
                .Where(e => e.UsuarioId == usuarioId)
                .OrderBy(e => e.Nome)
                .Select(e => new { e.Id, e.Nome, e.GrupoMuscular, e.Tipo, e.ProgressaoInversa, e.Tags })
                .ToListAsync(ct);

            var rotinas = await _context.Rotinas
                .AsNoTracking()
                .Where(r => r.UsuarioId == usuarioId)
                .OrderBy(r => r.Nome)
                .Select(r => new
                {
                    r.Id,
                    r.Nome,
                    r.DiaDaSemana,
                    Exercicios = _context.RotinasExercicios
                        .Where(re => re.RotinaId == r.Id)
                        .OrderBy(re => re.Ordem)
                        .Select(re => new
                        {
                            re.ExercicioId,
                            NomeExercicio = re.Exercicio.Nome,
                            re.Ordem,
                            re.Series,
                            re.DuracaoMinutos,
                            re.DistanciaKm,
                            re.Nivel
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            var treinos = await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .OrderByDescending(t => t.Data)
                .Select(t => new
                {
                    t.Id,
                    Data = t.Data.Date.ToString("yyyy-MM-dd"),
                    t.DuracaoTotalSegundos,
                    t.TempoDescansoSegundos,
                    Exercicios = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new
                        {
                            te.ExercicioId,
                            NomeExercicio = te.Exercicio.Nome,
                            GrupoMuscular = te.Exercicio.GrupoMuscular,
                            Tipo = te.Exercicio.Tipo,
                            te.Ordem,
                            te.DuracaoMinutos,
                            te.DistanciaKm,
                            te.Nivel,
                            Series = te.Series
                                .OrderBy(s => s.Id)
                                .Select(s => new
                                {
                                    s.Repeticoes,
                                    s.Peso,
                                    s.DuracaoSegundos,
                                    s.TipoSerie,
                                    s.Rpe,
                                    s.Nota,
                                    s.Concluida
                                })
                                .ToList()
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            var feedbacks = await _context.Feedbacks
                .AsNoTracking()
                .Where(f => f.UsuarioId == usuarioId)
                .OrderByDescending(f => f.CriadoEmUtc)
                .Select(f => new { f.Id, f.Tipo, f.Mensagem, f.RotaOrigem, f.CriadoEmUtc })
                .ToListAsync(ct);

            var payload = new
            {
                ExportadoEmUtc = DateTime.UtcNow,
                Plataforma = "FIT-PA",
                Finalidade = "Portabilidade de dados pessoais (LGPD)",
                Usuario = usuario,
                Resumo = new
                {
                    TotalTreinos = treinos.Count,
                    TotalRotinas = rotinas.Count,
                    TotalPesagens = pesagens.Count,
                    TotalMedidasCorporais = medidas.Count,
                    TotalExerciciosCustomizados = exerciciosCustomizados.Count,
                    TotalFeedbacks = feedbacks.Count
                },
                Pesagens = pesagens,
                MedidasCorporais = medidas,
                ExerciciosCustomizados = exerciciosCustomizados,
                Rotinas = rotinas,
                Treinos = treinos,
                Feedbacks = feedbacks
            };

            var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions
            {
                WriteIndented = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            });

            return Encoding.UTF8.GetBytes(json);
        }

        public async Task<ServiceResult> ExcluirContaAsync(int usuarioId, ExcluirContaDto request, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(request.SenhaAtual))
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Informe sua senha atual para confirmar a exclusão." });

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == usuarioId, ct);
            if (usuario == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

            if (!BCrypt.Net.BCrypt.Verify(request.SenhaAtual, usuario.PasswordHash))
                return new ServiceResult(StatusCodes.Status401Unauthorized, new MensagemResponseDto { Mensagem = "Senha atual incorreta." });

            Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null;
            if (_context.Database.IsRelational())
                transaction = await _context.Database.BeginTransactionAsync(ct);

            try
            {
                var rotinasUsuario = await _context.Rotinas
                    .Where(r => r.UsuarioId == usuarioId)
                    .ToListAsync(ct);

                if (rotinasUsuario.Count > 0)
                {
                    var rotinaIds = rotinasUsuario.Select(r => r.Id).ToList();
                    var vinculos = await _context.RotinasExercicios
                        .Where(re => rotinaIds.Contains(re.RotinaId))
                        .ToListAsync(ct);
                    _context.RotinasExercicios.RemoveRange(vinculos);
                    _context.Rotinas.RemoveRange(rotinasUsuario);
                }

                _context.Usuarios.Remove(usuario);
                await _context.SaveChangesAsync(ct);

                if (transaction != null)
                    await transaction.CommitAsync(ct);

                return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto
                {
                    Mensagem = "Conta e todos os dados associados foram excluídos permanentemente."
                });
            }
            catch
            {
                if (transaction != null)
                    await transaction.RollbackAsync(ct);
                throw;
            }
            finally
            {
                if (transaction != null)
                    await transaction.DisposeAsync();
            }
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

        private async Task<string> CriarEPersistirRefreshTokenAsync(int usuarioId, string? dispositivo, CancellationToken ct)
        {
            var raw = _tokenService.GerarRefreshTokenRaw();
            var registro = new RefreshToken
            {
                UsuarioId = usuarioId,
                TokenHash = _tokenService.ComputarHashRefreshToken(raw),
                Dispositivo = NormalizarDispositivo(dispositivo),
                CriadoEmUtc = DateTime.UtcNow,
                ExpiraEmUtc = DateTime.UtcNow.AddDays(30)
            };

            _context.RefreshTokens.Add(registro);
            await _context.SaveChangesAsync(ct);
            return raw;
        }

        private static string NormalizarDispositivo(string? userAgent)
        {
            if (string.IsNullOrWhiteSpace(userAgent))
                return "Navegador · Dispositivo";

            var limpo = userAgent.Trim();

            var navegador = "Navegador";
            if (limpo.Contains("Edg/", StringComparison.OrdinalIgnoreCase) || limpo.Contains("Edge/", StringComparison.OrdinalIgnoreCase))
                navegador = "Edge";
            else if (limpo.Contains("OPR/", StringComparison.OrdinalIgnoreCase) || limpo.Contains("Opera", StringComparison.OrdinalIgnoreCase))
                navegador = "Opera";
            else if (limpo.Contains("Firefox/", StringComparison.OrdinalIgnoreCase) || limpo.Contains("FxiOS", StringComparison.OrdinalIgnoreCase))
                navegador = "Firefox";
            else if (limpo.Contains("Chrome/", StringComparison.OrdinalIgnoreCase) || limpo.Contains("CriOS", StringComparison.OrdinalIgnoreCase))
                navegador = "Chrome";
            else if (limpo.Contains("Safari/", StringComparison.OrdinalIgnoreCase))
                navegador = "Safari";

            var sistema = "Web";
            if (limpo.Contains("Android", StringComparison.OrdinalIgnoreCase))
                sistema = "Android";
            else if (limpo.Contains("iPhone", StringComparison.OrdinalIgnoreCase) || limpo.Contains("iPad", StringComparison.OrdinalIgnoreCase))
                sistema = "iOS";
            else if (limpo.Contains("Windows", StringComparison.OrdinalIgnoreCase))
                sistema = "Windows";
            else if (limpo.Contains("Mac OS", StringComparison.OrdinalIgnoreCase) || limpo.Contains("Macintosh", StringComparison.OrdinalIgnoreCase))
                sistema = "macOS";
            else if (limpo.Contains("Linux", StringComparison.OrdinalIgnoreCase))
                sistema = "Linux";

            return $"{navegador} · {sistema}";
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

        private static string NormalizarAvatarTipo(string? tipo)
        {
            return string.Equals(tipo?.Trim(), "icone", StringComparison.OrdinalIgnoreCase)
                ? "icone"
                : "inicial";
        }

        private static string NormalizarAvatarValorSeguro(string? tipo, string? valor)
        {
            var tipoNorm = NormalizarAvatarTipo(tipo);
            var limpo = valor?.Trim() ?? string.Empty;

            if (tipoNorm == "icone")
            {
                return AvatarIconesPermitidos.Contains(limpo) ? limpo.ToLowerInvariant() : "haltere";
            }

            return AvatarCoresPermitidas.Contains(limpo) ? limpo.ToUpperInvariant() : "#9333EA";
        }
    }
}
