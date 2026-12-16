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
    public class RotinasController : ControllerBase
    {
        private readonly IRotinaService _rotinaService;

        public RotinasController(IRotinaService rotinaService)
        {
            _rotinaService = rotinaService;
        }

        [HttpGet]
        public async Task<ActionResult<List<RotinaResponseDto>>> ListarRotinas(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var rotinas = await _rotinaService.ListarRotinasAsync(usuarioId, ct);
            return Ok(rotinas);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<RotinaResponseDto>> ObterRotinaPorId(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var rotina = await _rotinaService.ObterRotinaPorIdAsync(usuarioId, id, ct);

            if (rotina == null)
                return NotFound(new { mensagem = "Rotina não encontrada." });

            return Ok(rotina);
        }

        [HttpPost]
        public async Task<IActionResult> CriarRotina([FromBody] RotinaCreateDto request, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _rotinaService.CriarRotinaAsync(usuarioId, request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarRotina(int id, [FromBody] RotinaCreateDto request, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _rotinaService.AtualizarRotinaAsync(usuarioId, id, request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarRotina(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _rotinaService.DeletarRotinaAsync(usuarioId, id, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("{rotinaId}/exercicios")]
        public async Task<IActionResult> AdicionarExercicioARotina(int rotinaId, [FromBody] RotinaAdicionarExercicioDto request, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _rotinaService.AdicionarExercicioARotinaAsync(usuarioId, rotinaId, request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }
    }
}
