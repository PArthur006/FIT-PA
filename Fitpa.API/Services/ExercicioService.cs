using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IExercicioService
    {
        Task<List<ExercicioResponseDto>> ListarTodosAsync(CancellationToken ct = default);
        Task<List<string>> ObterGruposMuscularesAsync(CancellationToken ct = default);
        Task<List<ExercicioSimilarDto>?> BuscarSimilaresAsync(int exercicioId, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio do Catálogo de Exercícios
     * Fornece listagem, grupos musculares e motor de recomendação por tags similares.
     */
    public class ExercicioService : IExercicioService
    {
        private readonly AppDbContext _context;

        public ExercicioService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<ExercicioResponseDto>> ListarTodosAsync(CancellationToken ct = default)
        {
            return await _context.Exercicios
                .AsNoTracking()
                .Select(e => new ExercicioResponseDto
                {
                    Id = e.Id,
                    Nome = e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    ProgressaoInversa = e.ProgressaoInversa,
                    Tags = e.Tags ?? new List<string>()
                })
                .OrderBy(e => e.GrupoMuscular)
                .ThenBy(e => e.Nome)
                .ToListAsync(ct);
        }

        public async Task<List<string>> ObterGruposMuscularesAsync(CancellationToken ct = default)
        {
            return await _context.Exercicios
                .AsNoTracking()
                .Where(e => !string.IsNullOrWhiteSpace(e.GrupoMuscular))
                .Select(e => e.GrupoMuscular.Trim())
                .Distinct()
                .OrderBy(g => g)
                .ToListAsync(ct);
        }

        public async Task<List<ExercicioSimilarDto>?> BuscarSimilaresAsync(int exercicioId, CancellationToken ct = default)
        {
            var alvo = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == exercicioId, ct);

            if (alvo == null)
                return null;

            var tipoAlvo = string.IsNullOrWhiteSpace(alvo.Tipo) ? "Musculacao" : alvo.Tipo.Trim();
            var grupoAlvo = (alvo.GrupoMuscular ?? string.Empty).Trim();
            var tagsAlvo = new HashSet<string>(
                (alvo.Tags ?? new List<string>())
                    .Where(t => !string.IsNullOrWhiteSpace(t))
                    .Select(t => t.Trim()),
                StringComparer.OrdinalIgnoreCase);

            var candidatos = await _context.Exercicios
                .AsNoTracking()
                .Where(e => e.Id != exercicioId)
                .Select(e => new ExercicioResponseDto
                {
                    Id = e.Id,
                    Nome = e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    ProgressaoInversa = e.ProgressaoInversa,
                    Tags = e.Tags ?? new List<string>()
                })
                .ToListAsync(ct);

            return candidatos
                .Select(c =>
                {
                    var mesmoTipo = string.Equals(c.Tipo, tipoAlvo, StringComparison.OrdinalIgnoreCase);
                    var mesmoGrupo = string.Equals(c.GrupoMuscular, grupoAlvo, StringComparison.OrdinalIgnoreCase);
                    var tagsEmComum = c.Tags
                        .Where(t => !string.IsNullOrWhiteSpace(t) && tagsAlvo.Contains(t.Trim()))
                        .Select(t => t.Trim())
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                    return new
                    {
                        Exercicio = c,
                        TagsEmComum = tagsEmComum,
                        MesmoTipo = mesmoTipo,
                        MesmoGrupo = mesmoGrupo
                    };
                })
                .Where(x => x.MesmoTipo && x.TagsEmComum.Count >= 3)
                .OrderByDescending(x => x.TagsEmComum.Count)
                .ThenByDescending(x => x.MesmoGrupo)
                .ThenBy(x => x.Exercicio.Nome)
                .Take(12)
                .Select(x => new ExercicioSimilarDto
                {
                    Id = x.Exercicio.Id,
                    Nome = x.Exercicio.Nome,
                    GrupoMuscular = x.Exercicio.GrupoMuscular,
                    Tipo = x.Exercicio.Tipo,
                    ProgressaoInversa = x.Exercicio.ProgressaoInversa,
                    Tags = x.Exercicio.Tags,
                    TagsEmComum = x.TagsEmComum
                })
                .ToList();
        }
    }
}
