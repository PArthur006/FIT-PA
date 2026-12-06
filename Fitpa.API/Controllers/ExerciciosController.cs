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
                .Select(e => new
                {
                    e.Id,
                    e.Nome,
                    GrupoMuscular = e.GrupoMuscular.Trim(),
                    Tipo = string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim()
                })
                .OrderBy(e => e.GrupoMuscular).ThenBy(e => e.Nome)
                .ToListAsync();
            return Ok(exercicios);
        }

        [HttpGet("grupos")]
        public async Task<ActionResult<IEnumerable<string>>> GetGruposMusculares()
        {
            var grupos = await _context.Exercicios
                .Where(e => !string.IsNullOrWhiteSpace(e.GrupoMuscular))
                .Select(e => e.GrupoMuscular.Trim())
                .Distinct()
                .OrderBy(g => g)
                .ToListAsync();

            return Ok(grupos);
        }
    }
}