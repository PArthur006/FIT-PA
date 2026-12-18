using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IPesagemService
    {
        Task<List<PesagemResponseDto>> ObterPesagensAsync(int usuarioId, CancellationToken ct = default);
        Task<(int StatusCode, PesagemResponseDto? Criada, object? Erro)> RegistrarPesagemAsync(int usuarioId, PesagemCreateDto dto, CancellationToken ct = default);
        Task<ServiceResult?> AtualizarPesagemAsync(int usuarioId, int pesagemId, PesagemUpdateDto dto, CancellationToken ct = default);
        Task<ServiceResult?> DeletarPesagemAsync(int usuarioId, int pesagemId, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio de Controle de Peso (Pesagem)
     * Encapsula regras de unicidade diária, validação de data e CRUD isolado por usuário.
     */
    public class PesagemService : IPesagemService
    {
        private readonly AppDbContext _context;

        public PesagemService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<PesagemResponseDto>> ObterPesagensAsync(int usuarioId, CancellationToken ct = default)
        {
            return await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => new PesagemResponseDto
                {
                    Id = p.Id,
                    Data = p.Data,
                    Peso = p.Peso
                })
                .ToListAsync(ct);
        }

        public async Task<(int StatusCode, PesagemResponseDto? Criada, object? Erro)> RegistrarPesagemAsync(int usuarioId, PesagemCreateDto dto, CancellationToken ct = default)
        {
            var operationId = dto.OperationId?.Trim();
            if (!string.IsNullOrWhiteSpace(operationId))
            {
                var existente = await _context.Pesagens
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.UsuarioId == usuarioId && p.OperationId == operationId, ct);

                if (existente != null)
                {
                    return (StatusCodes.Status200OK, new PesagemResponseDto
                    {
                        Id = existente.Id,
                        Data = existente.Data,
                        Peso = existente.Peso
                    }, null);
                }
            }

            var limiteHoje = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
            if (dto.Data > limiteHoje)
                return (StatusCodes.Status400BadRequest, null, new { mensagem = "Não é possível registrar uma pesagem para uma data futura." });

            var jaExiste = await _context.Pesagens
                .AnyAsync(p => p.Data == dto.Data && p.UsuarioId == usuarioId, ct);

            if (jaExiste)
                return (StatusCodes.Status400BadRequest, null, new { mensagem = "Já existe uma pesagem registrada para esta data." });

            var pesagem = new Pesagem
            {
                Data = dto.Data,
                Peso = dto.Peso,
                OperationId = operationId,
                UsuarioId = usuarioId
            };

            _context.Pesagens.Add(pesagem);
            await _context.SaveChangesAsync(ct);

            return (StatusCodes.Status201Created, new PesagemResponseDto
            {
                Id = pesagem.Id,
                Data = pesagem.Data,
                Peso = pesagem.Peso
            }, null);
        }

        public async Task<ServiceResult?> AtualizarPesagemAsync(int usuarioId, int pesagemId, PesagemUpdateDto dto, CancellationToken ct = default)
        {
            var limiteHoje = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
            if (dto.Data > limiteHoje)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Não é possível atualizar uma pesagem para uma data futura." });

            if (dto.Id != 0 && pesagemId != dto.Id)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "O ID da URL não corresponde ao ID do objeto." });

            var pesagem = await _context.Pesagens
                .FirstOrDefaultAsync(p => p.Id == pesagemId && p.UsuarioId == usuarioId, ct);

            if (pesagem == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Pesagem não encontrada." });

            var conflitoData = await _context.Pesagens
                .AnyAsync(p => p.Data == dto.Data && p.Id != pesagemId && p.UsuarioId == usuarioId, ct);

            if (conflitoData)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Já existe uma pesagem registrada para esta data." });

            pesagem.Data = dto.Data;
            pesagem.Peso = dto.Peso;
            await _context.SaveChangesAsync(ct);

            return null;
        }

        public async Task<ServiceResult?> DeletarPesagemAsync(int usuarioId, int pesagemId, CancellationToken ct = default)
        {
            var pesagem = await _context.Pesagens
                .FirstOrDefaultAsync(p => p.Id == pesagemId && p.UsuarioId == usuarioId, ct);

            if (pesagem == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Pesagem não encontrada." });

            _context.Pesagens.Remove(pesagem);
            await _context.SaveChangesAsync(ct);

            return null;
        }
    }
}
