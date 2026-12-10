using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Security.Claims;
using System.Text;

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

        /*
         * Exercícios Praticados pelo Usuário (Musculação)
         * Lista os exercícios já executados em treinos salvos, com PR histórico e total de sessões.
         */
        [HttpGet("exercicios-praticados")]
        public async Task<ActionResult<List<ExercicioPraticadoResumoDto>>> ObterExerciciosPraticados()
        {
            var usuarioId = ObterUsuarioIdLogado();

            var registros = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.Series.Any())
                .Select(te => new
                {
                    te.ExercicioId,
                    Nome = te.Exercicio.Nome,
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    CargaMaxima = te.Series.Max(s => (double?)s.Peso) ?? 0.0
                })
                .ToListAsync();

            var resumo = registros
                .GroupBy(r => new { r.ExercicioId, r.Nome, r.GrupoMuscular })
                .Select(g => new ExercicioPraticadoResumoDto
                {
                    ExercicioId = g.Key.ExercicioId,
                    Nome = g.Key.Nome,
                    GrupoMuscular = g.Key.GrupoMuscular,
                    PrKg = Math.Round(g.Max(x => x.CargaMaxima), 2),
                    TotalSessoes = g.Count()
                })
                .OrderByDescending(x => x.TotalSessoes)
                .ThenBy(x => x.Nome)
                .ToList();

            return Ok(resumo);
        }

        /*
         * Progressão de Exercício + PR (Personal Record) + Tonagem
         * Calcula a carga máxima por sessão (ignorando aquecimento) e a tonagem (Reps * Kg) ao longo do tempo.
         */
        [HttpGet("exercicio/{exercicioId}")]
        public async Task<ActionResult<ExercicioProgressaoResponseDto>> ObterProgressaoExercicio(int exercicioId)
        {
            var usuarioId = ObterUsuarioIdLogado();

            var exercicio = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == exercicioId);

            if (exercicio == null)
                return NotFound(new { mensagem = "Exercício não encontrado." });

            var execucoes = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.ExercicioId == exercicioId && te.Series.Any())
                .Select(te => new
                {
                    Data = te.Treino.Data,
                    Series = te.Series.Select(s => new { s.Repeticoes, s.Peso }).ToList()
                })
                .ToListAsync();

            var pontos = execucoes
                .GroupBy(e => e.Data.Date.ToString("yyyy-MM-dd"))
                .OrderBy(g => g.Key)
                .Select(g =>
                {
                    var todasSeriesDoDia = g.SelectMany(x => x.Series).ToList();
                    var cargaMaxDia = todasSeriesDoDia.Count > 0 ? todasSeriesDoDia.Max(s => s.Peso) : 0.0;
                    var tonagemDia = todasSeriesDoDia.Sum(s => s.Peso * s.Repeticoes);

                    return new ExercicioProgressaoPontoDto
                    {
                        Data = g.Key,
                        CargaMaximaKg = Math.Round(cargaMaxDia, 2),
                        TonagemKg = Math.Round(tonagemDia, 2),
                        TotalSeries = todasSeriesDoDia.Count
                    };
                })
                .ToList();

            var pontoPr = pontos.OrderByDescending(p => p.CargaMaximaKg).ThenByDescending(p => p.Data).FirstOrDefault();
            var ultimoPonto = pontos.LastOrDefault();

            var response = new ExercicioProgressaoResponseDto
            {
                ExercicioId = exercicio.Id,
                NomeExercicio = exercicio.Nome,
                GrupoMuscular = exercicio.GrupoMuscular,
                PrHistoricoKg = pontoPr?.CargaMaximaKg ?? 0,
                DataPrHistorico = pontoPr?.Data,
                UltimoPesoMaximoKg = ultimoPonto?.CargaMaximaKg ?? 0,
                UltimaTonagemKg = ultimoPonto?.TonagemKg ?? 0,
                TotalSessoes = pontos.Count,
                Pontos = pontos
            };

            return Ok(response);
        }

        /*
         * Exportação CSV: Histórico de Pesagem
         * Colunas: Data;Peso
         */
        [HttpGet("exportar/pesagem")]
        public async Task<IActionResult> ExportarPesagemCsv()
        {
            var usuarioId = ObterUsuarioIdLogado();
            var ptBr = new CultureInfo("pt-BR");

            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => new { p.Data, p.Peso })
                .ToListAsync();

            var sb = new StringBuilder();
            sb.AppendLine("Data;Peso");

            foreach (var p in pesagens)
            {
                sb.AppendLine($"{p.Data:dd/MM/yyyy};{p.Peso.ToString("0.00", ptBr)}");
            }

            var bytes = GerarBytesCsvUtf8Bom(sb.ToString());
            return File(bytes, "text/csv; charset=utf-8", $"fitpa-pesagem-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        /*
         * Exportação CSV: Histórico Completo de Treinos
         * Colunas: Data;Exercício;Série;Reps;Peso
         */
        [HttpGet("exportar/treinos")]
        public async Task<IActionResult> ExportarTreinosCsv()
        {
            var usuarioId = ObterUsuarioIdLogado();
            var ptBr = new CultureInfo("pt-BR");

            var treinos = await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .OrderByDescending(t => t.Data)
                .Select(t => new
                {
                    t.Data,
                    Exercicios = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new
                        {
                            Nome = te.Exercicio.Nome,
                            te.DuracaoMinutos,
                            te.DistanciaKm,
                            te.Nivel,
                            Series = te.Series
                                .OrderBy(s => s.Id)
                                .Select(s => new { s.Repeticoes, s.Peso })
                                .ToList()
                        })
                        .ToList()
                })
                .ToListAsync();

            var sb = new StringBuilder();
            sb.AppendLine("Data;Exercício;Série;Reps;Peso");

            foreach (var treino in treinos)
            {
                var dataStr = treino.Data.Date.ToString("dd/MM/yyyy");

                foreach (var ex in treino.Exercicios)
                {
                    var nomeSeguro = EscaparCsv(ex.Nome);

                    if (ex.Series.Count > 0)
                    {
                        for (int i = 0; i < ex.Series.Count; i++)
                        {
                            var serie = ex.Series[i];
                            sb.AppendLine($"{dataStr};{nomeSeguro};{i + 1};{serie.Repeticoes};{serie.Peso.ToString("0.##", ptBr)}");
                        }
                    }
                    else
                    {
                        var tempoStr = ex.DuracaoMinutos.HasValue ? $"{ex.DuracaoMinutos} min" : "-";
                        var distNivel = ex.DistanciaKm.HasValue
                            ? $"{ex.DistanciaKm.Value.ToString("0.##", ptBr)} km"
                            : (ex.Nivel.HasValue ? $"Nível {ex.Nivel}" : "-");
                        sb.AppendLine($"{dataStr};{nomeSeguro};Cardio;{tempoStr};{distNivel}");
                    }
                }
            }

            var bytes = GerarBytesCsvUtf8Bom(sb.ToString());
            return File(bytes, "text/csv; charset=utf-8", $"fitpa-treinos-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        /*
         * Exportação CSV: PRs, Progressão por Exercício e Top 5 Treinos com Maior Tonagem
         */
        [HttpGet("exportar/prs")]
        public async Task<IActionResult> ExportarPrsCsv()
        {
            var usuarioId = ObterUsuarioIdLogado();
            var ptBr = new CultureInfo("pt-BR");

            var execucoes = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.Series.Any())
                .Select(te => new
                {
                    te.ExercicioId,
                    Nome = te.Exercicio.Nome,
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    Data = te.Treino.Data,
                    Series = te.Series.Select(s => new { s.Repeticoes, s.Peso }).ToList()
                })
                .ToListAsync();

            var resumoExercicios = execucoes
                .GroupBy(e => new { e.ExercicioId, e.Nome, e.GrupoMuscular })
                .Select(grupoEx =>
                {
                    var sessoes = grupoEx
                        .GroupBy(x => x.Data.Date.ToString("yyyy-MM-dd"))
                        .OrderBy(g => g.Key)
                        .Select(g =>
                        {
                            var seriesDia = g.SelectMany(x => x.Series).ToList();
                            return new
                            {
                                DataIso = g.Key,
                                CargaMax = seriesDia.Max(s => s.Peso),
                                Tonagem = seriesDia.Sum(s => s.Peso * s.Repeticoes)
                            };
                        })
                        .ToList();

                    var melhorPr = sessoes.OrderByDescending(s => s.CargaMax).ThenByDescending(s => s.DataIso).First();
                    var ultimo = sessoes.Last();
                    var maiorTonagem = sessoes.Max(s => s.Tonagem);

                    return new
                    {
                        grupoEx.Key.Nome,
                        grupoEx.Key.GrupoMuscular,
                        PrRecordeKg = Math.Round(melhorPr.CargaMax, 2),
                        DataPrRecorde = FormatarIsoParaBr(melhorPr.DataIso),
                        UltimoPrKg = Math.Round(ultimo.CargaMax, 2),
                        DataUltimoTreino = FormatarIsoParaBr(ultimo.DataIso),
                        MaiorTonagemKg = Math.Round(maiorTonagem, 2),
                        TotalSessoes = sessoes.Count
                    };
                })
                .OrderByDescending(x => x.PrRecordeKg)
                .ThenBy(x => x.Nome)
                .ToList();

            var treinosComTonagem = await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .Select(t => new
                {
                    t.Data,
                    TotalExercicios = t.ExerciciosPraticados.Count,
                    TotalSeries = t.ExerciciosPraticados.SelectMany(te => te.Series).Count(),
                    TonagemTotalKg = t.ExerciciosPraticados
                        .SelectMany(te => te.Series)
                        .Sum(s => (double?)(s.Peso * s.Repeticoes)) ?? 0.0
                })
                .ToListAsync();

            var top5Treinos = treinosComTonagem
                .Where(t => t.TonagemTotalKg > 0)
                .OrderByDescending(t => t.TonagemTotalKg)
                .Take(5)
                .ToList();

            var sb = new StringBuilder();
            sb.AppendLine("PRs E PROGRESSÃO POR EXERCÍCIO");
            sb.AppendLine("Exercício;Grupo Muscular;PR Recorde (kg);Data PR Recorde;Último PR (kg);Data Último Treino;Maior Tonagem no Exercício (kg);Total de Sessões");

            foreach (var item in resumoExercicios)
            {
                sb.AppendLine(
                    $"{EscaparCsv(item.Nome)};{EscaparCsv(item.GrupoMuscular)};" +
                    $"{item.PrRecordeKg.ToString("0.##", ptBr)};{item.DataPrRecorde};" +
                    $"{item.UltimoPrKg.ToString("0.##", ptBr)};{item.DataUltimoTreino};" +
                    $"{item.MaiorTonagemKg.ToString("0.##", ptBr)};{item.TotalSessoes}");
            }

            sb.AppendLine();
            sb.AppendLine("TOP 5 TREINOS COM MAIOR TONAGEM TOTAL");
            sb.AppendLine("Ranking;Data do Treino;Tonagem Total (kg);Total de Exercícios;Total de Séries");

            for (int i = 0; i < top5Treinos.Count; i++)
            {
                var t = top5Treinos[i];
                sb.AppendLine(
                    $"#{i + 1};{t.Data.Date:dd/MM/yyyy};" +
                    $"{Math.Round(t.TonagemTotalKg, 2).ToString("0.##", ptBr)};" +
                    $"{t.TotalExercicios};{t.TotalSeries}");
            }

            var bytes = GerarBytesCsvUtf8Bom(sb.ToString());
            return File(bytes, "text/csv; charset=utf-8", $"fitpa-prs-progressao-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        private static byte[] GerarBytesCsvUtf8Bom(string conteudo)
        {
            var bom = Encoding.UTF8.GetPreamble();
            var corpo = Encoding.UTF8.GetBytes(conteudo);
            var resultado = new byte[bom.Length + corpo.Length];
            Buffer.BlockCopy(bom, 0, resultado, 0, bom.Length);
            Buffer.BlockCopy(corpo, 0, resultado, bom.Length, corpo.Length);
            return resultado;
        }

        private static string EscaparCsv(string valor)
        {
            if (string.IsNullOrEmpty(valor)) return string.Empty;
            if (valor.Contains(';') || valor.Contains('"') || valor.Contains('\n'))
            {
                return $"\"{valor.Replace("\"", "\"\"")}\"";
            }
            return valor;
        }

        private static string FormatarIsoParaBr(string dataIso)
        {
            var partes = dataIso.Split('-');
            return partes.Length == 3 ? $"{partes[2]}/{partes[1]}/{partes[0]}" : dataIso;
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
