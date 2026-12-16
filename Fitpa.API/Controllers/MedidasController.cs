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
    public class MedidasController : ControllerBase
    {
        private readonly IMedidaService _medidaService;

        public MedidasController(IMedidaService medidaService)
        {
            _medidaService = medidaService;
        }

        [HttpGet]
        public async Task<ActionResult<List<MedidaResponseDto>>> Listar(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var lista = await _medidaService.ListarAsync(usuarioId, ct);
            return Ok(lista);
        }

        [HttpPost]
        public async Task<IActionResult> Registrar([FromBody] MedidaCreateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _medidaService.RegistrarAsync(usuarioId, dto, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Deletar(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var erro = await _medidaService.DeletarAsync(usuarioId, id, ct);
            if (erro != null)
                return StatusCode(erro.StatusCode, erro.Body);

            return NoContent();
        }
    }
}
