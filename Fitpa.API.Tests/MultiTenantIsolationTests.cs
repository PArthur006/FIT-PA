using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Fitpa.API.Tests;

public class MultiTenantIsolationTests
{
    [Fact]
    public async Task TreinoService_DeveIsolarUsuariosEDetectarNovoPrAutomaticamente()
    {
        await using var db = TestDbFactory.CriarContexto();
        db.Exercicios.Add(new Exercicio { Id = 1, Nome = "Agachamento Livre", GrupoMuscular = "Pernas", Tipo = "Musculacao" });
        await db.SaveChangesAsync();

        var service = new TreinoService(db);

        // Primeiro treino do Usuário 1 (100 kg)
        var primeiro = await service.RegistrarTreinoAsync(1, new TreinoCreateDto
        {
            Data = DateTime.UtcNow.AddDays(-3),
            ExerciciosExecutados = new()
            {
                new() { ExercicioId = 1, Series = new() { new() { Repeticoes = 8, Peso = 100, TipoSerie = "Trabalho" } } }
            }
        });
        var body1 = Assert.IsType<TreinoSalvoResponseDto>(primeiro.Body);
        Assert.Empty(body1.NovosPrs); // Primeiro registro não gera falso PR

        // Segundo treino do Usuário 1 (110 kg -> Novo PR!)
        var segundo = await service.RegistrarTreinoAsync(1, new TreinoCreateDto
        {
            Data = DateTime.UtcNow,
            ExerciciosExecutados = new()
            {
                new() { ExercicioId = 1, Series = new() { new() { Repeticoes = 6, Peso = 110, TipoSerie = "Trabalho" } } }
            }
        });
        var body2 = Assert.IsType<TreinoSalvoResponseDto>(segundo.Body);
        var pr = Assert.Single(body2.NovosPrs);
        Assert.Equal(100, pr.CargaAnteriorKg);
        Assert.Equal(110, pr.NovaCargaKg);
        Assert.Equal(10, pr.DiferencaKg);

        // Usuário 2 NÃO pode deletar treino do Usuário 1
        var delInvasor = await service.DeletarTreinoAsync(2, body2.TreinoId);
        Assert.Equal(StatusCodes.Status404NotFound, delInvasor.StatusCode);
    }

    [Fact]
    public async Task PesagemEMedida_DevemIsolarUsuariosECalcularRelacaoCinturaAltura()
    {
        await using var db = TestDbFactory.CriarContexto();
        var pesagemService = new PesagemService(db);
        var medidaService = new MedidaService(db);

        var (status, criada, _) = await pesagemService.RegistrarPesagemAsync(1, new PesagemCreateDto
        {
            Data = DateOnly.FromDateTime(DateTime.UtcNow),
            Peso = 82.5m
        });
        Assert.Equal(StatusCodes.Status201Created, status);
        Assert.NotNull(criada);

        // Usuário 2 não consegue apagar pesagem do Usuário 1
        var erroInvasor = await pesagemService.DeletarPesagemAsync(2, criada!.Id);
        Assert.NotNull(erroInvasor);
        Assert.Equal(StatusCodes.Status404NotFound, erroInvasor!.StatusCode);

        // Medida Corporal calcula RCA (80 / 180 = 0.44)
        var medRes = await medidaService.RegistrarAsync(1, new MedidaCreateDto
        {
            Data = DateOnly.FromDateTime(DateTime.UtcNow),
            AlturaCm = 180,
            CinturaCm = 80
        });
        Assert.Equal(StatusCodes.Status201Created, medRes.StatusCode);
        var medDto = Assert.IsType<MedidaResponseDto>(medRes.Body);
        Assert.Equal(0.44m, medDto.RelacaoCinturaAltura);

        // Usuário 2 não vê medidas do Usuário 1
        var medidasUser2 = await medidaService.ListarAsync(2);
        Assert.Empty(medidasUser2);
    }

    [Fact]
    public async Task OperacoesOffline_ReenviadasDevemSerIdempotentes()
    {
        await using var db = TestDbFactory.CriarContexto();
        db.Exercicios.Add(new Exercicio
        {
            Id = 10,
            Nome = "Supino",
            GrupoMuscular = "Peito",
            Tipo = "Musculacao"
        });
        await db.SaveChangesAsync();

        var treinoService = new TreinoService(db);
        var treinoDto = new TreinoCreateDto
        {
            OperationId = "offline-treino-123",
            Data = DateTime.UtcNow,
            ExerciciosExecutados = new()
            {
                new()
                {
                    ExercicioId = 10,
                    Series = new() { new() { Repeticoes = 10, Peso = 80, TipoSerie = "Trabalho" } }
                }
            }
        };

        var primeiro = await treinoService.RegistrarTreinoAsync(1, treinoDto);
        var segundo = await treinoService.RegistrarTreinoAsync(1, treinoDto);
        var primeiroBody = Assert.IsType<TreinoSalvoResponseDto>(primeiro.Body);
        var segundoBody = Assert.IsType<TreinoSalvoResponseDto>(segundo.Body);

        Assert.Equal(primeiroBody.TreinoId, segundoBody.TreinoId);
        Assert.Single(db.Treinos.Where(t => t.UsuarioId == 1 && t.OperationId == "offline-treino-123"));

        var pesagemService = new PesagemService(db);
        var pesagemDto = new PesagemCreateDto
        {
            OperationId = "offline-peso-123",
            Data = DateOnly.FromDateTime(DateTime.UtcNow),
            Peso = 75.5m
        };

        var (_, primeiraPesagem, _) = await pesagemService.RegistrarPesagemAsync(1, pesagemDto);
        var (_, segundaPesagem, _) = await pesagemService.RegistrarPesagemAsync(1, pesagemDto);

        Assert.NotNull(primeiraPesagem);
        Assert.NotNull(segundaPesagem);
        Assert.Equal(primeiraPesagem!.Id, segundaPesagem!.Id);
        Assert.Single(db.Pesagens.Where(p => p.UsuarioId == 1 && p.OperationId == "offline-peso-123"));
    }
}
