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
        private readonly IContextoIaService _contextoIaService;
        private readonly IExportacaoCsvService _exportacaoCsvService;

        public MetricasController(
            IMetricasService metricasService,
            IContextoIaService contextoIaService,
            IExportacaoCsvService exportacaoCsvService)
        {
            _metricasService = metricasService;
            _contextoIaService = contextoIaService;
            _exportacaoCsvService = exportacaoCsvService;
        }

        [HttpGet("historico")]
        public async Task<ActionResult<MetricasHistoricoResponseDto>> ObterHistorico([FromQuery] int dias = 112, CancellationToken ct = default)
        {
            var usuarioId = User.ObterUsuarioId();
            var response = await _metricasService.ObterHistoricoAsync(usuarioId, dias, ct);
            return Ok(response);
        }

        [HttpGet("exercicios-praticados")]
        public async Task<ActionResult<List<ExercicioPraticadoResumoDto>>> ObterExerciciosPraticados(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var resumo = await _metricasService.ObterExerciciosPraticadosAsync(usuarioId, ct);
            return Ok(resumo);
        }

        [HttpGet("exercicio/{exercicioId}")]
        public async Task<ActionResult<ExercicioProgressaoResponseDto>> ObterProgressaoExercicio(int exercicioId, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var response = await _metricasService.ObterProgressaoExercicioAsync(usuarioId, exercicioId, ct);

            if (response == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            return Ok(response);
        }

        [HttpGet("volume-semanal")]
        public async Task<ActionResult<List<VolumeGrupoMuscularDto>>> ObterVolumeSemanal([FromQuery] int dias = 7, CancellationToken ct = default)
        {
            var usuarioId = User.ObterUsuarioId();
            var resultado = await _metricasService.ObterVolumeSemanalPorGrupoAsync(usuarioId, dias, ct);
            return Ok(resultado);
        }

        [HttpGet("recuperacao-muscular")]
        public async Task<ActionResult<RecuperacaoMuscularResponseDto>> ObterRecuperacaoMuscular(CancellationToken ct = default)
        {
            var usuarioId = User.ObterUsuarioId();
            var resultado = await _metricasService.ObterRecuperacaoMuscularAsync(usuarioId, null, ct);
            return Ok(resultado);
        }

        [HttpGet("contexto-ia")]
        [EnableRateLimiting("AiLimit")]
        public async Task<ActionResult<ResumoContextoUsuarioDto>> ObterContextoIa(CancellationToken ct = default)
        {
            var usuarioId = User.ObterUsuarioId();
            var contexto = await _contextoIaService.ObterContextoIaAsync(usuarioId, ct);
            return Ok(contexto);
        }

        [HttpGet("exportar/pesagem")]
        public async Task<IActionResult> ExportarPesagemCsv(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _exportacaoCsvService.ExportarPesagemCsvAsync(usuarioId, ct);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }

        [HttpGet("exportar/treinos")]
        public async Task<IActionResult> ExportarTreinosCsv(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _exportacaoCsvService.ExportarTreinosCsvAsync(usuarioId, ct);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }

        [HttpGet("exportar/prs")]
        public async Task<IActionResult> ExportarPrsCsv(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var arquivo = await _exportacaoCsvService.ExportarPrsCsvAsync(usuarioId, ct);
            return File(arquivo.Bytes, "text/csv; charset=utf-8", arquivo.FileName);
        }
    }
}
