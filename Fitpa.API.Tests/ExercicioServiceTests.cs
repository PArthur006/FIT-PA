using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Fitpa.API.Tests;

public class ExercicioServiceTests
{
    [Fact]
    public async Task BuscarSimilares_DeveExigirMesmoTipoEPeloMenos3TagsEmComum()
    {
        await using var db = TestDbFactory.CriarContexto();

        db.Exercicios.AddRange(
            new Exercicio { Id = 1, Nome = "Supino Reto Barra", GrupoMuscular = "Peito", Tipo = "Musculacao", Tags = new() { "Peito", "Empurrar", "Horizontal", "Tríceps" } },
            new Exercicio { Id = 2, Nome = "Supino Reto Halteres", GrupoMuscular = "Peito", Tipo = "Musculacao", Tags = new() { "Peito", "Empurrar", "Horizontal", "Estabilização" } },
            new Exercicio { Id = 3, Nome = "Crucifixo Máquina", GrupoMuscular = "Peito", Tipo = "Musculacao", Tags = new() { "Peito", "Horizontal" } }, // só 2 tags em comum
            new Exercicio { Id = 4, Nome = "Cardio Teste", GrupoMuscular = "Cardio", Tipo = "Cardio", Tags = new() { "Peito", "Empurrar", "Horizontal" } } // tipo diferente
        );
        await db.SaveChangesAsync();

        var service = new ExercicioService(db);
        var similares = await service.BuscarSimilaresAsync(1, 1);

        Assert.NotNull(similares);
        var unico = Assert.Single(similares!);
        Assert.Equal(2, unico.Id);
        Assert.Equal(3, unico.TagsEmComum.Count);
    }

    [Fact]
    public async Task ExerciciosCustomizados_DevemRespeitarIsolamentoMultiUsuario()
    {
        await using var db = TestDbFactory.CriarContexto();
        var service = new ExercicioService(db);

        var criado = await service.CriarCustomizadoAsync(10, new ExercicioCreateUpdateDto
        {
            Nome = "Supino Articulado Academia X",
            GrupoMuscular = "Peito",
            Tipo = "Musculacao",
            Tags = new() { "Peito", "Empurrar", "Máquina" }
        });

        Assert.Equal(StatusCodes.Status201Created, criado.StatusCode);
        var dto = Assert.IsType<ExercicioResponseDto>(criado.Body);
        Assert.True(dto.Customizado);

        // Usuário 10 vê o exercício; Usuário 20 NÃO vê e NÃO consegue excluir
        var listaUser10 = await service.ListarTodosAsync(10);
        var listaUser20 = await service.ListarTodosAsync(20);
        Assert.Single(listaUser10);
        Assert.Empty(listaUser20);

        var tentativaExclusao = await service.DeletarCustomizadoAsync(20, dto.Id);
        Assert.Equal(StatusCodes.Status404NotFound, tentativaExclusao.StatusCode);
    }
}
