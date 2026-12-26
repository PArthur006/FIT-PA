using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IExercicioService
    {
        Task<List<ExercicioResponseDto>> ListarTodosAsync(int usuarioId, CancellationToken ct = default);
        Task<List<string>> ObterGruposMuscularesAsync(int usuarioId, CancellationToken ct = default);
        Task<List<ExercicioSimilarDto>?> BuscarSimilaresAsync(int usuarioId, int exercicioId, CancellationToken ct = default);
        Task<ServiceResult> CriarCustomizadoAsync(int usuarioId, ExercicioCreateUpdateDto dto, CancellationToken ct = default);
        Task<ServiceResult> AtualizarCustomizadoAsync(int usuarioId, int exercicioId, ExercicioCreateUpdateDto dto, CancellationToken ct = default);
        Task<ServiceResult> DeletarCustomizadoAsync(int usuarioId, int exercicioId, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio do Catálogo de Exercícios
     * Fornece listagem (global + customizados do usuário), grupos musculares, CRUD customizado e motor de recomendação por tags.
     */
    public class ExercicioService : IExercicioService
    {
        private readonly AppDbContext _context;

        public ExercicioService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<ExercicioResponseDto>> ListarTodosAsync(int usuarioId, CancellationToken ct = default)
        {
            return await _context.Exercicios
                .AsNoTracking()
                .Where(e => e.UsuarioId == null || e.UsuarioId == usuarioId)
                .Select(e => new ExercicioResponseDto
                {
                    Id = e.Id,
                    Nome = e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    ProgressaoInversa = e.ProgressaoInversa,
                    Customizado = e.UsuarioId == usuarioId,
                    Tags = e.Tags ?? new List<string>(),
                    MidiaUrls = e.MidiaUrls ?? new List<string>(),
                    Instrucoes = e.Instrucoes ?? new List<string>()
                })
                .OrderBy(e => e.GrupoMuscular)
                .ThenBy(e => e.Nome)
                .ToListAsync(ct);
        }

        public async Task<List<string>> ObterGruposMuscularesAsync(int usuarioId, CancellationToken ct = default)
        {
            return await _context.Exercicios
                .AsNoTracking()
                .Where(e => (e.UsuarioId == null || e.UsuarioId == usuarioId) && !string.IsNullOrWhiteSpace(e.GrupoMuscular))
                .Select(e => e.GrupoMuscular.Trim())
                .Distinct()
                .OrderBy(g => g)
                .ToListAsync(ct);
        }

        public async Task<List<ExercicioSimilarDto>?> BuscarSimilaresAsync(int usuarioId, int exercicioId, CancellationToken ct = default)
        {
            var alvo = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == exercicioId && (e.UsuarioId == null || e.UsuarioId == usuarioId), ct);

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
                .Where(e => e.Id != exercicioId && (e.UsuarioId == null || e.UsuarioId == usuarioId))
                .Select(e => new ExercicioResponseDto
                {
                    Id = e.Id,
                    Nome = e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    ProgressaoInversa = e.ProgressaoInversa,
                    Customizado = e.UsuarioId == usuarioId,
                    Tags = e.Tags ?? new List<string>(),
                    MidiaUrls = e.MidiaUrls ?? new List<string>(),
                    Instrucoes = e.Instrucoes ?? new List<string>()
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
                    Customizado = x.Exercicio.Customizado,
                    Tags = x.Exercicio.Tags,
                    MidiaUrls = x.Exercicio.MidiaUrls,
                    Instrucoes = x.Exercicio.Instrucoes,
                    TagsEmComum = x.TagsEmComum
                })
                .ToList();
        }

        public async Task<ServiceResult> CriarCustomizadoAsync(int usuarioId, ExercicioCreateUpdateDto dto, CancellationToken ct = default)
        {
            var nome = dto.Nome.Trim();
            var grupo = dto.GrupoMuscular.Trim();
            var tipo = NormalizarTipo(dto.Tipo);
            var tags = NormalizarTags(dto.Tags, grupo);

            var duplicado = await _context.Exercicios
                .AnyAsync(e => (e.UsuarioId == null || e.UsuarioId == usuarioId) && e.Nome.ToLower() == nome.ToLower(), ct);

            if (duplicado)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Já existe um exercício com este nome no catálogo." });

            var exercicio = new Exercicio
            {
                Nome = nome,
                GrupoMuscular = grupo,
                Tipo = tipo,
                ProgressaoInversa = tipo == "Musculacao" && dto.ProgressaoInversa,
                Tags = tags,
                MidiaUrls = NormalizarMidiaUrls(dto.MidiaUrls),
                Instrucoes = NormalizarInstrucoes(dto.Instrucoes),
                UsuarioId = usuarioId
            };

            _context.Exercicios.Add(exercicio);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status201Created, new ExercicioResponseDto
            {
                Id = exercicio.Id,
                Nome = exercicio.Nome,
                GrupoMuscular = exercicio.GrupoMuscular,
                Tipo = exercicio.Tipo,
                ProgressaoInversa = exercicio.ProgressaoInversa,
                Customizado = true,
                Tags = exercicio.Tags,
                MidiaUrls = exercicio.MidiaUrls,
                Instrucoes = exercicio.Instrucoes
            });
        }

        public async Task<ServiceResult> AtualizarCustomizadoAsync(int usuarioId, int exercicioId, ExercicioCreateUpdateDto dto, CancellationToken ct = default)
        {
            var exercicio = await _context.Exercicios
                .FirstOrDefaultAsync(e => e.Id == exercicioId && e.UsuarioId == usuarioId, ct);

            if (exercicio == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Exercício customizado não encontrado." });

            var nome = dto.Nome.Trim();
            var grupo = dto.GrupoMuscular.Trim();
            var tipo = NormalizarTipo(dto.Tipo);

            var duplicado = await _context.Exercicios
                .AnyAsync(e => e.Id != exercicioId && (e.UsuarioId == null || e.UsuarioId == usuarioId) && e.Nome.ToLower() == nome.ToLower(), ct);

            if (duplicado)
                return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto { Mensagem = "Já existe outro exercício com este nome." });

            exercicio.Nome = nome;
            exercicio.GrupoMuscular = grupo;
            exercicio.Tipo = tipo;
            exercicio.ProgressaoInversa = tipo == "Musculacao" && dto.ProgressaoInversa;
            exercicio.Tags = NormalizarTags(dto.Tags, grupo);
            if (dto.MidiaUrls != null)
                exercicio.MidiaUrls = NormalizarMidiaUrls(dto.MidiaUrls);
            if (dto.Instrucoes != null)
                exercicio.Instrucoes = NormalizarInstrucoes(dto.Instrucoes);

            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new ExercicioResponseDto
            {
                Id = exercicio.Id,
                Nome = exercicio.Nome,
                GrupoMuscular = exercicio.GrupoMuscular,
                Tipo = exercicio.Tipo,
                ProgressaoInversa = exercicio.ProgressaoInversa,
                Customizado = true,
                Tags = exercicio.Tags,
                MidiaUrls = exercicio.MidiaUrls,
                Instrucoes = exercicio.Instrucoes
            });
        }

        public async Task<ServiceResult> DeletarCustomizadoAsync(int usuarioId, int exercicioId, CancellationToken ct = default)
        {
            var exercicio = await _context.Exercicios
                .FirstOrDefaultAsync(e => e.Id == exercicioId && e.UsuarioId == usuarioId, ct);

            if (exercicio == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Exercício customizado não encontrado." });

            _context.Exercicios.Remove(exercicio);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new MensagemResponseDto { Mensagem = "Exercício customizado excluído com sucesso!" });
        }

        private static string NormalizarTipo(string? tipo)
        {
            var limpo = tipo?.Trim();
            if (string.Equals(limpo, "Cardio", StringComparison.OrdinalIgnoreCase))
                return "Cardio";
            if (string.Equals(limpo, "Isometria", StringComparison.OrdinalIgnoreCase))
                return "Isometria";
            return "Musculacao";
        }

        private static List<string> NormalizarTags(List<string>? tags, string grupoMuscular)
        {
            var lista = (tags ?? new List<string>())
                .Where(t => !string.IsNullOrWhiteSpace(t))
                .Select(t => t.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(10)
                .ToList();

            if (!lista.Any(t => string.Equals(t, grupoMuscular, StringComparison.OrdinalIgnoreCase)))
            {
                lista.Insert(0, grupoMuscular);
            }

            return lista;
        }

        private static List<string> NormalizarMidiaUrls(List<string>? urls)
        {
            return (urls ?? new List<string>())
                .Where(u => !string.IsNullOrWhiteSpace(u))
                .Select(u => u.Trim())
                .Where(u => Uri.TryCreate(u, UriKind.Absolute, out var uri) &&
                            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
                .Distinct(StringComparer.Ordinal)
                .Take(4)
                .ToList();
        }

        private static List<string> NormalizarInstrucoes(List<string>? instrucoes)
        {
            return (instrucoes ?? new List<string>())
                .Where(i => !string.IsNullOrWhiteSpace(i))
                .Select(i => i.Trim())
                .Select(i => i.Length > 280 ? i[..280] : i)
                .Take(8)
                .ToList();
        }
    }
}
