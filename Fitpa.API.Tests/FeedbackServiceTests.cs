using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Fitpa.API.Tests;

public class FeedbackServiceTests
{
    [Fact]
    public async Task FeedbackService_DevePermitirEnvioPorQualquerUsuarioERestringirGestaoAoAdmin()
    {
        await using var db = TestDbFactory.CriarContexto();

        db.Usuarios.AddRange(
            new Usuario
            {
                Id = 1,
                Username = "arthur",
                Nome = "Arthur",
                Email = "inuteis06@gmail.com",
                PasswordHash = "hash"
            },
            new Usuario
            {
                Id = 2,
                Username = "visitante",
                Nome = "Visitante",
                Email = "outro@gmail.com",
                PasswordHash = "hash"
            });
        await db.SaveChangesAsync();

        var service = new FeedbackService(db);

        // Usuário comum (Id = 2) envia feedback durante o treino
        var criadoRes = await service.CriarAsync(2, new FeedbackCreateDto
        {
            Tipo = "erro",
            Mensagem = "Botão de descanso desalinhou no celular.",
            RotaOrigem = "/novo-treino"
        });
        Assert.Equal(StatusCodes.Status201Created, criadoRes.StatusCode);
        var criado = Assert.IsType<FeedbackResponseDto>(criadoRes.Body);
        Assert.Equal("Erro", criado.Tipo);
        Assert.Equal("Visitante", criado.AutorNome);

        // Usuário comum (Id = 2) NÃO pode listar nem deletar feedbacks (403 Forbidden)
        var listNegada = await service.ListarTodosAdminAsync(2);
        Assert.Equal(StatusCodes.Status403Forbidden, listNegada.StatusCode);

        var delNegada = await service.DeletarAdminAsync(2, criado.Id);
        Assert.NotNull(delNegada);
        Assert.Equal(StatusCodes.Status403Forbidden, delNegada!.StatusCode);

        // Administrador (inuteis06@gmail.com, Id = 1) pode listar todos e deletar
        var listAdmin = await service.ListarTodosAdminAsync(1);
        Assert.Equal(StatusCodes.Status200OK, listAdmin.StatusCode);
        var itens = Assert.IsType<List<FeedbackResponseDto>>(listAdmin.Body);
        Assert.Single(itens);

        var delAdmin = await service.DeletarAdminAsync(1, criado.Id);
        Assert.Null(delAdmin);

        var listAposExclusao = await service.ListarTodosAdminAsync(1);
        var itensApos = Assert.IsType<List<FeedbackResponseDto>>(listAposExclusao.Body);
        Assert.Empty(itensApos);
    }
}
