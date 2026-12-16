using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IMedidaService
    {
        Task<List<MedidaResponseDto>> ListarAsync(int usuarioId, CancellationToken ct = default);
        Task<ServiceResult> RegistrarAsync(int usuarioId, MedidaCreateDto dto, CancellationToken ct = default);
        Task<ServiceResult?> DeletarAsync(int usuarioId, int id, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio de Medidas Corporais (Perimetria)
     */
    public class MedidaService : IMedidaService
    {
        private readonly AppDbContext _context;

        public MedidaService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<MedidaResponseDto>> ListarAsync(int usuarioId, CancellationToken ct = default)
        {
            var itens = await _context.MedidasCorporais
                .AsNoTracking()
                .Where(m => m.UsuarioId == usuarioId)
                .OrderByDescending(m => m.Data)
                .ThenByDescending(m => m.Id)
                .ToListAsync(ct);

            return itens.Select(MapearDto).ToList();
        }

        public async Task<ServiceResult> RegistrarAsync(int usuarioId, MedidaCreateDto dto, CancellationToken ct = default)
        {
            var limiteHoje = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
            if (dto.Data > limiteHoje)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Não é possível registrar medidas para uma data futura." });

            var temAlgumaMedida =
                dto.AlturaCm.HasValue || dto.CinturaCm.HasValue || dto.AbdomenCm.HasValue ||
                dto.ToraxCm.HasValue || dto.BracoDireitoCm.HasValue || dto.BracoEsquerdoCm.HasValue ||
                dto.CoxaDireitaCm.HasValue || dto.CoxaEsquerdaCm.HasValue;

            if (!temAlgumaMedida)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Informe pelo menos uma medida corporal." });

            var medida = new MedidaCorporal
            {
                UsuarioId = usuarioId,
                Data = dto.Data,
                AlturaCm = dto.AlturaCm,
                CinturaCm = dto.CinturaCm,
                AbdomenCm = dto.AbdomenCm,
                ToraxCm = dto.ToraxCm,
                BracoDireitoCm = dto.BracoDireitoCm,
                BracoEsquerdoCm = dto.BracoEsquerdoCm,
                CoxaDireitaCm = dto.CoxaDireitaCm,
                CoxaEsquerdaCm = dto.CoxaEsquerdaCm
            };

            _context.MedidasCorporais.Add(medida);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status201Created, MapearDto(medida));
        }

        public async Task<ServiceResult?> DeletarAsync(int usuarioId, int id, CancellationToken ct = default)
        {
            var medida = await _context.MedidasCorporais
                .FirstOrDefaultAsync(m => m.Id == id && m.UsuarioId == usuarioId, ct);

            if (medida == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Registro de medida não encontrado." });

            _context.MedidasCorporais.Remove(medida);
            await _context.SaveChangesAsync(ct);
            return null;
        }

        private static MedidaResponseDto MapearDto(MedidaCorporal m)
        {
            decimal? rca = (m.CinturaCm.HasValue && m.AlturaCm.HasValue && m.AlturaCm.Value > 0)
                ? Math.Round(m.CinturaCm.Value / m.AlturaCm.Value, 2)
                : null;

            return new MedidaResponseDto
            {
                Id = m.Id,
                Data = m.Data,
                AlturaCm = m.AlturaCm,
                CinturaCm = m.CinturaCm,
                AbdomenCm = m.AbdomenCm,
                ToraxCm = m.ToraxCm,
                BracoDireitoCm = m.BracoDireitoCm,
                BracoEsquerdoCm = m.BracoEsquerdoCm,
                CoxaDireitaCm = m.CoxaDireitaCm,
                CoxaEsquerdaCm = m.CoxaEsquerdaCm,
                RelacaoCinturaAltura = rca
            };
        }
    }
}
