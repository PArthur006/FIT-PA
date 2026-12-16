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
    public class MetricasController : ControllerBase
    {
        private readonly IMetricasService _metricasService;

        public MetricasController(IMetricasService metricasService)
        {
            _metricasService = metricasService;
        }

        [HttpGet("historico")]
        public async Task<ActionResult<MetricasHistoricoResponseDto>> ObterHistorico([FromQuery] int dias = 112)
        {
            var usuarioId = User.ObterUsuarioId();
            var response = await _metricasService.ObterHistoricoAsync(usuarioId, dias);
            return Ok(response);
        }

        [HttpGet("exercicios-praticados")]
        public async Task<ActionResult<List<ExercicioPraticadoResumoDto>>> ObterExerciciosPraticados()
        {
            var usuarioId = User.ObterUsuarioId();
            var resumo = await _metricasService.ObterExerciciosPraticadosAsync(usuarioId);
            return Ok(resumo);
        }

        [HttpGet("exercicio/{exercicioId}")]
        public async Task<ActionResult<ExercicioProgressaoResponseDto>> ObterProgressaoExercicio(int exercicioId)
        {
            var usuarioId = User.ObterUsuarioId();
            var response = await _metricasService.ObterProgressaoExercicioAsync(usuarioId, exercicioId);

            if (response == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            return Ok(response);
        }

        [HttpGet("exportar/pesagem")]
        public async Task<IActionResult> ExportarPesagemCsv()
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _metricasService.ExportarPesagemCsvAsync(usuarioId);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }

        [HttpGet("exportar/treinos")]
        public async Task<IActionResult> ExportarTreinosCsv()
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _metricasService.ExportarTreinosCsvAsync(usuarioId);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }

        [HttpGet("exportar/prs")]
        public async Task<IActionResult> ExportarPrsCsv()
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _metricasService.ExportarPrsCsvAsync(usuarioId);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }
    }
}
