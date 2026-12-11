using Fitpa.API.Data;
using Fitpa.API.Extensions;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class PesagemController : ControllerBase
    {
        private readonly AppDbContext _context;

        public PesagemController(AppDbContext context)
        {
            _context = context;
        }

        /*
         * Consulta
         * Retorna todas as pesagens do usuário em ordem decrescente de data (AsNoTracking + DTO).
         */
        [HttpGet]
        public async Task<ActionResult<List<PesagemResponseDto>>> GetPesagens()
        {
            var usuarioId = User.ObterUsuarioId();
            var pesagens = await _context.Pesagens
                .AsNoTracking()
                .Where(p => p.UsuarioId == usuarioId)
                .OrderByDescending(p => p.Data)
                .Select(p => new PesagemResponseDto
                {
                    Id = p.Id,
                    Data = p.Data,
                    Peso = p.Peso
                })
                .ToListAsync();

            return Ok(pesagens);
        }

        /*
         * Criação
         * Usa DTO dedicado (protege contra overposting), valida data futura com tolerância de fuso UTC
         * e impede duplicidade assincronamente.
         */
        [HttpPost]
        public async Task<IActionResult> RegistrarPesagem([FromBody] PesagemCreateDto dto)
        {
            var usuarioId = User.ObterUsuarioId();
            var limiteHoje = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));

            if (dto.Data > limiteHoje)
            {
                return BadRequest(new { mensagem = "Não é possível registrar uma pesagem para uma data futura." });
            }

            var jaExiste = await _context.Pesagens
                .AnyAsync(p => p.Data == dto.Data && p.UsuarioId == usuarioId);

            if (jaExiste)
            {
                return BadRequest(new { mensagem = "Já existe uma pesagem registrada para esta data." });
            }

            var pesagem = new Pesagem
            {
                Data = dto.Data,
                Peso = dto.Peso,
                UsuarioId = usuarioId
            };

            _context.Pesagens.Add(pesagem);
            await _context.SaveChangesAsync();

            var response = new PesagemResponseDto
            {
                Id = pesagem.Id,
                Data = pesagem.Data,
                Peso = pesagem.Peso
            };

            return CreatedAtAction(nameof(GetPesagens), new { id = pesagem.Id }, response);
        }

        /*
         * Atualização
         * Usa DTO dedicado, verifica propriedade do registro e valida duplicidade assincronamente.
         */
        [HttpPut("{id}")]
        public async Task<IActionResult> AtualizarPesagem(int id, [FromBody] PesagemUpdateDto dto)
        {
            var limiteHoje = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
            if (dto.Data > limiteHoje)
            {
                return BadRequest(new { mensagem = "Não é possível atualizar uma pesagem para uma data futura." });
            }

            if (dto.Id != 0 && id != dto.Id)
            {
                return BadRequest(new { mensagem = "O ID da URL não corresponde ao ID do objeto." });
            }

            var usuarioId = User.ObterUsuarioId();
            var pesagem = await _context.Pesagens
                .FirstOrDefaultAsync(p => p.Id == id && p.UsuarioId == usuarioId);

            if (pesagem == null)
            {
                return NotFound(new { mensagem = "Pesagem não encontrada." });
            }

            var conflitoData = await _context.Pesagens
                .AnyAsync(p => p.Data == dto.Data && p.Id != id && p.UsuarioId == usuarioId);

            if (conflitoData)
            {
                return BadRequest(new { mensagem = "Já existe uma pesagem registrada para esta data." });
            }

            pesagem.Data = dto.Data;
            pesagem.Peso = dto.Peso;

            await _context.SaveChangesAsync();

            return NoContent();
        }

        /*
         * Exclusão
         * Remove o registro garantindo isolamento multi-usuário.
         */
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletarPesagem(int id)
        {
            var usuarioId = User.ObterUsuarioId();
            var pesagem = await _context.Pesagens
                .FirstOrDefaultAsync(p => p.Id == id && p.UsuarioId == usuarioId);

            if (pesagem == null)
            {
                return NotFound(new { mensagem = "Pesagem não encontrada." });
            }

            _context.Pesagens.Remove(pesagem);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }
}
