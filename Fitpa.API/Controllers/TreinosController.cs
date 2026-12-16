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
    public class TreinosController : ControllerBase
    {
        private readonly ITreinoService _treinoService;

        public TreinosController(ITreinoService treinoService)
        {
            _treinoService = treinoService;
        }

        [HttpGet("data/{data}")]
        public async Task<ActionResult<TreinoResponseDto?>> ObterTreinoPorData(string data)
        {
            var usuarioId = User.ObterUsuarioId();

            if (!DateOnly.TryParse(data, out var dataAlvo))
                return BadRequest(new { mensagem = "Data inválida. Use o formato YYYY-MM-DD." });

            var treino = await _treinoService.ObterTreinoPorDataAsync(usuarioId, dataAlvo);
            return Ok(treino);
        }

        [HttpGet("ultimas-execucoes")]
        public async Task<ActionResult<List<UltimaExecucaoExercicioDto>>> ObterUltimasExecucoes([FromQuery] int? excluirTreinoId = null)
        {
            var usuarioId = User.ObterUsuarioId();
            var resultado = await _treinoService.ObterUltimasExecucoesAsync(usuarioId, excluirTreinoId);
            return Ok(resultado);
        }

        [HttpPost]
        public async Task<IActionResult> RegistrarTreino([FromBody] TreinoCreateDto dto)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _treinoService.RegistrarTreinoAsync(usuarioId, dto);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarTreino(int id, [FromBody] TreinoCreateDto dto)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _treinoService.AtualizarTreinoAsync(usuarioId, id, dto);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarTreino(int id)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _treinoService.DeletarTreinoAsync(usuarioId, id);
            return StatusCode(result.StatusCode, result.Body);
        }
    }
}
