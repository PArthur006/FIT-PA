using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface ITreinoService
    {
        Task<TreinoResponseDto?> ObterTreinoPorDataAsync(int usuarioId, DateOnly dataAlvo, CancellationToken ct = default);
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

        public TreinoService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<TreinoResponseDto?> ObterTreinoPorDataAsync(int usuarioId, DateOnly dataAlvo, CancellationToken ct = default)
        {
            var inicioDia = DateTime.SpecifyKind(dataAlvo.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var fimDia = inicioDia.AddDays(1);

            return await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId && t.Data >= inicioDia && t.Data < fimDia)
                .OrderByDescending(t => t.Id)
                .Select(t => new TreinoResponseDto
                {
                    Id = t.Id,
                    Data = t.Data,
                    ExerciciosExecutados = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new TreinoExercicioResponseDto
                        {
                            ExercicioId = te.ExercicioId,
                            NomeExercicio = te.Exercicio.Nome,
                            GrupoMuscular = te.Exercicio.GrupoMuscular,
                            Tipo = string.IsNullOrWhiteSpace(te.Exercicio.Tipo) ? "Musculacao" : te.Exercicio.Tipo.Trim(),
                            ProgressaoInversa = te.Exercicio.ProgressaoInversa,
                            Ordem = te.Ordem,
                            DuracaoMinutos = te.DuracaoMinutos,
                            DistanciaKm = te.DistanciaKm,
                            Nivel = te.Nivel,
                            Series = te.Series
                                .Select(s => new TreinoSerieResponseDto
                                {
                                    Repeticoes = s.Repeticoes,
                                    Peso = s.Peso,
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
            var query = _context.TreinosExercicios
                .AsNoTracking()
                .Where(te => te.Treino.UsuarioId == usuarioId);

            if (excluirTreinoId.HasValue)
            {
                query = query.Where(te => te.TreinoId != excluirTreinoId.Value);
            }

            var registros = await query
                .OrderByDescending(te => te.Treino.Data)
                .ThenByDescending(te => te.TreinoId)
                .ThenByDescending(te => te.Id)
                .Take(2000)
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
                            s.Nota,
                            s.TipoSerie,
                            s.Rpe,
                            s.Concluida
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            return registros
                .GroupBy(r => r.ExercicioId)
                .Select(g =>
                {
                    var ultimo = g.First();
                    var seriesOrdenadas = ultimo.Series
                        .OrderBy(s => s.Id)
                        .Select(s => new TreinoSerieResponseDto
                        {
                            Repeticoes = s.Repeticoes,
                            Peso = s.Peso,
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

                    return new UltimaExecucaoExercicioDto
                    {
                        ExercicioId = ultimo.ExercicioId,
                        Data = ultimo.Data.Date.ToString("yyyy-MM-dd"),
                        PesoDestaque = serieDestaque?.Peso ?? 0.0,
                        RepeticoesDestaque = serieDestaque?.Repeticoes ?? 0,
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
            var idsInexistentes = await ObterExerciciosInexistentesAsync(dto.ExerciciosExecutados.Select(e => e.ExercicioId), ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            var novoTreino = new Treino
            {
                UsuarioId = usuarioId,
                Data = NormalizarDataUtc(dto.Data),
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

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                mensagem = "Treino registrado com sucesso!",
                treinoId = novoTreino.Id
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

            var idsInexistentes = await ObterExerciciosInexistentesAsync(dto.ExerciciosExecutados.Select(e => e.ExercicioId), ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            treino.Data = NormalizarDataUtc(dto.Data);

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
                        Nota = string.IsNullOrWhiteSpace(s.Nota) ? null : s.Nota.Trim(),
                        TipoSerie = NormalizarTipoSerie(s.TipoSerie),
                        Rpe = s.Rpe,
                        Concluida = s.Concluida
                    }).ToList()
                };

                treino.ExerciciosPraticados.Add(treinoExercicio);
            }

            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                mensagem = "Treino atualizado com sucesso!",
                treinoId = treino.Id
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

        private async Task<List<int>> ObterExerciciosInexistentesAsync(IEnumerable<int> exercicioIds, CancellationToken ct = default)
        {
            var idsDistintos = exercicioIds.Distinct().ToList();
            if (idsDistintos.Count == 0)
                return new List<int>();

            var idsExistentes = await _context.Exercicios
                .AsNoTracking()
                .Where(e => idsDistintos.Contains(e.Id))
                .Select(e => e.Id)
                .ToListAsync(ct);

            return idsDistintos.Except(idsExistentes).ToList();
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
