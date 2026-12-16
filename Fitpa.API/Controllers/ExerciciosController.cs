using Fitpa.API.Extensions;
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
            var usuarioId = User.ObterUsuarioId();
            var exercicios = await _exercicioService.ListarTodosAsync(usuarioId, ct);
            return Ok(exercicios);
        }

        [HttpGet("grupos")]
        public async Task<ActionResult<List<string>>> GetGruposMusculares(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var grupos = await _exercicioService.ObterGruposMuscularesAsync(usuarioId, ct);
            return Ok(grupos);
        }

        [HttpGet("{id}/similares")]
        public async Task<ActionResult<List<ExercicioSimilarDto>>> BuscarSimilares(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var similares = await _exercicioService.BuscarSimilaresAsync(usuarioId, id, ct);
            if (similares == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            return Ok(similares);
        }

        [HttpPost]
        public async Task<IActionResult> CriarCustomizado([FromBody] ExercicioCreateUpdateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _exercicioService.CriarCustomizadoAsync(usuarioId, dto, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarCustomizado(int id, [FromBody] ExercicioCreateUpdateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _exercicioService.AtualizarCustomizadoAsync(usuarioId, id, dto, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarCustomizado(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _exercicioService.DeletarCustomizadoAsync(usuarioId, id, ct);
            return StatusCode(result.StatusCode, result.Body);
        }
    }
}
