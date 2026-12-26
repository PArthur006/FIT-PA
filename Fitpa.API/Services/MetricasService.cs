using System.Globalization;
using System.Text;
using Fitpa.API.Data;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IMetricasService
    {
        Task<MetricasHistoricoResponseDto> ObterHistoricoAsync(int usuarioId, int dias, CancellationToken ct = default);
        Task<List<ExercicioPraticadoResumoDto>> ObterExerciciosPraticadosAsync(int usuarioId, CancellationToken ct = default);
        Task<ExercicioProgressaoResponseDto?> ObterProgressaoExercicioAsync(int usuarioId, int exercicioId, CancellationToken ct = default);
        Task<List<VolumeGrupoMuscularDto>> ObterVolumeSemanalPorGrupoAsync(int usuarioId, int dias = 7, CancellationToken ct = default);
        Task<RecuperacaoMuscularResponseDto> ObterRecuperacaoMuscularAsync(int usuarioId, DateTime? referenciaUtc = null, CancellationToken ct = default);
    }

    /*
     * Serviço de Analytics e Métricas de Performance
     * Contexto IA foi extraído para ContextoIaService e relatórios CSV para ExportacaoCsvService.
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

            var pesoInicial = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderBy(p => p.Data)
                .Select(p => (decimal?)p.Peso)
                .FirstOrDefaultAsync(ct);

            var pesoAtual = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => (decimal?)p.Peso)
                .FirstOrDefaultAsync(ct);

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

        private sealed record DefinicaoGrupoAnatomico(string Chave, string Nome, int HorasBase);

        private static readonly List<DefinicaoGrupoAnatomico> GruposAnatomicos = new()
        {
            new("peito", "Peito", 72),
            new("costas", "Costas", 72),
            new("quadriceps", "Quadríceps", 72),
            new("posterior", "Posterior", 72),
            new("gluteos", "Glúteos", 72),
            new("ombros", "Ombros", 48),
            new("biceps", "Bíceps", 48),
            new("triceps", "Tríceps", 48),
            new("panturrilha", "Panturrilha", 48),
            new("antebraco", "Antebraço", 48),
            new("core", "Core", 48)
        };

        public async Task<RecuperacaoMuscularResponseDto> ObterRecuperacaoMuscularAsync(
            int usuarioId,
            DateTime? referenciaUtc = null,
            CancellationToken ct = default)
        {
            const int janelaDias = 14;
            var agoraUtc = referenciaUtc ?? DateTime.UtcNow;
            var hojeUtc = DateOnly.FromDateTime(agoraUtc);
            var inicioUtc = DateTime.SpecifyKind(hojeUtc.AddDays(-janelaDias).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var fimUtc = DateTime.SpecifyKind(hojeUtc.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);

            var registros = await _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId
                    && te.Treino.Data >= inicioUtc
                    && te.Treino.Data < fimUtc
                    && te.Series.Any())
                .Select(te => new
                {
                    te.TreinoId,
                    TreinoData = te.Treino.Data,
                    GrupoMuscular = te.Exercicio.GrupoMuscular,
                    Tags = te.Exercicio.Tags,
                    SeriesValidas = te.Series.Count(s => s.TipoSerie != "Aquecimento")
                })
                .ToListAsync(ct);

            // Acumula estímulos por (GrupoChave, TreinoId) para somar volume intra-sessão antes do cap de fadiga
            var sessoesPorGrupo = GruposAnatomicos.ToDictionary(
                g => g.Chave,
                _ => new Dictionary<int, (DateTime Data, double SeriesEfetivas, bool TevePrimario)>());

            void AcumularEstimulo(string chave, int treinoId, DateTime treinoData, double pesoSeries, bool primario)
            {
                if (!sessoesPorGrupo.TryGetValue(chave, out var mapa))
                    return;

                if (mapa.TryGetValue(treinoId, out var atual))
                {
                    mapa[treinoId] = (atual.Data, atual.SeriesEfetivas + pesoSeries, atual.TevePrimario || primario);
                }
                else
                {
                    mapa[treinoId] = (treinoData, pesoSeries, primario);
                }
            }

            foreach (var reg in registros)
            {
                if (reg.SeriesValidas <= 0)
                    continue;

                var chavePrimaria = MapearChaveAnatomica(reg.GrupoMuscular);
                var secundariasAdicionadas = new HashSet<string>(StringComparer.Ordinal);

                if (chavePrimaria != null)
                {
                    AcumularEstimulo(chavePrimaria, reg.TreinoId, reg.TreinoData, reg.SeriesValidas * 1.0, primario: true);
                }
                else if (NormalizarTextoAnatomico(reg.GrupoMuscular) == "pernas")
                {
                    // Compatibilidade para exercícios customizados cadastrados como "Pernas"
                    chavePrimaria = "quadriceps";
                    AcumularEstimulo("quadriceps", reg.TreinoId, reg.TreinoData, reg.SeriesValidas * 1.0, primario: true);
                    secundariasAdicionadas.Add("posterior");
                    secundariasAdicionadas.Add("gluteos");
                    AcumularEstimulo("posterior", reg.TreinoId, reg.TreinoData, reg.SeriesValidas * 0.5, primario: false);
                    AcumularEstimulo("gluteos", reg.TreinoId, reg.TreinoData, reg.SeriesValidas * 0.5, primario: false);
                }

                if (reg.Tags != null)
                {
                    foreach (var tag in reg.Tags)
                    {
                        var chaveTag = MapearChaveAnatomica(tag);
                        if (chaveTag == null || chaveTag == chavePrimaria || !secundariasAdicionadas.Add(chaveTag))
                            continue;

                        AcumularEstimulo(chaveTag, reg.TreinoId, reg.TreinoData, reg.SeriesValidas * 0.5, primario: false);
                    }
                }
            }

            var resultadoGrupos = new List<RecuperacaoGrupoMuscularDto>(GruposAnatomicos.Count);
            var inicio7Dias = hojeUtc.AddDays(-6);

            foreach (var def in GruposAnatomicos)
            {
                var sessoes = sessoesPorGrupo[def.Chave].Values
                    .Where(s => s.SeriesEfetivas > 0)
                    .Select(s =>
                    {
                        var dia = DateOnly.FromDateTime(s.Data.Date);
                        var diasPassados = Math.Max(0, hojeUtc.DayNumber - dia.DayNumber);
                        double horasPassadas;
                        if (s.Data.TimeOfDay == TimeSpan.Zero)
                        {
                            // Datas salvas apenas como dia civil (00:00 UTC): hoje = 2h para refletir fadiga imediata
                            horasPassadas = diasPassados == 0 ? 2.0 : diasPassados * 24.0;
                        }
                        else
                        {
                            horasPassadas = Math.Max(0.0, (agoraUtc - s.Data).TotalHours);
                        }

                        var fadigaInicial = Math.Min(100.0, s.SeriesEfetivas * 12.0);
                        return new
                        {
                            Dia = dia,
                            DiasPassados = diasPassados,
                            HorasPassadas = horasPassadas,
                            s.SeriesEfetivas,
                            s.TevePrimario,
                            FadigaInicial = fadigaInicial
                        };
                    })
                    .OrderByDescending(s => s.Dia)
                    .ThenBy(s => s.HorasPassadas)
                    .ToList();

                double CalcularFadigaEm(double offsetHoras)
                {
                    double soma = 0.0;
                    foreach (var s in sessoes)
                    {
                        var horas = s.HorasPassadas + offsetHoras;
                        var fator = Math.Max(0.0, 1.0 - (horas / def.HorasBase));
                        soma += s.FadigaInicial * fator;
                    }
                    return Math.Min(100.0, soma);
                }

                var fadigaAtual = CalcularFadigaEm(0.0);
                var recuperacao = (int)Math.Round(Math.Clamp(100.0 - fadigaAtual, 0.0, 100.0));

                var ultimo = sessoes.FirstOrDefault();
                var diasDesdeUltimo = ultimo?.DiasPassados ?? int.MaxValue;

                string status;
                if (ultimo == null || diasDesdeUltimo > 10)
                {
                    status = "relaxado";
                }
                else if (recuperacao < 50)
                {
                    status = "fadigado";
                }
                else if (recuperacao <= 85)
                {
                    status = "recuperando";
                }
                else
                {
                    status = "recuperado";
                }

                int horasRestantes = 0;
                if (status is "fadigado" or "recuperando")
                {
                    for (int h = 1; h <= def.HorasBase; h++)
                    {
                        if (CalcularFadigaEm(h) <= 15.0)
                        {
                            horasRestantes = h;
                            break;
                        }
                    }
                }

                var ultimoTexto = ultimo == null
                    ? "sem estímulo há +14 dias"
                    : diasDesdeUltimo switch
                    {
                        0 => "hoje",
                        1 => "ontem",
                        _ => $"há {diasDesdeUltimo} dias"
                    };

                var series7Dias = sessoes
                    .Where(s => s.Dia >= inicio7Dias)
                    .Sum(s => s.SeriesEfetivas);

                resultadoGrupos.Add(new RecuperacaoGrupoMuscularDto
                {
                    Grupo = def.Nome,
                    Chave = def.Chave,
                    RecuperacaoPercentual = status == "relaxado" ? 100 : recuperacao,
                    FadigaResidualPercentual = Math.Round(fadigaAtual, 1),
                    Status = status,
                    HorasRecuperacaoBase = def.HorasBase,
                    HorasRestantesEstimadas = horasRestantes,
                    UltimoEstimuloData = ultimo?.Dia.ToString("yyyy-MM-dd"),
                    UltimoEstimuloTexto = ultimoTexto,
                    SeriesUltimoEstimulo = ultimo != null ? Math.Round(ultimo.SeriesEfetivas, 1) : 0,
                    SeriesUltimos7Dias = Math.Round(series7Dias, 1),
                    EstimuloApenasAuxiliar = ultimo != null && !ultimo.TevePrimario
                });
            }

            return new RecuperacaoMuscularResponseDto
            {
                GeradoEmUtc = agoraUtc,
                JanelaDias = janelaDias,
                Grupos = resultadoGrupos
            };
        }

        private static string? MapearChaveAnatomica(string? texto)
        {
            var norm = NormalizarTextoAnatomico(texto);
            if (string.IsNullOrEmpty(norm))
                return null;

            return norm switch
            {
                "peito" or "peitoral" => "peito",
                "costas" or "dorsal" or "dorsais" or "trapezio" or "lombar" or "costas superiores" or "costas inferiores" => "costas",
                "quadriceps" or "adutores" or "adutor" => "quadriceps",
                "posterior" or "posteriores" or "isquiotibiais" or "posterior de coxa" => "posterior",
                "gluteos" or "gluteo" => "gluteos",
                "ombros" or "ombro" or "deltoide" or "deltoides" or "deltoide anterior" or "deltoide lateral" or "deltoide posterior" => "ombros",
                "biceps" or "braquial" => "biceps",
                "triceps" => "triceps",
                "panturrilha" or "panturrilhas" or "gemeos" => "panturrilha",
                "antebraco" or "antebracos" or "punho" => "antebraco",
                "core" or "abdomen" or "abdominais" or "obliquo" or "obliquos" => "core",
                _ => null
            };
        }

        private static string NormalizarTextoAnatomico(string? texto)
        {
            if (string.IsNullOrWhiteSpace(texto))
                return string.Empty;

            var decomposed = texto.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
            var sb = new StringBuilder(decomposed.Length);
            foreach (var c in decomposed)
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                    sb.Append(c);
            }
            return sb.ToString().Normalize(NormalizationForm.FormC);
        }

        private static double CalcularOneRmEpley(double peso, int repeticoes)
        {
            if (peso <= 0 || repeticoes <= 0) return 0;
            if (repeticoes == 1) return peso;
            return peso * (1.0 + repeticoes / 30.0);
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
