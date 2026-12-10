using Fitpa.API.Data;
using Fitpa.API.Models;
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
    public class TreinosController : ControllerBase
    {
        private readonly AppDbContext _context;

        public TreinosController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet("data/{data}")]
        public async Task<IActionResult> ObterTreinoPorData(string data)
        {
            var usuarioIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(usuarioIdClaim)) return Unauthorized();

            if (!DateOnly.TryParse(data, out var dataAlvo))
                return BadRequest(new { mensagem = "Data inválida. Use o formato YYYY-MM-DD." });

            int usuarioId = int.Parse(usuarioIdClaim);

            var inicioDia = DateTime.SpecifyKind(dataAlvo.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var fimDia = inicioDia.AddDays(1);

            var treino = await _context.Treinos
                .Where(t => t.UsuarioId == usuarioId && t.Data >= inicioDia && t.Data < fimDia)
                .OrderByDescending(t => t.Id)
                .Select(t => new
                {
                    id = t.Id,
                    data = t.Data,
                    exerciciosExecutados = t.ExerciciosPraticados
                        .OrderBy(te => te.Ordem)
                        .Select(te => new
                        {
                            exercicioId = te.ExercicioId,
                            nomeExercicio = te.Exercicio.Nome,
                            grupoMuscular = te.Exercicio.GrupoMuscular,
                            tipo = string.IsNullOrWhiteSpace(te.Exercicio.Tipo) ? "Musculacao" : te.Exercicio.Tipo.Trim(),
                            ordem = te.Ordem,
                            duracaoMinutos = te.DuracaoMinutos,
                            distanciaKm = te.DistanciaKm,
                            nivel = te.Nivel,
                            series = te.Series.Select(s => new
                            {
                                repeticoes = s.Repeticoes,
                                peso = s.Peso
                            }).ToList()
                        }).ToList()
                })
                .FirstOrDefaultAsync();

            return Ok(treino);
        }

        /*
         * Histórico de Pesos (Última Execução por Exercício)
         * Retorna a execução mais recente de cada exercício para o usuário autenticado.
         * Opcionalmente exclui um treino específico (ex: o treino atualmente em edição).
         */
        [HttpGet("ultimas-execucoes")]
        public async Task<IActionResult> ObterUltimasExecucoes([FromQuery] int? excluirTreinoId = null)
        {
            var usuarioIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(usuarioIdClaim)) return Unauthorized();

            int usuarioId = int.Parse(usuarioIdClaim);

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
                .Select(te => new
                {
                    te.ExercicioId,
                    Data = te.Treino.Data,
                    te.DuracaoMinutos,
                    te.DistanciaKm,
                    te.Nivel,
                    Series = te.Series
                        .Select(s => new
                        {
                            s.Id,
                            repeticoes = s.Repeticoes,
                            peso = s.Peso
                        })
                        .ToList()
                })
                .ToListAsync();

            var resultado = registros
                .GroupBy(r => r.ExercicioId)
                .Select(g =>
                {
                    var ultimo = g.First();
                    var seriesOrdenadas = ultimo.Series
                        .OrderBy(s => s.Id)
                        .Select(s => new
                        {
                            s.repeticoes,
                            s.peso
                        })
                        .ToList();

                    var serieDestaque = seriesOrdenadas
                        .OrderByDescending(s => s.peso)
                        .ThenByDescending(s => s.repeticoes)
                        .FirstOrDefault();

                    return new
                    {
                        exercicioId = ultimo.ExercicioId,
                        data = ultimo.Data.Date.ToString("yyyy-MM-dd"),
                        pesoDestaque = serieDestaque?.peso ?? 0.0,
                        repeticoesDestaque = serieDestaque?.repeticoes ?? 0,
                        series = seriesOrdenadas,
                        duracaoMinutos = ultimo.DuracaoMinutos,
                        distanciaKm = ultimo.DistanciaKm,
                        nivel = ultimo.Nivel
                    };
                })
                .ToList();

            return Ok(resultado);
        }

        [HttpPost]
        public async Task<IActionResult> RegistrarTreino([FromBody] TreinoCreateDto dto)
        {
            var usuarioIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(usuarioIdClaim)) return Unauthorized();

            int usuarioId = int.Parse(usuarioIdClaim);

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
                        Peso = s.Peso
                    }).ToList()
                };

                novoTreino.ExerciciosPraticados.Add(treinoExercicio);
            }

            _context.Treinos.Add(novoTreino);
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Treino registrado com sucesso!", treinoId = novoTreino.Id });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarTreino(int id, [FromBody] TreinoCreateDto dto)
        {
            var usuarioIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(usuarioIdClaim)) return Unauthorized();

            int usuarioId = int.Parse(usuarioIdClaim);

            var treino = await _context.Treinos
                .Include(t => t.ExerciciosPraticados)
                    .ThenInclude(te => te.Series)
                .FirstOrDefaultAsync(t => t.Id == id && t.UsuarioId == usuarioId);

            if (treino == null)
                return NotFound(new { mensagem = "Treino não encontrado." });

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
                        Peso = s.Peso
                    }).ToList()
                };

                treino.ExerciciosPraticados.Add(treinoExercicio);
            }

            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Treino atualizado com sucesso!", treinoId = treino.Id });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarTreino(int id)
        {
            var usuarioIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(usuarioIdClaim)) return Unauthorized();

            int usuarioId = int.Parse(usuarioIdClaim);

            var treino = await _context.Treinos
                .FirstOrDefaultAsync(t => t.Id == id && t.UsuarioId == usuarioId);

            if (treino == null)
                return NotFound(new { mensagem = "Treino não encontrado." });

            _context.Treinos.Remove(treino);
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Treino excluído com sucesso!" });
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