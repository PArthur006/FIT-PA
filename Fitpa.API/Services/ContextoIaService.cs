using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IContextoIaService
    {
        Task<ResumoContextoUsuarioDto> ObterContextoIaAsync(int usuarioId, CancellationToken ct = default);
    }

    /*
     * Serviço dedicado ao contrato de contexto do Smart Coach (v2.0)
     * Agrega histórico recente, volume semanal, PRs, rotinas ativas e perimetria em um payload enxuto para prompts/Function Calling.
     */
    public class ContextoIaService : IContextoIaService
    {
        private readonly AppDbContext _context;
        private readonly IMetricasService _metricasService;

        public ContextoIaService(AppDbContext context, IMetricasService metricasService)
        {
            _context = context;
            _metricasService = metricasService;
        }

        public async Task<ResumoContextoUsuarioDto> ObterContextoIaAsync(int usuarioId, CancellationToken ct = default)
        {
            var historico = await _metricasService.ObterHistoricoAsync(usuarioId, 30, ct);
            var volumeSemanal = await _metricasService.ObterVolumeSemanalPorGrupoAsync(usuarioId, 7, ct);
            var praticados = await _metricasService.ObterExerciciosPraticadosAsync(usuarioId, ct);

            var rotinasAtivas = await _context.Rotinas
                .AsNoTracking()
                .Where(r => r.UsuarioId == usuarioId)
                .OrderBy(r => r.Nome)
                .Select(r => string.IsNullOrWhiteSpace(r.DiaDaSemana) ? r.Nome : $"{r.Nome} ({r.DiaDaSemana})")
                .Take(10)
                .ToListAsync(ct);

            var ultimaCintura = await _context.MedidasCorporais
                .AsNoTracking()
                .Where(m => m.UsuarioId == usuarioId && m.CinturaCm != null)
                .OrderByDescending(m => m.Data)
                .Select(m => m.CinturaCm)
                .FirstOrDefaultAsync(ct);

            return new ResumoContextoUsuarioDto
            {
                GeradoEmUtc = DateTime.UtcNow,
                TreinosUltimos30Dias = historico.TreinosPorDia.Count,
                SequenciaAtualDias = historico.SequenciaAtualDias,
                PesoAtualKg = historico.PesoAtualKg,
                VariacaoPesoKg = historico.VariacaoPesoKg,
                UltimaCinturaCm = ultimaCintura,
                VolumeSemanalPorGrupo = volumeSemanal,
                PrincipaisPrs = praticados.Take(12).ToList(),
                RotinasAtivas = rotinasAtivas
            };
        }
    }
}
