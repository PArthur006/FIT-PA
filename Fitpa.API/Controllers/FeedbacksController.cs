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
    public class FeedbacksController : ControllerBase
    {
        private readonly IFeedbackService _feedbackService;

        public FeedbacksController(IFeedbackService feedbackService)
        {
            _feedbackService = feedbackService;
        }

        [HttpPost]
        public async Task<IActionResult> Criar([FromBody] FeedbackCreateDto dto, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _feedbackService.CriarAsync(usuarioId, dto, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpGet]
        public async Task<IActionResult> ListarTodosAdmin(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _feedbackService.ListarTodosAdminAsync(usuarioId, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeletarAdmin(int id, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var erro = await _feedbackService.DeletarAdminAsync(usuarioId, id, ct);
            if (erro != null)
                return StatusCode(erro.StatusCode, erro.Body);

            return NoContent();
        }
    }
}
