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
    [ApiController]
    [Route("api/[controller]")]
    public class PesagemController : ControllerBase
    {
        private readonly IPesagemService _pesagemService;

        public PesagemController(IPesagemService pesagemService)
        {
            _pesagemService = pesagemService;
        }

        [HttpGet]
        public async Task<ActionResult<List<PesagemResponseDto>>> GetPesagens(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var pesagens = await _pesagemService.ObterPesagensAsync(usuarioId, ct);
            return Ok(pesagens);
        }

        [HttpPost]
        public async Task<IActionResult> RegistrarPesagem([FromBody] PesagemCreateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var (statusCode, criada, erro) = await _pesagemService.RegistrarPesagemAsync(usuarioId, dto, ct);

            if (criada == null)
                return StatusCode(statusCode, erro);

            return CreatedAtAction(nameof(GetPesagens), new { id = criada.Id }, criada);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarPesagem(int id, [FromBody] PesagemUpdateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var erro = await _pesagemService.AtualizarPesagemAsync(usuarioId, id, dto, ct);

            if (erro != null)
                return StatusCode(erro.StatusCode, erro.Body);

            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarPesagem(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var erro = await _pesagemService.DeletarPesagemAsync(usuarioId, id, ct);

            if (erro != null)
                return StatusCode(erro.StatusCode, erro.Body);

            return NoContent();
        }
    }
}
