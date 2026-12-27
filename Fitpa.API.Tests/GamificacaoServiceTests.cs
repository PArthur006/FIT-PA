using Fitpa.API.Helpers;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Fitpa.API.Tests;

public class GamificacaoServiceTests
{
    private static Usuario CriarUsuarioBase(int metaSemanal = 3, int saldo = 0, int protetores = 0) => new()
    {
        Username = $"user_{Guid.NewGuid():N}",
        Nome = "Atleta Teste",
        Email = $"atleta_{Guid.NewGuid():N}@fitpa.dev",
        PasswordHash = "hash",
        MetaSemanalTreinos = metaSemanal,
        SaldoCreditos = saldo,
        ProtetoresSequencia = protetores
    };

    private static Treino CriarTreinoSimples(int usuarioId, DateOnly data) => new()
    {
        UsuarioId = usuarioId,
        Data = DateTime.SpecifyKind(data.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc),
        ExerciciosPraticados = new List<TreinoExercicio>()
    };

    [Fact]
    public async Task SequenciaSemanal_NaoQuebraEmDiasDeDescanso_EMantemSequenciaDuranteSemanaEmAndamento()
    {
        await using var db = TestDbFactory.CriarContexto();
        var usuario = CriarUsuarioBase(metaSemanal: 3);
        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        // Quarta-feira 2026-12-23 (Semana ISO 52: Seg 21/12 a Dom 27/12)
        var hoje = new DateOnly(2026, 12, 23);

        // Semana 50 (Seg 07/12 a Dom 13/12): 3 treinos com dias de descanso entre eles (Seg, Qua, Sex)
        db.Treinos.AddRange(
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 7)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 9)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 11)),
            // Semana 51 (Seg 14/12 a Dom 20/12): 3 treinos (Ter, Qui, Sab)
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 15)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 17)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 19)),
            // Semana 52 (atual, em andamento): 1 treino apenas (Seg 21/12)
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 21))
        );
        await db.SaveChangesAsync();

        var service = new GamificacaoService(db);
        var resumo = await service.ObterResumoAsync(usuario.Id, hoje);

        Assert.NotNull(resumo);
        Assert.Equal(1, resumo!.TreinosSemanaAtual);
        Assert.False(resumo.SemanaAtualConcluida);
        // Semana atual ainda aberta: mantém intacta a sequência de 2 semanas cumpridas
        Assert.Equal(2, resumo.SequenciaSemanasAtual);
        Assert.Equal(2, resumo.RecordeSemanas);

        // Ao completar os 3 treinos da semana atual, já soma +1 (total 3 semanas)
        db.Treinos.AddRange(
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 22)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 23))
        );
        await db.SaveChangesAsync();

        var resumoAposMeta = await service.ObterResumoAsync(usuario.Id, hoje);
        Assert.True(resumoAposMeta!.SemanaAtualConcluida);
        Assert.Equal(3, resumoAposMeta.SequenciaSemanasAtual);
        Assert.Equal(3, resumoAposMeta.RecordeSemanas);
    }

    [Fact]
    public async Task ConsumoAutomaticoDeProtetor_SalvaSemanaFechadaAbaixoDaMeta_EEIdempotente()
    {
        await using var db = TestDbFactory.CriarContexto();
        var usuario = CriarUsuarioBase(metaSemanal: 3, protetores: 1);
        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        var hoje = new DateOnly(2026, 12, 23); // Semana 52

        // Semana 50: cumprida (3 treinos)
        // Semana 51 (fechada): falhou (apenas 1 treino) -> deve consumir 1 protetor automaticamente!
        db.Treinos.AddRange(
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 7)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 9)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 11)),
            CriarTreinoSimples(usuario.Id, new DateOnly(2026, 12, 15))
        );
        await db.SaveChangesAsync();

        var service = new GamificacaoService(db);
        var resumo1 = await service.ObterResumoAsync(usuario.Id, hoje);

        Assert.NotNull(resumo1);
        Assert.Equal(0, resumo1!.ProtetoresSequencia);
        Assert.Equal(2, resumo1.SequenciaSemanasAtual); // Semana 50 + Semana 51 protegida
        Assert.True(resumo1.ProtetorUsadoNaUltimaSemana);
        Assert.Contains(SemanaIsoHelper.FormatarAnoSemanaIso(new DateOnly(2026, 12, 14)), resumo1.SemanasProtegidas);

        // Chamar novamente não pode consumir outro protetor nem duplicar transação
        var resumo2 = await service.ObterResumoAsync(usuario.Id, hoje);
        Assert.Equal(0, resumo2!.ProtetoresSequencia);
        Assert.Equal(2, resumo2.SequenciaSemanasAtual);
        Assert.Single(db.SemanasProtegidas.Where(s => s.UsuarioId == usuario.Id));
        Assert.Single(db.TransacoesCreditos.Where(t => t.UsuarioId == usuario.Id && t.Tipo == TipoTransacaoCredito.UsoProtetor));
    }

    [Fact]
    public async Task TravasAntiFarm_BloqueiaDuplicidadeNoMesmoDia_TreinoInvalido_PrimeiroPr_ETetoDiarioDePr()
    {
        await using var db = TestDbFactory.CriarContexto();
        var usuario = CriarUsuarioBase(metaSemanal: 2);
        db.Usuarios.Add(usuario);

        var ex1 = new Exercicio { Nome = "Supino Reto", GrupoMuscular = "Peito", Tipo = "Musculacao" };
        var ex2 = new Exercicio { Nome = "Agachamento", GrupoMuscular = "Pernas", Tipo = "Musculacao" };
        var ex3 = new Exercicio { Nome = "Remada Curvada", GrupoMuscular = "Costas", Tipo = "Musculacao" };
        db.Exercicios.AddRange(ex1, ex2, ex3);
        await db.SaveChangesAsync();

        var gamificacao = new GamificacaoService(db);
        var treinoService = new TreinoService(db, gamificacao);

        // 1. Treino inválido (1 exercício, 1 série) NÃO gera créditos de treino concluído
        var resInvalido = await treinoService.RegistrarTreinoAsync(usuario.Id, new TreinoCreateDto
        {
            Data = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc),
            ExerciciosExecutados = new List<TreinoExercicioCreateDto>
            {
                new()
                {
                    ExercicioId = ex1.Id,
                    Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 60 } }
                }
            }
        });
        var bodyInvalido = Assert.IsType<TreinoSalvoResponseDto>(resInvalido.Body);
        Assert.Equal(0, bodyInvalido.CreditosGanhos!.Total);
        Assert.Empty(bodyInvalido.NovosPrs); // 1ª execução nunca dá PR

        // 2. Treino válido na mesma data (2026-12-21) gera +20 (treino concluído), mas ainda 0 PR (1ª vez de ex2/ex3, igual de ex1)
        var resValido1 = await treinoService.RegistrarTreinoAsync(usuario.Id, new TreinoCreateDto
        {
            Data = new DateTime(2026, 12, 21, 18, 0, 0, DateTimeKind.Utc),
            ExerciciosExecutados = new List<TreinoExercicioCreateDto>
            {
                new() { ExercicioId = ex1.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 60 } } },
                new() { ExercicioId = ex2.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 80 } } },
                new() { ExercicioId = ex3.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 50 } } }
            }
        });
        var bodyValido1 = Assert.IsType<TreinoSalvoResponseDto>(resValido1.Body);
        Assert.Equal(20, bodyValido1.CreditosGanhos!.Total);

        // 3. Deletar e recriar treino na mesma data NÃO gera +20 novamente!
        await treinoService.DeletarTreinoAsync(usuario.Id, bodyValido1.TreinoId);
        var resRecriado = await treinoService.RegistrarTreinoAsync(usuario.Id, new TreinoCreateDto
        {
            Data = new DateTime(2026, 12, 21, 19, 0, 0, DateTimeKind.Utc),
            ExerciciosExecutados = new List<TreinoExercicioCreateDto>
            {
                new() { ExercicioId = ex1.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 60 } } },
                new() { ExercicioId = ex2.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 80 } } },
                new() { ExercicioId = ex3.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 50 } } }
            }
        });
        var bodyRecriado = Assert.IsType<TreinoSalvoResponseDto>(resRecriado.Body);
        Assert.Equal(0, bodyRecriado.CreditosGanhos!.Total);

        // 4. Novo dia na mesma semana (2026-12-22): bate 3 PRs reais + bate meta semanal (2/2)
        // Esperado: +20 (treino) + 20 (teto diário de 2 PRs, embora 3 tenham sido batidos) + 40 (meta semanal) = +80!
        var resDia2 = await treinoService.RegistrarTreinoAsync(usuario.Id, new TreinoCreateDto
        {
            Data = new DateTime(2026, 12, 22, 18, 0, 0, DateTimeKind.Utc),
            ExerciciosExecutados = new List<TreinoExercicioCreateDto>
            {
                new() { ExercicioId = ex1.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 70 } } },
                new() { ExercicioId = ex2.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 90 } } },
                new() { ExercicioId = ex3.Id, Series = new List<TreinoSerieCreateDto> { new() { Repeticoes = 10, Peso = 60 } } }
            }
        });
        var bodyDia2 = Assert.IsType<TreinoSalvoResponseDto>(resDia2.Body);
        Assert.Equal(3, bodyDia2.NovosPrs.Count);
        Assert.Equal(80, bodyDia2.CreditosGanhos!.Total);
        Assert.Equal(100, bodyDia2.CreditosGanhos.SaldoAtual);
    }

    [Fact]
    public async Task ComprarProtetor_DeveValidarSaldoInsuficiente_Descontar400_EBloquearNoTetoDe2()
    {
        await using var db = TestDbFactory.CriarContexto();
        var usuario = CriarUsuarioBase(saldo: 350, protetores: 0);
        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        var service = new GamificacaoService(db);

        // 1. Saldo insuficiente (< 400)
        var resInsuf = await service.ComprarProtetorAsync(usuario.Id);
        Assert.Equal(StatusCodes.Status400BadRequest, resInsuf.StatusCode);

        // 2. Com 900 créditos, compra 2 protetores com sucesso (sobra 100)
        usuario.SaldoCreditos = 900;
        await db.SaveChangesAsync();

        var res1 = await service.ComprarProtetorAsync(usuario.Id);
        Assert.Equal(StatusCodes.Status200OK, res1.StatusCode);
        var body1 = Assert.IsType<ComprarProtetorResponseDto>(res1.Body);
        Assert.Equal(500, body1.SaldoCreditos);
        Assert.Equal(1, body1.ProtetoresSequencia);

        var res2 = await service.ComprarProtetorAsync(usuario.Id);
        Assert.Equal(StatusCodes.Status200OK, res2.StatusCode);
        var body2 = Assert.IsType<ComprarProtetorResponseDto>(res2.Body);
        Assert.Equal(100, body2.SaldoCreditos);
        Assert.Equal(2, body2.ProtetoresSequencia);

        // 3. Mesmo com mais créditos, teto de 2 protetores bloqueia a 3ª compra
        usuario.SaldoCreditos = 1000;
        await db.SaveChangesAsync();

        var resTeto = await service.ComprarProtetorAsync(usuario.Id);
        Assert.Equal(StatusCodes.Status400BadRequest, resTeto.StatusCode);
        Assert.Equal(2, db.TransacoesCreditos.Count(t => t.UsuarioId == usuario.Id && t.Tipo == TipoTransacaoCredito.CompraProtetor));
    }
}
