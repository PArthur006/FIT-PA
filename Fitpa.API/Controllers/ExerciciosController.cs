using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fitpa.API.Controllers
{
    [Authorize]
    [EnableRateLimiting("AuthenticatedUserLimit")]
    [Route("api/[controller]")]
    [ApiController]
    public class ExerciciosController : ControllerBase
    {
        private readonly IExercicioService _exercicioService;

        public ExerciciosController(IExercicioService exercicioService)
        {
            _exercicioService = exercicioService;
        }

        [HttpGet]
        public async Task<ActionResult<List<ExercicioResponseDto>>> ListarTodos(CancellationToken ct)
        {
            var exercicios = await _exercicioService.ListarTodosAsync(ct);
            return Ok(exercicios);
        }

        [HttpGet("grupos")]
        public async Task<ActionResult<List<string>>> GetGruposMusculares(CancellationToken ct)
        {
            var grupos = await _exercicioService.ObterGruposMuscularesAsync(ct);
            return Ok(grupos);
        }

        [HttpGet("{id}/similares")]
        public async Task<ActionResult<List<ExercicioSimilarDto>>> BuscarSimilares(int id, CancellationToken ct)
        {
            var similares = await _exercicioService.BuscarSimilaresAsync(id, ct);
            if (similares == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            return Ok(similares);
        }
    }
}
