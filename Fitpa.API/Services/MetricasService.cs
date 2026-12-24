using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text;

namespace Fitpa.API.Services
{
    public record ArquivoCsvResult(byte[] Bytes, string FileName);

    public interface IMetricasService
    {
        Task<MetricasHistoricoResponseDto> ObterHistoricoAsync(int usuarioId, int dias, CancellationToken ct = default);
        Task<List<ExercicioPraticadoResumoDto>> ObterExerciciosPraticadosAsync(int usuarioId, CancellationToken ct = default);
        Task<ExercicioProgressaoResponseDto?> ObterProgressaoExercicioAsync(int usuarioId, int exercicioId, CancellationToken ct = default);
        Task<List<VolumeGrupoMuscularDto>> ObterVolumeSemanalPorGrupoAsync(int usuarioId, int dias = 7, CancellationToken ct = default);
        Task<ResumoContextoUsuarioDto> ObterContextoIaAsync(int usuarioId, CancellationToken ct = default);
        Task<ArquivoCsvResult> ExportarPesagemCsvAsync(int usuarioId, CancellationToken ct = default);
        Task<ArquivoCsvResult> ExportarTreinosCsvAsync(int usuarioId, CancellationToken ct = default);
        Task<ArquivoCsvResult> ExportarPrsCsvAsync(int usuarioId, CancellationToken ct = default);
    }

    /*
     * Serviço de Analytics, Métricas de Performance e Exportação CSV
     * Desacopla cálculos estatísticos e queries analíticas do MetricasController.
     */
    public class MetricasService : IMetricasService
    {
        private readonly AppDbContext _context;

        public MetricasService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<MetricasHistoricoResponseDto> ObterHistoricoAsync(int usuarioId, int dias, CancellationToken ct = default)
        {
            var janelaDias = Math.Clamp(dias, 7, 365);

            var hojeUtc = DateOnly.FromDateTime(DateTime.UtcNow);
            var inicioSemana = hojeUtc.AddDays(-6);
            var inicioMes = new DateOnly(hojeUtc.Year, hojeUtc.Month, 1);
            var inicioJanela = hojeUtc.AddDays(-(janelaDias + 1));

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
                .ToListAsync(ct);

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

            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderBy(p => p.Data)
                .Select(p => new { p.Data, p.Peso })
                .ToListAsync(ct);

            decimal? pesoInicial = pesagens.FirstOrDefault()?.Peso;
            decimal? pesoAtual = pesagens.LastOrDefault()?.Peso;
            decimal? variacaoPeso = (pesoInicial.HasValue && pesoAtual.HasValue)
                ? Math.Round(pesoAtual.Value - pesoInicial.Value, 2)
                : null;

            var datasTreinadas = treinosComData
                .Where(t => t.Dia >= inicioJanela)
                .Select(t => t.DataIso)
                .Distinct()
                .OrderBy(d => d)
                .ToList();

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

            var diasUnicosAteHoje = treinosComData
                .Where(t => t.Dia <= hojeUtc)
                .Select(t => t.Dia)
                .Distinct()
                .OrderBy(d => d)
                .ToList();

            var (sequenciaAtual, maiorSequencia) = CalcularSequencias(diasUnicosAteHoje, hojeUtc);

            var metaSemanalRaw = await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => (int?)u.MetaSemanalTreinos)
                .FirstOrDefaultAsync(ct);

            var metaSemanal = Math.Clamp(metaSemanalRaw.GetValueOrDefault(4) <= 0 ? 4 : metaSemanalRaw.GetValueOrDefault(4), 1, 7);
            var (treinosSemanaCalendario, semanasConsecutivasMeta, maiorSequenciaSemanasMeta) =
                CalcularSequenciaSemanal(diasUnicosAteHoje, hojeUtc, metaSemanal);

            return new MetricasHistoricoResponseDto
            {
                TotalTreinos = treinosComData.Count,
                TreinosNaSemana = treinosComData.Count(t => t.Dia >= inicioSemana && t.Dia <= hojeUtc),
                TreinosNoMes = treinosComData.Count(t => t.Dia >= inicioMes && t.Dia <= hojeUtc),
                SequenciaAtualDias = sequenciaAtual,
                MaiorSequenciaDias = maiorSequencia,
                MetaSemanalTreinos = metaSemanal,
                TreinosSemanaCalendario = treinosSemanaCalendario,
                MetaSemanalAtingida = treinosSemanaCalendario >= metaSemanal,
                SemanasConsecutivasMeta = semanasConsecutivasMeta,
                MaiorSequenciaSemanasMeta = maiorSequenciaSemanasMeta,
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
        }

        public async Task<List<ExercicioPraticadoResumoDto>> ObterExerciciosPraticadosAsync(int usuarioId, CancellationToken ct = default)
        {
            var registros = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId &&
                    (te.Series.Any() || te.DuracaoMinutos.HasValue || te.DistanciaKm.HasValue || te.Nivel.HasValue))
                .Select(te => new
                {
                    te.ExercicioId,
                    Nome = te.Exercicio.Nome,
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    Tipo = string.IsNullOrWhiteSpace(te.Exercicio.Tipo) ? "Musculacao" : te.Exercicio.Tipo.Trim(),
                    ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                    CargaMaxima = te.Series
                        .Where(s => s.TipoSerie != "Aquecimento")
                        .Max(s => (double?)s.Peso) ?? te.Series.Max(s => (double?)s.Peso),
                    CargaMinima = te.Series
                        .Where(s => s.TipoSerie != "Aquecimento")
                        .Min(s => (double?)s.Peso) ?? te.Series.Min(s => (double?)s.Peso),
                    te.DistanciaKm,
                    te.Nivel,
                    te.DuracaoMinutos
                })
                .ToListAsync(ct);

            return registros
                .GroupBy(r => new { r.ExercicioId, r.Nome, r.GrupoMuscular, r.Tipo, r.ProgressaoInversa })
                .Select(g =>
                {
                    var isCardio = string.Equals(g.Key.Tipo, "Cardio", StringComparison.OrdinalIgnoreCase);
                    double prKg = 0.0;

                    if (!isCardio)
                    {
                        var valoresPr = g.Key.ProgressaoInversa
                            ? g.Where(x => x.CargaMinima.HasValue).Select(x => x.CargaMinima!.Value)
                            : g.Where(x => x.CargaMaxima.HasValue).Select(x => x.CargaMaxima!.Value);

                        prKg = valoresPr.Any()
                            ? Math.Round(g.Key.ProgressaoInversa ? valoresPr.Min() : valoresPr.Max(), 2)
                            : 0.0;
                    }

                    return new ExercicioPraticadoResumoDto
                    {
                        ExercicioId = g.Key.ExercicioId,
                        Nome = g.Key.Nome,
                        GrupoMuscular = g.Key.GrupoMuscular,
                        Tipo = isCardio ? "Cardio" : "Musculacao",
                        ProgressaoInversa = g.Key.ProgressaoInversa,
                        PrKg = prKg,
                        MelhorDistanciaKm = g.Max(x => x.DistanciaKm),
                        MelhorNivel = g.Max(x => x.Nivel),
                        MelhorDuracaoMinutos = g.Max(x => x.DuracaoMinutos),
                        TotalSessoes = g.Count()
                    };
                })
                .OrderByDescending(x => x.TotalSessoes)
                .ThenBy(x => x.Nome)
                .ToList();
        }

        public async Task<ExercicioProgressaoResponseDto?> ObterProgressaoExercicioAsync(int usuarioId, int exercicioId, CancellationToken ct = default)
        {
            var exercicio = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == exercicioId, ct);

            if (exercicio == null)
                return null;

            var tipoNormalizado = string.IsNullOrWhiteSpace(exercicio.Tipo) ? "Musculacao" : exercicio.Tipo.Trim();
            var isCardio = string.Equals(tipoNormalizado, "Cardio", StringComparison.OrdinalIgnoreCase);

            if (isCardio)
            {
                var execucoesCardio = await _context.TreinosExercicios
                    .AsNoTracking()
                    .Where(te => te.Treino.UsuarioId == usuarioId && te.ExercicioId == exercicioId &&
                        (te.DuracaoMinutos.HasValue || te.DistanciaKm.HasValue || te.Nivel.HasValue))
                    .Select(te => new
                    {
                        Data = te.Treino.Data,
                        te.DuracaoMinutos,
                        te.DistanciaKm,
                        te.Nivel
                    })
                    .ToListAsync(ct);

                var pontosCardio = execucoesCardio
                    .GroupBy(e => e.Data.Date.ToString("yyyy-MM-dd"))
                    .OrderBy(g => g.Key)
                    .Select(g =>
                    {
                        var distancias = g.Where(x => x.DistanciaKm.HasValue).Select(x => x.DistanciaKm!.Value).ToList();
                        var niveis = g.Where(x => x.Nivel.HasValue).Select(x => x.Nivel!.Value).ToList();
                        var duracoes = g.Where(x => x.DuracaoMinutos.HasValue).Select(x => x.DuracaoMinutos!.Value).ToList();

                        return new ExercicioProgressaoPontoDto
                        {
                            Data = g.Key,
                            CargaMaximaKg = 0,
                            TonagemKg = 0,
                            TotalSeries = 0,
                            DuracaoMinutos = duracoes.Count > 0 ? duracoes.Sum() : null,
                            DistanciaKm = distancias.Count > 0 ? Math.Round(distancias.Sum(), 2) : null,
                            Nivel = niveis.Count > 0 ? niveis.Max() : null
                        };
                    })
                    .ToList();

                var pontoMelhorDistancia = pontosCardio
                    .Where(p => p.DistanciaKm.HasValue)
                    .OrderByDescending(p => p.DistanciaKm!.Value)
                    .ThenByDescending(p => p.Data)
                    .FirstOrDefault();

                var ultimoCardio = pontosCardio.LastOrDefault();

                return new ExercicioProgressaoResponseDto
                {
                    ExercicioId = exercicio.Id,
                    NomeExercicio = exercicio.Nome,
                    GrupoMuscular = exercicio.GrupoMuscular,
                    Tipo = "Cardio",
                    ProgressaoInversa = false,
                    MelhorDistanciaKm = pontoMelhorDistancia?.DistanciaKm,
                    DataMelhorDistancia = pontoMelhorDistancia?.Data,
                    MelhorNivel = pontosCardio.Where(p => p.Nivel.HasValue).Select(p => p.Nivel).Max(),
                    MelhorDuracaoMinutos = pontosCardio.Where(p => p.DuracaoMinutos.HasValue).Select(p => p.DuracaoMinutos).Max(),
                    UltimaDistanciaKm = ultimoCardio?.DistanciaKm,
                    UltimoNivel = ultimoCardio?.Nivel,
                    UltimaDuracaoMinutos = ultimoCardio?.DuracaoMinutos,
                    TotalSessoes = pontosCardio.Count,
                    Pontos = pontosCardio
                };
            }

            var execucoes = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.ExercicioId == exercicioId && te.Series.Any())
                .Select(te => new
                {
                    Data = te.Treino.Data,
                    Series = te.Series.Select(s => new { s.Repeticoes, s.Peso, s.TipoSerie }).ToList()
                })
                .ToListAsync(ct);

            var pontos = execucoes
                .GroupBy(e => e.Data.Date.ToString("yyyy-MM-dd"))
                .OrderBy(g => g.Key)
                .Select(g =>
                {
                    var todasSeriesDoDia = g.SelectMany(x => x.Series).ToList();
                    var seriesValidas = todasSeriesDoDia
                        .Where(s => !string.Equals(s.TipoSerie, "Aquecimento", StringComparison.OrdinalIgnoreCase))
                        .ToList();
                    if (seriesValidas.Count == 0)
                        seriesValidas = todasSeriesDoDia;

                    var cargaPrDia = seriesValidas.Count > 0
                        ? (exercicio.ProgressaoInversa
                            ? seriesValidas.Min(s => s.Peso)
                            : seriesValidas.Max(s => s.Peso))
                        : 0.0;
                    var tonagemDia = seriesValidas.Sum(s => s.Peso * s.Repeticoes);
                    var oneRmDia = (!exercicio.ProgressaoInversa && seriesValidas.Count > 0)
                        ? seriesValidas.Max(s => CalcularOneRmEpley(s.Peso, s.Repeticoes))
                        : 0.0;

                    return new ExercicioProgressaoPontoDto
                    {
                        Data = g.Key,
                        CargaMaximaKg = Math.Round(cargaPrDia, 2),
                        TonagemKg = Math.Round(tonagemDia, 2),
                        OneRmEstimadoKg = Math.Round(oneRmDia, 1),
                        TotalSeries = seriesValidas.Count
                    };
                })
                .ToList();

            var pontoPr = exercicio.ProgressaoInversa
                ? pontos.OrderBy(p => p.CargaMaximaKg).ThenByDescending(p => p.Data).FirstOrDefault()
                : pontos.OrderByDescending(p => p.CargaMaximaKg).ThenByDescending(p => p.Data).FirstOrDefault();

            var ultimoPonto = pontos.LastOrDefault();
            var melhorOneRm = pontos.Count > 0 ? pontos.Max(p => p.OneRmEstimadoKg) : 0.0;

            return new ExercicioProgressaoResponseDto
            {
                ExercicioId = exercicio.Id,
                NomeExercicio = exercicio.Nome,
                GrupoMuscular = exercicio.GrupoMuscular,
                Tipo = "Musculacao",
                ProgressaoInversa = exercicio.ProgressaoInversa,
                PrHistoricoKg = pontoPr?.CargaMaximaKg ?? 0,
                DataPrHistorico = pontoPr?.Data,
                UltimoPesoMaximoKg = ultimoPonto?.CargaMaximaKg ?? 0,
                UltimaTonagemKg = ultimoPonto?.TonagemKg ?? 0,
                MelhorOneRmEstimadoKg = Math.Round(melhorOneRm, 1),
                TotalSessoes = pontos.Count,
                Pontos = pontos
            };
        }

        public async Task<List<VolumeGrupoMuscularDto>> ObterVolumeSemanalPorGrupoAsync(int usuarioId, int dias = 7, CancellationToken ct = default)
        {
            var janelaDias = Math.Clamp(dias, 1, 90);
            var inicioUtc = DateTime.SpecifyKind(DateTime.UtcNow.Date.AddDays(-(janelaDias - 1)), DateTimeKind.Utc);

            var registros = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId && te.Treino.Data >= inicioUtc && te.Series.Any())
                .Select(te => new
                {
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    Series = te.Series
                        .Where(s => s.TipoSerie != "Aquecimento")
                        .Select(s => new { s.Repeticoes, s.Peso })
                        .ToList()
                })
                .ToListAsync(ct);

            return registros
                .Where(r => !string.IsNullOrWhiteSpace(r.GrupoMuscular) && r.Series.Count > 0)
                .GroupBy(r => r.GrupoMuscular.Trim())
                .Select(g =>
                {
                    var seriesValidas = g.Sum(x => x.Series.Count);
                    var volume = g.Sum(x => x.Series.Sum(s => s.Peso * s.Repeticoes));
                    var status = seriesValidas < 10 ? "Abaixo" : (seriesValidas <= 20 ? "Ideal" : "Alto");

                    return new VolumeGrupoMuscularDto
                    {
                        GrupoMuscular = g.Key,
                        SeriesValidas = seriesValidas,
                        VolumeTotalKg = Math.Round(volume, 2),
                        MetaMinimaSeries = 10,
                        MetaMaximaSeries = 20,
                        Status = status
                    };
                })
                .OrderByDescending(x => x.SeriesValidas)
                .ThenBy(x => x.GrupoMuscular)
                .ToList();
        }

        public async Task<ResumoContextoUsuarioDto> ObterContextoIaAsync(int usuarioId, CancellationToken ct = default)
        {
            var historico = await ObterHistoricoAsync(usuarioId, 30, ct);
            var volumeSemanal = await ObterVolumeSemanalPorGrupoAsync(usuarioId, 7, ct);
            var praticados = await ObterExerciciosPraticadosAsync(usuarioId, ct);

            var rotinasAtivas = await _context.Rotinas
                .AsNoTracking()
                .Where(r => r.UsuarioId == usuarioId)
                .OrderBy(r => r.Nome)
                .Select(r => string.IsNullOrWhiteSpace(r.DiaDaSemana) ? r.Nome : $"{r.Nome} ({r.DiaDaSemana})")
                .Take(10)
                .ToListAsync(ct);

            var ultimaCintura = await _context.MedidasCorporais
                .AsNoTracking()
                .Where(m => m.UsuarioId == usuarioId && m.CinturaCm != null)
                .OrderByDescending(m => m.Data)
                .Select(m => m.CinturaCm)
                .FirstOrDefaultAsync(ct);

            return new ResumoContextoUsuarioDto
            {
                GeradoEmUtc = DateTime.UtcNow,
                TreinosUltimos30Dias = historico.TreinosPorDia.Count,
                SequenciaAtualDias = historico.SequenciaAtualDias,
                PesoAtualKg = historico.PesoAtualKg,
                VariacaoPesoKg = historico.VariacaoPesoKg,
                UltimaCinturaCm = ultimaCintura,
                VolumeSemanalPorGrupo = volumeSemanal,
                PrincipaisPrs = praticados.Take(12).ToList(),
                RotinasAtivas = rotinasAtivas
            };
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
                            te.DuracaoMinutos,
                            te.DistanciaKm,
                            te.Nivel,
                            Series = te.Series
                                .Select(s => new { s.Id, s.Repeticoes, s.Peso })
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
                        for (int i = 0; i < seriesOrdenadas.Count; i++)
                        {
                            var serie = seriesOrdenadas[i];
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

        private static double CalcularOneRmEpley(double peso, int repeticoes)
        {
            if (peso <= 0 || repeticoes <= 0) return 0;
            if (repeticoes == 1) return peso;
            return peso * (1.0 + repeticoes / 30.0);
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

        private static (int TreinosSemanaAtual, int SemanasConsecutivas, int MaiorSequenciaSemanas) CalcularSequenciaSemanal(
            List<DateOnly> diasUnicosOrdenados,
            DateOnly hojeUtc,
            int metaSemanal)
        {
            static DateOnly InicioSemanaDomingo(DateOnly d) => d.AddDays(-(int)d.DayOfWeek);

            var semanaAtualInicio = InicioSemanaDomingo(hojeUtc);

            if (diasUnicosOrdenados.Count == 0)
                return (0, 0, 0);

            var contagemPorSemana = diasUnicosOrdenados
                .GroupBy(InicioSemanaDomingo)
                .ToDictionary(g => g.Key, g => g.Count());

            var treinosSemanaAtual = contagemPorSemana.GetValueOrDefault(semanaAtualInicio, 0);

            // Streak Protection: se a semana atual ainda está em andamento e não bateu a meta,
            // a sequência conta a partir da semana anterior sem punir dias de descanso legítimos.
            var cursor = treinosSemanaAtual >= metaSemanal
                ? semanaAtualInicio
                : semanaAtualInicio.AddDays(-7);

            int sequenciaAtual = 0;
            while (contagemPorSemana.TryGetValue(cursor, out var qtd) && qtd >= metaSemanal)
            {
                sequenciaAtual++;
                cursor = cursor.AddDays(-7);
            }

            var semanasBatidas = contagemPorSemana
                .Where(kv => kv.Value >= metaSemanal)
                .Select(kv => kv.Key)
                .OrderBy(d => d)
                .ToList();

            int maiorSequencia = 0;
            int corrida = 0;
            for (int i = 0; i < semanasBatidas.Count; i++)
            {
                if (i == 0 || semanasBatidas[i] == semanasBatidas[i - 1].AddDays(7))
                {
                    corrida++;
                }
                else
                {
                    corrida = 1;
                }
                if (corrida > maiorSequencia)
                    maiorSequencia = corrida;
            }

            return (treinosSemanaAtual, sequenciaAtual, maiorSequencia);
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

            var ultimoDia = diasOrdenados[^1];
            int sequenciaAtual = (ultimoDia == hoje || ultimoDia == hoje.AddDays(-1)) ? atual : 0;

            return (sequenciaAtual, maior);
        }
    }
}
