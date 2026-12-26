using Fitpa.API.Data;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public interface IRotinaService
    {
        Task<List<RotinaResponseDto>> ListarRotinasAsync(int usuarioId, CancellationToken ct = default);
        Task<RotinaResponseDto?> ObterRotinaPorIdAsync(int usuarioId, int rotinaId, CancellationToken ct = default);
        Task<ServiceResult> CriarRotinaAsync(int usuarioId, RotinaCreateDto request, CancellationToken ct = default);
        Task<ServiceResult> AtualizarRotinaAsync(int usuarioId, int rotinaId, RotinaCreateDto request, CancellationToken ct = default);
        Task<ServiceResult> DeletarRotinaAsync(int usuarioId, int rotinaId, CancellationToken ct = default);
        Task<ServiceResult> AdicionarExercicioARotinaAsync(int usuarioId, int rotinaId, RotinaAdicionarExercicioDto request, CancellationToken ct = default);
    }

    /*
     * Serviço de Domínio de Rotinas (Fichas de Treino)
     * Centraliza regras de criação, edição e vínculo de exercícios para Controllers e futuros agentes de IA.
     */
    public class RotinaService : IRotinaService
    {
        private readonly AppDbContext _context;

        public RotinaService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<RotinaResponseDto>> ListarRotinasAsync(int usuarioId, CancellationToken ct = default)
        {
            return await _context.Rotinas
                .AsNoTracking()
                .AsSingleQuery()
                .Where(r => r.UsuarioId == usuarioId)
                .Select(r => new RotinaResponseDto
                {
                    Id = r.Id,
                    Nome = r.Nome,
                    DiaDaSemana = r.DiaDaSemana,
                    Exercicios = _context.RotinasExercicios
                        .Where(re => re.RotinaId == r.Id)
                        .OrderBy(re => re.Ordem)
                        .Select(re => new RotinaExercicioResponseDto
                        {
                            ExercicioId = re.ExercicioId,
                            NomeExercicio = re.Exercicio.Nome,
                            GrupoMuscular = re.Exercicio.GrupoMuscular,
                            Tipo = string.IsNullOrWhiteSpace(re.Exercicio.Tipo) ? "Musculacao" : re.Exercicio.Tipo.Trim(),
                            Series = re.Series,
                            Ordem = re.Ordem,
                            DuracaoMinutos = re.DuracaoMinutos,
                            DistanciaKm = re.DistanciaKm,
                            Nivel = re.Nivel
                        }).ToList()
                })
                .ToListAsync(ct);
        }

        public async Task<RotinaResponseDto?> ObterRotinaPorIdAsync(int usuarioId, int rotinaId, CancellationToken ct = default)
        {
            return await _context.Rotinas
                .AsNoTracking()
                .AsSingleQuery()
                .Where(r => r.Id == rotinaId && r.UsuarioId == usuarioId)
                .Select(r => new RotinaResponseDto
                {
                    Id = r.Id,
                    Nome = r.Nome,
                    DiaDaSemana = r.DiaDaSemana,
                    Exercicios = _context.RotinasExercicios
                        .Where(re => re.RotinaId == r.Id)
                        .OrderBy(re => re.Ordem)
                        .Select(re => new RotinaExercicioResponseDto
                        {
                            ExercicioId = re.ExercicioId,
                            NomeExercicio = re.Exercicio.Nome,
                            GrupoMuscular = re.Exercicio.GrupoMuscular,
                            Tipo = string.IsNullOrWhiteSpace(re.Exercicio.Tipo) ? "Musculacao" : re.Exercicio.Tipo.Trim(),
                            Series = re.Series,
                            Ordem = re.Ordem,
                            DuracaoMinutos = re.DuracaoMinutos,
                            DistanciaKm = re.DistanciaKm,
                            Nivel = re.Nivel
                        }).ToList()
                })
                .FirstOrDefaultAsync(ct);
        }

        public async Task<ServiceResult> CriarRotinaAsync(int usuarioId, RotinaCreateDto request, CancellationToken ct = default)
        {
            var idsInexistentes = await ObterExerciciosInexistentesAsync(usuarioId, request.Exercicios.Select(e => e.ExercicioId), ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            var duplicados = request.Exercicios
                .GroupBy(e => e.ExercicioId)
                .Where(g => g.Count() > 1)
                .Select(g => g.Key)
                .ToList();

            if (duplicados.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = "A rotina contém exercícios duplicados."
                });
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(ct);

            var rotina = new Rotina
            {
                Nome = request.Nome.Trim(),
                DiaDaSemana = string.IsNullOrWhiteSpace(request.DiaDaSemana) ? null : request.DiaDaSemana.Trim(),
                UsuarioId = usuarioId
            };

            _context.Rotinas.Add(rotina);
            await _context.SaveChangesAsync(ct);

            var vinculos = request.Exercicios.Select(dto => new RotinaExercicio
            {
                RotinaId = rotina.Id,
                ExercicioId = dto.ExercicioId,
                Series = dto.Series,
                Ordem = dto.Ordem,
                DuracaoMinutos = dto.DuracaoMinutos,
                DistanciaKm = dto.DistanciaKm,
                Nivel = dto.Nivel
            });

            _context.RotinasExercicios.AddRange(vinculos);
            await _context.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new
            {
                id = rotina.Id,
                mensagem = "Rotina criada com sucesso"
            });
        }

        public async Task<ServiceResult> AtualizarRotinaAsync(int usuarioId, int rotinaId, RotinaCreateDto request, CancellationToken ct = default)
        {
            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == rotinaId && r.UsuarioId == usuarioId, ct);

            if (rotina == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Rotina não encontrada." });

            var idsInexistentes = await ObterExerciciosInexistentesAsync(usuarioId, request.Exercicios.Select(e => e.ExercicioId), ct);
            if (idsInexistentes.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = $"Um ou mais exercícios informados não existem no catálogo (IDs: {string.Join(", ", idsInexistentes)})."
                });
            }

            var duplicados = request.Exercicios
                .GroupBy(e => e.ExercicioId)
                .Where(g => g.Count() > 1)
                .Select(g => g.Key)
                .ToList();

            if (duplicados.Count > 0)
            {
                return new ServiceResult(StatusCodes.Status400BadRequest, new
                {
                    mensagem = "A rotina contém exercícios duplicados."
                });
            }

            rotina.Nome = request.Nome.Trim();
            rotina.DiaDaSemana = string.IsNullOrWhiteSpace(request.DiaDaSemana) ? null : request.DiaDaSemana.Trim();

            var vinculosAntigos = await _context.RotinasExercicios
                .Where(re => re.RotinaId == rotinaId)
                .ToListAsync(ct);

            _context.RotinasExercicios.RemoveRange(vinculosAntigos);

            var novosVinculos = request.Exercicios.Select(dto => new RotinaExercicio
            {
                RotinaId = rotina.Id,
                ExercicioId = dto.ExercicioId,
                Series = dto.Series,
                Ordem = dto.Ordem,
                DuracaoMinutos = dto.DuracaoMinutos,
                DistanciaKm = dto.DistanciaKm,
                Nivel = dto.Nivel
            });

            _context.RotinasExercicios.AddRange(novosVinculos);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Rotina atualizada com sucesso" });
        }

        public async Task<ServiceResult> DeletarRotinaAsync(int usuarioId, int rotinaId, CancellationToken ct = default)
        {
            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == rotinaId && r.UsuarioId == usuarioId, ct);

            if (rotina == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Rotina não encontrada." });

            _context.Rotinas.Remove(rotina);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Rotina deletada com sucesso" });
        }

        public async Task<ServiceResult> AdicionarExercicioARotinaAsync(int usuarioId, int rotinaId, RotinaAdicionarExercicioDto request, CancellationToken ct = default)
        {
            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == rotinaId && r.UsuarioId == usuarioId, ct);

            if (rotina == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Rotina não encontrada." });

            var exercicio = await _context.Exercicios
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == request.ExercicioId && (e.UsuarioId == null || e.UsuarioId == usuarioId), ct);

            if (exercicio == null)
                return new ServiceResult(StatusCodes.Status404NotFound, new { mensagem = "Exercício não encontrado." });

            var jaVinculado = await _context.RotinasExercicios
                .AnyAsync(re => re.RotinaId == rotinaId && re.ExercicioId == request.ExercicioId, ct);

            if (jaVinculado)
                return new ServiceResult(StatusCodes.Status400BadRequest, new { mensagem = "Este exercício já está presente nesta rotina." });

            var maiorOrdem = await _context.RotinasExercicios
                .Where(re => re.RotinaId == rotinaId)
                .Select(re => (int?)re.Ordem)
                .MaxAsync(ct) ?? 0;

            var isCardio = string.Equals(exercicio.Tipo?.Trim(), "Cardio", StringComparison.OrdinalIgnoreCase);

            var vinculo = new RotinaExercicio
            {
                RotinaId = rotinaId,
                ExercicioId = request.ExercicioId,
                Series = isCardio ? null : (request.Series.HasValue && request.Series.Value > 0 ? request.Series.Value : 3),
                DuracaoMinutos = isCardio ? (request.DuracaoMinutos ?? 20) : null,
                DistanciaKm = isCardio ? request.DistanciaKm : null,
                Nivel = isCardio ? request.Nivel : null,
                Ordem = maiorOrdem + 1
            };

            _context.RotinasExercicios.Add(vinculo);
            await _context.SaveChangesAsync(ct);

            return new ServiceResult(StatusCodes.Status200OK, new { mensagem = "Exercício adicionado à rotina com sucesso!" });
        }

        private async Task<List<int>> ObterExerciciosInexistentesAsync(int usuarioId, IEnumerable<int> exercicioIds, CancellationToken ct = default)
        {
            var idsDistintos = exercicioIds.Distinct().ToList();
            if (idsDistintos.Count == 0)
                return new List<int>();

            var idsExistentes = await _context.Exercicios
                .AsNoTracking()
                .Where(e => idsDistintos.Contains(e.Id) && (e.UsuarioId == null || e.UsuarioId == usuarioId))
                .Select(e => e.Id)
                .ToListAsync(ct);

            return idsDistintos.Except(idsExistentes).ToList();
        }
    }
}
