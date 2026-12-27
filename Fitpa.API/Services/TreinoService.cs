using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface ITreinoService
    {
        Task<TreinoResponseDto?> ObterTreinoPorDataAsync(int usuarioId, DateOnly dataAlvo, CancellationToken ct = default);
        Task<TreinoResponseDto?> ObterUltimoTreinoAsync(int usuarioId, CancellationToken ct = default);
        Task<List<UltimaExecucaoExercicioDto>> ObterUltimasExecucoesAsync(int usuarioId, int? excluirTreinoId = null, CancellationToken ct = default);
        Task<ServiceResult> RegistrarTreinoAsync(int usuarioId, TreinoCreateDto dto, CancellationToken ct = default);
        Task<ServiceResult> AtualizarTreinoAsync(int usuarioId, int treinoId, TreinoCreateDto dto, CancellationToken ct = default);
        Task<ServiceResult> DeletarTreinoAsync(int usuarioId, int treinoId, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio de Treinos
     * Centraliza regras de execução, histórico de cargas e CRUD de treinos para Controllers e futuros agentes de IA.
     */
    public class TreinoService : ITreinoService
    {
        private readonly AppDbContext _context;
        private readonly IGamificacaoService? _gamificacaoService;

        public TreinoService(AppDbContext context, IGamificacaoService? gamificacaoService = null)
        {
            _context = context;
            _gamificacaoService = gamificacaoService;
        }

        public async Task<TreinoResponseDto?> ObterTreinoPorDataAsync(int usuarioId, DateOnly dataAlvo, CancellationToken ct = default)
        {
            var inicioDia = DateTime.SpecifyKind(dataAlvo.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var fimDia = inicioDia.AddDays(1);

            return await _context.Treinos
                .AsNoTracking()
                .AsSingleQuery()
                .Where(t => t.UsuarioId == usuarioId && t.Data >= inicioDia && t.Data < fimDia)
                .OrderByDescending(t => t.Id)
                .Select(t => new TreinoResponseDto
                {
                    Id = t.Id,
                    Data = t.Data,
                    DuracaoTotalSegundos = t.DuracaoTotalSegundos,
                    TempoDescansoSegundos = t.TempoDescansoSegundos,
                    ExerciciosExecutados = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new TreinoExercicioResponseDto
                        {
                            ExercicioId = te.ExercicioId,
                            NomeExercicio = te.Exercicio.Nome,
                            GrupoMuscular = te.Exercicio.GrupoMuscular,
                            Tipo = string.IsNullOrWhiteSpace(te.Exercicio.Tipo) ? "Musculacao" : te.Exercicio.Tipo.Trim(),
                            ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                            MidiaUrls = te.Exercicio.MidiaUrls ?? new List<string>(),
                            Instrucoes = te.Exercicio.Instrucoes ?? new List<string>(),
                            Ordem = te.Ordem,
                            DuracaoMinutos = te.DuracaoMinutos,
                            DistanciaKm = te.DistanciaKm,
                            Nivel = te.Nivel,
                            Series = te.Series
                                .Select(s => new TreinoSerieResponseDto
                                {
                                    Repeticoes = s.Repeticoes,
                                    Peso = s.Peso,
                                    DuracaoSegundos = s.DuracaoSegundos,
                                    Nota = s.Nota,
                                    TipoSerie = string.IsNullOrWhiteSpace(s.TipoSerie) ? "Trabalho" : s.TipoSerie,
                                    Rpe = s.Rpe,
                                    Concluida = s.Concluida
                                })
                                .ToList()
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync(ct);
        }

        public async Task<TreinoResponseDto?> ObterUltimoTreinoAsync(int usuarioId, CancellationToken ct = default)
        {
            return await _context.Treinos
                .AsNoTracking()
                .AsSingleQuery()
                .Where(t => t.UsuarioId == usuarioId && t.ExerciciosPraticados.Any())
                .OrderByDescending(t => t.Data)
                .ThenByDescending(t => t.Id)
                .Select(t => new TreinoResponseDto
                {
                    Id = t.Id,
                    Data = t.Data,
                    DuracaoTotalSegundos = t.DuracaoTotalSegundos,
                    TempoDescansoSegundos = t.TempoDescansoSegundos,
                    ExerciciosExecutados = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new TreinoExercicioResponseDto
                        {
                            ExercicioId = te.ExercicioId,
                            NomeExercicio = te.Exercicio.Nome,
                            GrupoMuscular = te.Exercicio.GrupoMuscular,
                            Tipo = string.IsNullOrWhiteSpace(te.Exercicio.Tipo) ? "Musculacao" : te.Exercicio.Tipo.Trim(),
                            ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                            MidiaUrls = te.Exercicio.MidiaUrls ?? new List<string>(),
                            Instrucoes = te.Exercicio.Instrucoes ?? new List<string>(),
                            Ordem = te.Ordem,
                            DuracaoMinutos = te.DuracaoMinutos,
                            DistanciaKm = te.DistanciaKm,
                            Nivel = te.Nivel,
                            Series = te.Series
                                .OrderBy(s => s.Id)
                                .Select(s => new TreinoSerieResponseDto
                                {
                                    Repeticoes = s.Repeticoes,
                                    Peso = s.Peso,
                                    DuracaoSegundos = s.DuracaoSegundos,
                                    Nota = s.Nota,
                                    TipoSerie = string.IsNullOrWhiteSpace(s.TipoSerie) ? "Trabalho" : s.TipoSerie,
                                    Rpe = s.Rpe,
                                    Concluida = s.Concluida
                                })
                                .ToList()
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync(ct);
        }

        public async Task<List<UltimaExecucaoExercicioDto>> ObterUltimasExecucoesAsync(int usuarioId, int? excluirTreinoId = null, CancellationToken ct = default)
        {
            var baseQuery = _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId);

            if (excluirTreinoId.HasValue)
            {
                baseQuery = baseQuery.Where(te => te.TreinoId != excluirTreinoId.Value);
            }

            // Passo 1: varredura leve apenas de IDs (sem JOIN em Series) para descobrir o registro mais recente de cada exercício.
            var ultimosPorExercicio = await baseQuery
                .OrderByDescending(te => te.Treino.Data)
                .ThenByDescending(te => te.TreinoId)
                .ThenByDescending(te => te.Id)
                .Select(te => new { te.Id, te.ExercicioId })
                .Take(2000)
                .ToListAsync(ct);

            var idsMaisRecentes = ultimosPorExercicio
                .GroupBy(x => x.ExercicioId)
                .Select(g => g.First().Id)
                .ToList();

            if (idsMaisRecentes.Count == 0)
            {
                return new List<UltimaExecucaoExercicioDto>();
            }

            // Passo 2: busca Series e metadados somente para os 1-por-exercício selecionados.
            var registros = await _context.TreinosExercicios
                .AsNoTracking()
                .AsSingleQuery()
                .Where(te => idsMaisRecentes.Contains(te.Id))
                .Select(te => new
                {
                    te.ExercicioId,
                    ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                    Data = te.Treino.Data,
                    te.DuracaoMinutos,
                    te.DistanciaKm,
                    te.Nivel,
                    Series = te.Series
                        .Select(s => new
                        {
                            s.Id,
                            s.Repeticoes,
                            s.Peso,
                            s.DuracaoSegundos,
                            s.Nota,
                            s.TipoSerie,
                            s.Rpe,
                            s.Concluida
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            return registros
                .Select(ultimo =>
                {
                    var seriesOrdenadas = ultimo.Series
                        .OrderBy(s => s.Id)
                        .Select(s => new TreinoSerieResponseDto
                        {
                            Repeticoes = s.Repeticoes,
                            Peso = s.Peso,
                            DuracaoSegundos = s.DuracaoSegundos,
                            Nota = s.Nota,
                            TipoSerie = string.IsNullOrWhiteSpace(s.TipoSerie) ? "Trabalho" : s.TipoSerie,
                            Rpe = s.Rpe,
                            Concluida = s.Concluida
                        })
                        .ToList();

                    var seriesValidas = seriesOrdenadas
                        .Where(s => !string.Equals(s.TipoSerie, "Aquecimento", StringComparison.OrdinalIgnoreCase))
                        .ToList();
                    if (seriesValidas.Count == 0)
                        seriesValidas = seriesOrdenadas;

                    var serieDestaque = ultimo.ProgressaoInversa
                        ? seriesValidas
                            .OrderBy(s => s.Peso)
                            .ThenByDescending(s => s.Repeticoes)
                            .FirstOrDefault()
                        : seriesValidas
                            .OrderByDescending(s => s.Peso)
                            .ThenByDescending(s => s.Repeticoes)
                            .FirstOrDefault();

                    var duracoesValidas = seriesValidas
                        .Where(s => s.DuracaoSegundos.HasValue && s.DuracaoSegundos.Value > 0)
                        .Select(s => s.DuracaoSegundos!.Value)
                        .ToList();

                    return new UltimaExecucaoExercicioDto
                    {
                        ExercicioId = ultimo.ExercicioId,
                        Data = ultimo.Data.Date.ToString("yyyy-MM-dd"),
                        PesoDestaque = serieDestaque?.Peso ?? 0.0,
                        RepeticoesDestaque = serieDestaque?.Repeticoes ?? 0,
                        DuracaoSegundosDestaque = duracoesValidas.Count > 0 ? duracoesValidas.Max() : null,
                        Series = seriesOrdenadas,
                        DuracaoMinutos = ultimo.DuracaoMinutos,
                        DistanciaKm = ultimo.DistanciaKm,
                        Nivel = ultimo.Nivel
                    };
                })
                .ToList();
        }

        public async Task<ServiceResult> RegistrarTreinoAsync(int usuarioId, TreinoCreateDto dto, CancellationToken ct = default)
        {
            var operationId = dto.OperationId?.Trim();
            if (!string.IsNullOrWhiteSpace(operationId))
            {
                var existente = await _context.Treinos
                    .AsNoTracking()
                    .FirstOrDefaultAsync(t => t.UsuarioId == usuarioId && t.OperationId == operationId, ct);

                if (existente != null)
                {
                    return new ServiceResult(StatusCodes.Status200OK, new TreinoSalvoResponseDto
                    {
                        Mensagem = "Treino já havia sido registrado.",
                        TreinoId = existente.Id,
                        NovosPrs = new List<NovoPrDetectadoDto>()
                    });
                }
            }

            var (metaExercicios, idsInexistentes) = await ObterMetadadosExerciciosAsync(
                usuarioId,
                dto.ExerciciosExecutados.Select(e => e.ExercicioId),
                ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            var novosPrs = await DetectarNovosPrsAsync(usuarioId, dto.ExerciciosExecutados, metaExercicios, null, ct);

            var (duracaoSeg, descansoSeg) = NormalizarTemposSessao(dto.DuracaoTotalSegundos, dto.TempoDescansoSegundos);

            var novoTreino = new Treino
            {
                UsuarioId = usuarioId,
                OperationId = operationId,
                Data = NormalizarDataUtc(dto.Data),
                DuracaoTotalSegundos = duracaoSeg,
                TempoDescansoSegundos = descansoSeg,
                ExerciciosPraticados = new List<TreinoExercicio>()
            };

            int ordemExercicio = 1;
            foreach (var exDto in dto.ExerciciosExecutados)
            {
                var treinoExercicio = new TreinoExercicio
                {
                    ExercicioId = exDto.ExercicioId,
                    Ordem = ordemExercicio++,
                    DuracaoMinutos = exDto.DuracaoMinutos,
                    DistanciaKm = exDto.DistanciaKm,
                    Nivel = exDto.Nivel,
                    Series = (exDto.Series ?? new List<TreinoSerieCreateDto>()).Select(s => new TreinoSerie
                    {
                        Repeticoes = s.Repeticoes,
                        Peso = s.Peso,
                        DuracaoSegundos = s.DuracaoSegundos,
                        Nota = string.IsNullOrWhiteSpace(s.Nota) ? null : s.Nota.Trim(),
                        TipoSerie = NormalizarTipoSerie(s.TipoSerie),
                        Rpe = s.Rpe,
                        Concluida = s.Concluida
                    }).ToList()
                };

                novoTreino.ExerciciosPraticados.Add(treinoExercicio);
            }

            _context.Treinos.Add(novoTreino);
            await _context.SaveChangesAsync(ct);

            CreditosGanhosTreinoDto? creditosGanhos = null;
            if (_gamificacaoService != null)
            {
                creditosGanhos = await _gamificacaoService.ProcessarRecompensasTreinoAsync(
                    usuarioId,
                    novoTreino,
                    novosPrs,
                    ct);
            }

            return new ServiceResult(StatusCodes.Status200OK, new TreinoSalvoResponseDto
            {
                Mensagem = "Treino registrado com sucesso!",
                TreinoId = novoTreino.Id,
                NovosPrs = novosPrs,
                CreditosGanhos = creditosGanhos
            });
        }

        public async Task<ServiceResult> AtualizarTreinoAsync(int usuarioId, int treinoId, TreinoCreateDto dto, CancellationToken ct = default)
        {
            var treino = await _context.Treinos
                .Include(t => t.ExerciciosPraticados)
                    .ThenInclude(te => te.Series)
                .FirstOrDefaultAsync(t => t.Id == treinoId && t.UsuarioId == usuarioId, ct);

            if (treino == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Treino não encontrado." });

            var (metaExercicios, idsInexistentes) = await ObterMetadadosExerciciosAsync(
                usuarioId,
                dto.ExerciciosExecutados.Select(e => e.ExercicioId),
                ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            var novosPrs = await DetectarNovosPrsAsync(usuarioId, dto.ExerciciosExecutados, metaExercicios, treinoId, ct);

            var (duracaoSeg, descansoSeg) = NormalizarTemposSessao(dto.DuracaoTotalSegundos, dto.TempoDescansoSegundos);

            treino.Data = NormalizarDataUtc(dto.Data);
            if (duracaoSeg.HasValue) treino.DuracaoTotalSegundos = duracaoSeg;
            if (descansoSeg.HasValue) treino.TempoDescansoSegundos = descansoSeg;

            foreach (var exAntigo in treino.ExerciciosPraticados)
            {
                _context.TreinosSeries.RemoveRange(exAntigo.Series);
            }
            _context.TreinosExercicios.RemoveRange(treino.ExerciciosPraticados);
            treino.ExerciciosPraticados.Clear();

            int ordemExercicio = 1;
            foreach (var exDto in dto.ExerciciosExecutados)
            {
                var treinoExercicio = new TreinoExercicio
                {
                    TreinoId = treino.Id,
                    ExercicioId = exDto.ExercicioId,
                    Ordem = ordemExercicio++,
                    DuracaoMinutos = exDto.DuracaoMinutos,
                    DistanciaKm = exDto.DistanciaKm,
                    Nivel = exDto.Nivel,
                    Series = (exDto.Series ?? new List<TreinoSerieCreateDto>()).Select(s => new TreinoSerie
                    {
                        Repeticoes = s.Repeticoes,
                        Peso = s.Peso,
                        DuracaoSegundos = s.DuracaoSegundos,
                        Nota = string.IsNullOrWhiteSpace(s.Nota) ? null : s.Nota.Trim(),
                        TipoSerie = NormalizarTipoSerie(s.TipoSerie),
                        Rpe = s.Rpe,
                        Concluida = s.Concluida
                    }).ToList()
                };

                treino.ExerciciosPraticados.Add(treinoExercicio);
            }

            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new TreinoSalvoResponseDto
            {
                Mensagem = "Treino atualizado com sucesso!",
                TreinoId = treino.Id,
                NovosPrs = novosPrs
            });
        }

        public async Task<ServiceResult> DeletarTreinoAsync(int usuarioId, int treinoId, CancellationToken ct = default)
        {
            var treino = await _context.Treinos
                .FirstOrDefaultAsync(t => t.Id == treinoId && t.UsuarioId == usuarioId, ct);

            if (treino == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Treino não encontrado." });

            _context.Treinos.Remove(treino);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Treino excluído com sucesso!" });
        }

        private sealed record ExercicioMeta(int Id, string Nome, string Tipo, bool ProgressaoInversa);

        private async Task<List<NovoPrDetectadoDto>> DetectarNovosPrsAsync(
            int usuarioId,
            List<TreinoExercicioCreateDto> exerciciosAtuais,
            Dictionary<int, ExercicioMeta> metaExercicios,
            int? excluirTreinoId,
            CancellationToken ct)
        {
            var exerciciosComSeries = exerciciosAtuais
                .Where(e => e.Series != null && e.Series.Count > 0)
                .ToList();

            if (exerciciosComSeries.Count == 0)
                return new List<NovoPrDetectadoDto>();

            var ids = exerciciosComSeries.Select(e => e.ExercicioId).Distinct().ToList();

            // Agregação direta no PostgreSQL (GROUP BY): retorna apenas 1-2 linhas por exercício
            // em vez de carregar todo o histórico de séries na memória do servidor.
            var historicoQuery = _context.TreinosSeries
                .AsNoTracking()
                .Where(s => s.TreinoExercicio.Treino.UsuarioId == usuarioId
                    && ids.Contains(s.TreinoExercicio.ExercicioId));

            if (excluirTreinoId.HasValue)
            {
                historicoQuery = historicoQuery.Where(s => s.TreinoExercicio.TreinoId != excluirTreinoId.Value);
            }

            var agregados = await historicoQuery
                .GroupBy(s => new
                {
                    s.TreinoExercicio.ExercicioId,
                    IsAquecimento = s.TipoSerie == "Aquecimento"
                })
                .Select(g => new
                {
                    g.Key.ExercicioId,
                    g.Key.IsAquecimento,
                    MaxPeso = g.Max(s => s.Peso),
                    MinPeso = g.Min(s => s.Peso)
                })
                .ToListAsync(ct);

            var historicoPorExercicio = agregados
                .GroupBy(a => a.ExercicioId)
                .ToDictionary(g => g.Key, g => g.ToList());

            var novosPrs = new List<NovoPrDetectadoDto>();

            foreach (var grupoAtual in exerciciosComSeries.GroupBy(e => e.ExercicioId))
            {
                if (!metaExercicios.TryGetValue(grupoAtual.Key, out var meta))
                    continue;

                if (!string.Equals(meta.Tipo, "Musculacao", StringComparison.OrdinalIgnoreCase))
                    continue;

                var seriesAtuais = grupoAtual.SelectMany(x => x.Series).ToList();
                var validasAtuais = seriesAtuais
                    .Where(s => !string.Equals(s.TipoSerie, "Aquecimento", StringComparison.OrdinalIgnoreCase))
                    .ToList();
                if (validasAtuais.Count == 0)
                    validasAtuais = seriesAtuais;

                if (validasAtuais.Count == 0)
                    continue;

                var melhorAtual = meta.ProgressaoInversa
                    ? validasAtuais.Min(s => s.Peso)
                    : validasAtuais.Max(s => s.Peso);

                if (!meta.ProgressaoInversa && melhorAtual <= 0)
                    continue;

                double? prAnterior = null;
                if (historicoPorExercicio.TryGetValue(grupoAtual.Key, out var gruposHist) && gruposHist.Count > 0)
                {
                    var grupoRef = gruposHist.FirstOrDefault(g => !g.IsAquecimento)
                        ?? gruposHist.First();

                    prAnterior = meta.ProgressaoInversa
                        ? grupoRef.MinPeso
                        : grupoRef.MaxPeso;
                }

                // Apenas celebra quando supera um recorde anterior existente (evita poluir o primeiro treino)
                if (prAnterior.HasValue)
                {
                    var bateuPr = meta.ProgressaoInversa
                        ? melhorAtual < prAnterior.Value
                        : melhorAtual > prAnterior.Value;

                    if (bateuPr)
                    {
                        novosPrs.Add(new NovoPrDetectadoDto
                        {
                            ExercicioId = meta.Id,
                            NomeExercicio = meta.Nome,
                            CargaAnteriorKg = Math.Round(prAnterior.Value, 2),
                            NovaCargaKg = Math.Round(melhorAtual, 2),
                            DiferencaKg = Math.Round(melhorAtual - prAnterior.Value, 2),
                            ProgressaoInversa = meta.ProgressaoInversa
                        });
                    }
                }
            }

            return novosPrs;
        }

        private async Task<(Dictionary<int, ExercicioMeta> Metadados, List<int> IdsInexistentes)> ObterMetadadosExerciciosAsync(
            int usuarioId,
            IEnumerable<int> exercicioIds,
            CancellationToken ct = default)
        {
            var idsDistintos = exercicioIds.Distinct().ToList();
            if (idsDistintos.Count == 0)
                return (new Dictionary<int, ExercicioMeta>(), new List<int>());

            var existentes = await _context.Exercicios
                .AsNoTracking()
                .Where(e => idsDistintos.Contains(e.Id) && (e.UsuarioId == null || e.UsuarioId == usuarioId))
                .Select(e => new ExercicioMeta(
                    e.Id,
                    e.Nome,
                    string.IsNullOrWhiteSpace(e.Tipo) ? "Musculacao" : e.Tipo.Trim(),
                    e.ProgressaoInversa))
                .ToListAsync(ct);

            var metadados = existentes.ToDictionary(e => e.Id);
            var idsInexistentes = idsDistintos.Where(id => !metadados.ContainsKey(id)).ToList();

            return (metadados, idsInexistentes);
        }

        private static (int? DuracaoTotal, int? TempoDescanso) NormalizarTemposSessao(int? duracaoSeg, int? descansoSeg)
        {
            int? duracao = duracaoSeg.HasValue ? Math.Clamp(duracaoSeg.Value, 0, 18000) : null;
            int? descanso = descansoSeg.HasValue ? Math.Clamp(descansoSeg.Value, 0, 10800) : null;

            if (duracao.HasValue && descanso.HasValue && descanso.Value > duracao.Value)
            {
                descanso = duracao.Value;
            }

            return (duracao, descanso);
        }

        private static string NormalizarTipoSerie(string? tipo)
        {
            return tipo?.Trim().ToLowerInvariant() switch
            {
                "aquecimento" => "Aquecimento",
                "dropset" or "drop-set" => "DropSet",
                "falha" => "Falha",
                _ => "Trabalho"
            };
        }

        private static DateTime NormalizarDataUtc(DateTime data)
        {
            return data.Kind switch
            {
                DateTimeKind.Utc => data,
                DateTimeKind.Local => data.ToUniversalTime(),
                _ => DateTime.SpecifyKind(data, DateTimeKind.Utc)
            };
        }
    }
}
