using Fitpa.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class ExerciciosController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ExerciciosController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> ListarTodos()
        {
            var exercicios = await _context.Exercicios
                .AsNoTracking()
                .Select(e => new
                {
                    e.Id,
                    e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    Tags = e.Tags ?? new List<string>()
                })
                .OrderBy(e => e.GrupoMuscular).ThenBy(e => e.Nome)
                .ToListAsync();
            return Ok(exercicios);
        }

        [HttpGet("grupos")]
        public async Task<ActionResult<IEnumerable<string>>> GetGruposMusculares()
        {
            var grupos = await _context.Exercicios
                .AsNoTracking()
                .Where(e => !string.IsNullOrWhiteSpace(e.GrupoMuscular))
                .Select(e => e.GrupoMuscular.Trim())
                .Distinct()
                .OrderBy(g => g)
                .ToListAsync();

            return Ok(grupos);
        }

        /*
         * Buscar Exercícios Similares
         * Filtra exercícios compatíveis pelo mesmo tipo, tags de movimento/músculos auxiliares em comum
         * e grupo muscular, ordenados por maior aderência para substituição rápida durante o treino.
         */
        [HttpGet("{id}/similares")]
        public async Task<IActionResult> BuscarSimilares(int id)
        {
            var alvo = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == id);

            if (alvo == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            var tipoAlvo = string.IsNullOrWhiteSpace(alvo.Tipo) ? "Musculacao" : alvo.Tipo.Trim();
            var grupoAlvo = (alvo.GrupoMuscular ?? string.Empty).Trim();
            var tagsAlvo = new HashSet<string>(
                (alvo.Tags ?? new List<string>())
                    .Where(t => !string.IsNullOrWhiteSpace(t))
                    .Select(t => t.Trim()),
                StringComparer.OrdinalIgnoreCase);

            var candidatos = await _context.Exercicios
                .AsNoTracking()
                .Where(e => e.Id != id)
                .Select(e => new
                {
                    e.Id,
                    e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    Tags = e.Tags ?? new List<string>()
                })
                .ToListAsync();

            var similares = candidatos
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
                        c.Id,
                        c.Nome,
                        c.GrupoMuscular,
                        c.Tipo,
                        c.Tags,
                        TagsEmComum = tagsEmComum,
                        MesmoTipo = mesmoTipo,
                        MesmoGrupo = mesmoGrupo
                    };
                })
                .Where(x => x.MesmoTipo && x.TagsEmComum.Count >= 3)
                .OrderByDescending(x => x.TagsEmComum.Count)
                .ThenByDescending(x => x.MesmoGrupo)
                .ThenBy(x => x.Nome)
                .Take(12)
                .Select(x => new
                {
                    id = x.Id,
                    nome = x.Nome,
                    grupoMuscular = x.GrupoMuscular,
                    tipo = x.Tipo,
                    tags = x.Tags,
                    tagsEmComum = x.TagsEmComum
                })
                .ToList();

            return Ok(similares);
        }
    }
}