using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace Fitpa.API.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class MetricasController : ControllerBase
    {
        private readonly AppDbContext _context;

        public MetricasController(AppDbContext context)
        {
            _context = context;
        }

        private int ObterUsuarioIdLogado()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)
                        ?? User.FindFirst("id");
            return int.Parse(claim!.Value);
        }

        /*
         * Histórico Consolidado de Métricas
         * Agrega frequência semanal/mensal, sequências (streaks), volume de carga (Kg * Reps * Séries)
         * e mapa diário em formato ISO puro ("yyyy-MM-dd") para o Calendário de Consistência.
         */
        [HttpGet("historico")]
        public async Task<ActionResult<MetricasHistoricoResponseDto>> ObterHistorico([FromQuery] int dias = 112)
        {
            var usuarioId = ObterUsuarioIdLogado();
            var janelaDias = Math.Clamp(dias, 7, 365);

            var hojeUtc = DateOnly.FromDateTime(DateTime.UtcNow);
            var inicioSemana = hojeUtc.AddDays(-6);
            var inicioMes = new DateOnly(hojeUtc.Year, hojeUtc.Month, 1);
            // Margem de +1 dia para evitar qualquer corte por fuso horário local vs UTC
            var inicioJanela = hojeUtc.AddDays(-(janelaDias + 1));

            // Projeção enxuta: evita carregar entidades completas do EF Core
            var treinosBrutos = await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .OrderBy(t => t.Data)
                .Select(t => new
                {
                    t.Id,
                    t.Data,
                    TotalExercicios = t.ExerciciosPraticados.Count,
                    TotalSeries = t.ExerciciosPraticados.SelectMany(te => te.Series).Count(),
                    VolumeTotalKg = t.ExerciciosPraticados
                        .SelectMany(te => te.Series)
                        .Sum(s => (double?)(s.Peso * s.Repeticoes)) ?? 0.0,
                    MinutosCardio = t.ExerciciosPraticados
                        .Sum(te => te.DuracaoMinutos ?? 0)
                })
                .ToListAsync();

            // Extrai a data ignorando hora (ISO puro "yyyy-MM-dd")
            var treinosComData = treinosBrutos
                .Select(t => new
                {
                    t.Id,
                    DataIso = t.Data.Date.ToString("yyyy-MM-dd"),
                    Dia = DateOnly.FromDateTime(t.Data.Date),
                    t.TotalExercicios,
                    t.TotalSeries,
                    VolumeTotalKg = Math.Round(t.VolumeTotalKg, 2),
                    t.MinutosCardio
                })
                .ToList();

            // Pesagens (inicial e atual)
            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderBy(p => p.Data)
                .Select(p => new { p.Data, p.Peso })
                .ToListAsync();

            decimal? pesoInicial = pesagens.FirstOrDefault()?.Peso;
            decimal? pesoAtual = pesagens.LastOrDefault()?.Peso;
            decimal? variacaoPeso = (pesoInicial.HasValue && pesoAtual.HasValue)
                ? Math.Round(pesoAtual.Value - pesoInicial.Value, 2)
                : null;

            // Lista pura de datas treinadas ("yyyy-MM-dd") sem hora/fuso para comparação direta no Angular
            var datasTreinadas = treinosComData
                .Where(t => t.Dia >= inicioJanela)
                .Select(t => t.DataIso)
                .Distinct()
                .OrderBy(d => d)
                .ToList();

            // Agrupamento único por dia (ISO puro "yyyy-MM-dd"), incluindo dias passados na janela e futuros planejados
            var treinosPorDia = treinosComData
                .Where(t => t.Dia >= inicioJanela)
                .GroupBy(t => t.DataIso)
                .OrderBy(g => g.Key)
                .Select(g => new TreinoDiaMetricaDto
                {
                    Data = g.Key,
                    QuantidadeTreinos = g.Count(),
                    VolumeTotalKg = Math.Round(g.Sum(x => x.VolumeTotalKg), 2),
                    TotalSeries = g.Sum(x => x.TotalSeries),
                    MinutosCardio = g.Sum(x => x.MinutosCardio)
                })
                .ToList();

            // Volume individual por treino dentro da janela
            var volumePorTreino = treinosComData
                .Where(t => t.Dia >= inicioJanela)
                .Select(t => new VolumeTreinoDto
                {
                    TreinoId = t.Id,
                    Data = t.DataIso,
                    VolumeTotalKg = t.VolumeTotalKg,
                    TotalExercicios = t.TotalExercicios,
                    TotalSeries = t.TotalSeries,
                    MinutosCardio = t.MinutosCardio
                })
                .ToList();

            // Cálculo de Sequência Atual e Maior Sequência (Streaks até hoje)
            var diasUnicosAteHoje = treinosComData
                .Where(t => t.Dia <= hojeUtc)
                .Select(t => t.Dia)
                .Distinct()
                .OrderBy(d => d)
                .ToList();

            var (sequenciaAtual, maiorSequencia) = CalcularSequencias(diasUnicosAteHoje, hojeUtc);

            var response = new MetricasHistoricoResponseDto
            {
                TotalTreinos = treinosComData.Count,
                TreinosNaSemana = treinosComData.Count(t => t.Dia >= inicioSemana && t.Dia <= hojeUtc),
                TreinosNoMes = treinosComData.Count(t => t.Dia >= inicioMes && t.Dia <= hojeUtc),
                SequenciaAtualDias = sequenciaAtual,
                MaiorSequenciaDias = maiorSequencia,
                VolumeTotalHistoricoKg = Math.Round(treinosComData.Sum(t => t.VolumeTotalKg), 2),
                VolumeSemanaKg = Math.Round(treinosComData.Where(t => t.Dia >= inicioSemana && t.Dia <= hojeUtc).Sum(t => t.VolumeTotalKg), 2),
                VolumeMesKg = Math.Round(treinosComData.Where(t => t.Dia >= inicioMes && t.Dia <= hojeUtc).Sum(t => t.VolumeTotalKg), 2),
                PesoAtualKg = pesoAtual,
                PesoInicialKg = pesoInicial,
                VariacaoPesoKg = variacaoPeso,
                DatasTreinadas = datasTreinadas,
                TreinosPorDia = treinosPorDia,
                VolumePorTreino = volumePorTreino
            };

            return Ok(response);
        }

        private static (int SequenciaAtual, int MaiorSequencia) CalcularSequencias(List<DateOnly> diasOrdenados, DateOnly hoje)
        {
            if (diasOrdenados.Count == 0) return (0, 0);

            int maior = 1;
            int atual = 1;

            for (int i = 1; i < diasOrdenados.Count; i++)
            {
                if (diasOrdenados[i] == diasOrdenados[i - 1].AddDays(1))
                {
                    atual++;
                    if (atual > maior) maior = atual;
                }
                else
                {
                    atual = 1;
                }
            }

            // A sequência atual só permanece ativa se o último treino foi hoje ou ontem
            var ultimoDia = diasOrdenados[^1];
            int sequenciaAtual = (ultimoDia == hoje || ultimoDia == hoje.AddDays(-1)) ? atual : 0;

            return (sequenciaAtual, maior);
        }
    }
}
