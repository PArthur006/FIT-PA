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
    public class RotinasController : ControllerBase
    {
        private readonly AppDbContext _context;

        public RotinasController(AppDbContext context)
        {
            _context = context;
        }

        private int ObterUsuarioIdLogado()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier) 
                        ?? User.FindFirst("id") 
                        ?? User.FindFirst(ClaimTypes.Name); 
            return int.Parse(claim!.Value);
        }

        [HttpGet]
        public async Task<IActionResult> ListarRotinas()
        {
            var usuarioId = ObterUsuarioIdLogado();

            // Lemos a tabela rotina, mas puxamos os vínculos manualmente
            var rotinas = await _context.Rotinas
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
                .ToListAsync();

            return Ok(rotinas);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> ObterRotinaPorId(int id)
        {
            var usuarioId = ObterUsuarioIdLogado();

            var rotina = await _context.Rotinas
                .Where(r => r.Id == id && r.UsuarioId == usuarioId)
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
                .FirstOrDefaultAsync();

            if (rotina == null) return NotFound("Rotina não encontrada.");

            return Ok(rotina);
        }

        [HttpPost]
        public async Task<IActionResult> CriarRotina(RotinaCreateDto request)
        {
            var rotina = new Rotina
            {
                Nome = request.Nome,
                DiaDaSemana = request.DiaDaSemana,
                UsuarioId = ObterUsuarioIdLogado()
            };
            
            _context.Rotinas.Add(rotina);
            await _context.SaveChangesAsync(); // Precisa salvar a rotina primeiro para ter um Id gerado

            // Agora inserimos as informações na tabela intermediária manualmente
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
            await _context.SaveChangesAsync();

            return Ok(new { id = rotina.Id, mensagem = "Rotina criada com sucesso" });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarRotina(int id, RotinaCreateDto request)
        {
            var usuarioId = ObterUsuarioIdLogado();

            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == id && r.UsuarioId == usuarioId);

            if (rotina == null) return NotFound("Rotina não encontrada.");

            rotina.Nome = request.Nome;
            rotina.DiaDaSemana = request.DiaDaSemana;

            var vinculosAntigos = await _context.RotinasExercicios
                .Where(re => re.RotinaId == id)
                .ToListAsync();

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
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Rotina atualizada com sucesso" });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarRotina(int id)
        {
            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == id && r.UsuarioId == ObterUsuarioIdLogado());
            
            if (rotina == null) return NotFound("Rotina não encontrada.");

            _context.Rotinas.Remove(rotina);
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Rotina deletada com sucesso" });
        }

        [HttpPost("{rotinaId}/exercicios")]
        public async Task<IActionResult> AdicionarExercicioARotina(int rotinaId, [FromBody] RotinaAdicionarExercicioDto request)
        {
            var usuarioId = ObterUsuarioIdLogado();

            var rotina = await _context.Rotinas
                .FirstOrDefaultAsync(r => r.Id == rotinaId && r.UsuarioId == usuarioId);

            if (rotina == null) return NotFound(new { mensagem = "Rotina não encontrada." });

            var exercicio = await _context.Exercicios.FirstOrDefaultAsync(e => e.Id == request.ExercicioId);
            if (exercicio == null) return NotFound(new { mensagem = "Exercício não encontrado." });

            var jaVinculado = await _context.RotinasExercicios
                .AnyAsync(re => re.RotinaId == rotinaId && re.ExercicioId == request.ExercicioId);

            if (jaVinculado)
                return BadRequest(new { mensagem = "Este exercício já está presente nesta rotina." });

            var maiorOrdem = await _context.RotinasExercicios
                .Where(re => re.RotinaId == rotinaId)
                .Select(re => (int?)re.Ordem)
                .MaxAsync() ?? 0;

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
            await _context.SaveChangesAsync();

            return Ok(new { mensagem = "Exercício adicionado à rotina com sucesso!" });
        }
    }
}