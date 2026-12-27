using Fitpa.API.Extensions;
using Fitpa.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fitpa.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    [EnableRateLimiting("AuthenticatedUserLimit")]
    public class GamificacaoController : ControllerBase
    {
        private readonly IGamificacaoService _gamificacaoService;

        public GamificacaoController(IGamificacaoService gamificacaoService)
        {
            _gamificacaoService = gamificacaoService;
        }

        [HttpGet("resumo")]
        public async Task<IActionResult> ObterResumo(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var resumo = await _gamificacaoService.ObterResumoAsync(usuarioId, null, ct);
            if (resumo == null)
                return NotFound(new { mensagem = "Usuário não encontrado." });

            return Ok(resumo);
        }

        [HttpPost("comprar-protetor")]
        public async Task<IActionResult> ComprarProtetor(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var resultado = await _gamificacaoService.ComprarProtetorAsync(usuarioId, ct);
            return StatusCode(resultado.StatusCode, resultado.Body);
        }
    }
}
