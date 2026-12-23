using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IFeedbackService
    {
        Task<ServiceResult> CriarAsync(int usuarioId, FeedbackCreateDto dto, CancellationToken ct = default);
        Task<ServiceResult> ListarTodosAdminAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult?> DeletarAdminAsync(int usuarioId, int id, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio de Feedbacks do Aplicativo
     * Qualquer usuário autenticado pode registrar feedbacks ("Erro", "Melhoria", "Elogio").
     * A listagem global e a exclusão são restritas exclusivamente ao e-mail administrador.
     */
    public class FeedbackService : IFeedbackService
    {
        public const string AdminEmail = "inuteis06@gmail.com";

        private static readonly Dictionary<string, string> TiposPermitidos = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Erro"] = "Erro",
            ["Melhoria"] = "Melhoria",
            ["Elogio"] = "Elogio"
        };

        private readonly AppDbContext _context;

        public FeedbackService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<ServiceResult> CriarAsync(int usuarioId, FeedbackCreateDto dto, CancellationToken ct = default)
        {
            var tipoInformado = dto.Tipo?.Trim() ?? string.Empty;
            if (!TiposPermitidos.TryGetValue(tipoInformado, out var tipoNormalizado))
            {
                return new ServiceResult(
                    StatusCodes.Status400BadRequest,
                    new MensagemResponseDto { Mensagem = "Tipo de feedback inválido. Escolha entre Erro, Melhoria ou Elogio." });
            }

            var mensagemLimpa = dto.Mensagem?.Trim() ?? string.Empty;
            if (mensagemLimpa.Length < 3)
            {
                return new ServiceResult(
                    StatusCodes.Status400BadRequest,
                    new MensagemResponseDto { Mensagem = "A mensagem do feedback deve conter pelo menos 3 caracteres." });
            }

            var autor = await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => new { u.Id, u.Nome, u.Username, u.Email })
                .FirstOrDefaultAsync(ct);

            if (autor == null)
            {
                return new ServiceResult(
                    StatusCodes.Status404NotFound,
                    new MensagemResponseDto { Mensagem = "Usuário não encontrado." });
            }

            var feedback = new Feedback
            {
                UsuarioId = usuarioId,
                Tipo = tipoNormalizado,
                Mensagem = mensagemLimpa,
                RotaOrigem = string.IsNullOrWhiteSpace(dto.RotaOrigem) ? null : dto.RotaOrigem.Trim(),
                CriadoEmUtc = DateTime.UtcNow
            };

            _context.Feedbacks.Add(feedback);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status201Created, new FeedbackResponseDto
            {
                Id = feedback.Id,
                UsuarioId = feedback.UsuarioId,
                AutorNome = string.IsNullOrWhiteSpace(autor.Nome) ? autor.Username : autor.Nome,
                AutorEmail = autor.Email,
                Tipo = feedback.Tipo,
                Mensagem = feedback.Mensagem,
                RotaOrigem = feedback.RotaOrigem,
                CriadoEmUtc = feedback.CriadoEmUtc
            });
        }

        public async Task<ServiceResult> ListarTodosAdminAsync(int usuarioId, CancellationToken ct = default)
        {
            if (!await EhAdminAsync(usuarioId, ct))
            {
                return new ServiceResult(
                    StatusCodes.Status403Forbidden,
                    new MensagemResponseDto { Mensagem = "Acesso restrito ao administrador do aplicativo." });
            }

            var lista = await _context.Feedbacks
                .AsNoTracking()
                .OrderByDescending(f => f.CriadoEmUtc)
                .ThenByDescending(f => f.Id)
                .Select(f => new FeedbackResponseDto
                {
                    Id = f.Id,
                    UsuarioId = f.UsuarioId,
                    AutorNome = string.IsNullOrWhiteSpace(f.Usuario.Nome) ? f.Usuario.Username : f.Usuario.Nome!,
                    AutorEmail = f.Usuario.Email,
                    Tipo = f.Tipo,
                    Mensagem = f.Mensagem,
                    RotaOrigem = f.RotaOrigem,
                    CriadoEmUtc = f.CriadoEmUtc
                })
                .ToListAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, lista);
        }

        public async Task<ServiceResult?> DeletarAdminAsync(int usuarioId, int id, CancellationToken ct = default)
        {
            if (!await EhAdminAsync(usuarioId, ct))
            {
                return new ServiceResult(
                    StatusCodes.Status403Forbidden,
                    new MensagemResponseDto { Mensagem = "Acesso restrito ao administrador do aplicativo." });
            }

            var feedback = await _context.Feedbacks
                .FirstOrDefaultAsync(f => f.Id == id, ct);

            if (feedback == null)
            {
                return new ServiceResult(
                    StatusCodes.Status404NotFound,
                    new MensagemResponseDto { Mensagem = "Feedback não encontrado." });
            }

            _context.Feedbacks.Remove(feedback);
            await _context.SaveChangesAsync(ct);
            return null;
        }

        private async Task<bool> EhAdminAsync(int usuarioId, CancellationToken ct)
        {
            var email = await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => u.Email)
                .FirstOrDefaultAsync(ct);

            return !string.IsNullOrWhiteSpace(email) &&
                   string.Equals(email.Trim(), AdminEmail, StringComparison.OrdinalIgnoreCase);
        }
    }
}
