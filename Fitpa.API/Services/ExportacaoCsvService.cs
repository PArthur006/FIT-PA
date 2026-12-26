using Fitpa.API.Data;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text;

namespace Fitpa.API.Services
{
    public record ArquivoCsvResult(byte[] Bytes, string FileName);

    public interface IExportacaoCsvService
    {
        Task<ArquivoCsvResult> ExportarPesagemCsvAsync(int usuarioId, CancellationToken ct = default);
        Task<ArquivoCsvResult> ExportarTreinosCsvAsync(int usuarioId, CancellationToken ct = default);
        Task<ArquivoCsvResult> ExportarPrsCsvAsync(int usuarioId, CancellationToken ct = default);
    }

    /*
     * Serviço dedicado à geração de relatórios CSV (UTF-8 BOM, delimitado por ';')
     * Desacopla formatação de planilhas do MetricasService.
     */
    public class ExportacaoCsvService : IExportacaoCsvService
    {
        private readonly AppDbContext _context;

        public ExportacaoCsvService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<ArquivoCsvResult> ExportarPesagemCsvAsync(int usuarioId, CancellationToken ct = default)
        {
            var ptBr = new CultureInfo("pt-BR");

            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => new { p.Data, p.Peso })
                .ToListAsync(ct);

            var sb = new StringBuilder();
            sb.AppendLine("Data;Peso");

            foreach (var p in pesagens)
            {
                sb.AppendLine($"{p.Data:dd/MM/yyyy};{p.Peso.ToString("0.00", ptBr)}");
            }

            return new ArquivoCsvResult(
                GerarBytesCsvUtf8Bom(sb.ToString()),
                $"fitpa-pesagem-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        public async Task<ArquivoCsvResult> ExportarTreinosCsvAsync(int usuarioId, CancellationToken ct = default)
        {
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
                            Tipo = te.Exercicio.Tipo,
                            te.DuracaoMinutos,
                            te.DistanciaKm,
                            te.Nivel,
                            Series = te.Series
                                .Select(s => new { s.Id, s.Repeticoes, s.Peso, s.DuracaoSegundos })
                                .ToList()
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            var sb = new StringBuilder();
            sb.AppendLine("Data;Exercício;Série;Reps;Peso");

            foreach (var treino in treinos)
            {
                var dataStr = treino.Data.Date.ToString("dd/MM/yyyy");

                foreach (var ex in treino.Exercicios)
                {
                    var nomeSeguro = EscaparCsv(ex.Nome);
                    var seriesOrdenadas = ex.Series.OrderBy(s => s.Id).ToList();

                    if (seriesOrdenadas.Count > 0)
                    {
                        var isIsometria = string.Equals(ex.Tipo?.Trim(), "Isometria", StringComparison.OrdinalIgnoreCase);
                        for (int i = 0; i < seriesOrdenadas.Count; i++)
                        {
                            var serie = seriesOrdenadas[i];
                            if (isIsometria)
                            {
                                sb.AppendLine($"{dataStr};{nomeSeguro};{i + 1};{serie.DuracaoSegundos ?? 0}s;-");
                            }
                            else
                            {
                                sb.AppendLine($"{dataStr};{nomeSeguro};{i + 1};{serie.Repeticoes};{serie.Peso.ToString("0.##", ptBr)}");
                            }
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

            return new ArquivoCsvResult(
                GerarBytesCsvUtf8Bom(sb.ToString()),
                $"fitpa-treinos-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        public async Task<ArquivoCsvResult> ExportarPrsCsvAsync(int usuarioId, CancellationToken ct = default)
        {
            var ptBr = new CultureInfo("pt-BR");

            var execucoes = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.Series.Any())
                .Select(te => new
                {
                    te.ExercicioId,
                    Nome = te.Exercicio.Nome,
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                    Data = te.Treino.Data,
                    Series = te.Series.Select(s => new { s.Repeticoes, s.Peso }).ToList()
                })
                .ToListAsync(ct);

            var resumoExercicios = execucoes
                .GroupBy(e => new { e.ExercicioId, e.Nome, e.GrupoMuscular, e.ProgressaoInversa })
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
                                CargaPr = grupoEx.Key.ProgressaoInversa
                                    ? seriesDia.Min(s => s.Peso)
                                    : seriesDia.Max(s => s.Peso),
                                Tonagem = seriesDia.Sum(s => s.Peso * s.Repeticoes)
                            };
                        })
                        .ToList();

                    var melhorPr = grupoEx.Key.ProgressaoInversa
                        ? sessoes.OrderBy(s => s.CargaPr).ThenByDescending(s => s.DataIso).First()
                        : sessoes.OrderByDescending(s => s.CargaPr).ThenByDescending(s => s.DataIso).First();
                    var ultimo = sessoes.Last();
                    var maiorTonagem = sessoes.Max(s => s.Tonagem);

                    return new
                    {
                        grupoEx.Key.Nome,
                        grupoEx.Key.GrupoMuscular,
                        PrRecordeKg = Math.Round(melhorPr.CargaPr, 2),
                        DataPrRecorde = FormatarIsoParaBr(melhorPr.DataIso),
                        UltimoPrKg = Math.Round(ultimo.CargaPr, 2),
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
                .ToListAsync(ct);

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

            return new ArquivoCsvResult(
                GerarBytesCsvUtf8Bom(sb.ToString()),
                $"fitpa-prs-progressao-{DateTime.UtcNow:yyyyMMdd}.csv");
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
    }
}
