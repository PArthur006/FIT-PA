using Fitpa.API.Models;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Xunit;

namespace Fitpa.API.Tests;

public class MetricasServiceTests
{
    [Fact]
    public async Task ProgressaoExercicio_DeveCalcularPrMaxNormal_PrMinGraviton_EExcluirAquecimento()
    {
        await using var db = TestDbFactory.CriarContexto();

        var supino = new Exercicio { Id = 1, Nome = "Supino Reto", GrupoMuscular = "Peito", Tipo = "Musculacao", ProgressaoInversa = false };
        var graviton = new Exercicio { Id = 2, Nome = "Barra Fixa no Graviton", GrupoMuscular = "Costas", Tipo = "Musculacao", ProgressaoInversa = true };
        var esteira = new Exercicio { Id = 3, Nome = "Esteira", GrupoMuscular = "Cardio", Tipo = "Cardio", ProgressaoInversa = false };
        db.Exercicios.AddRange(supino, graviton, esteira);

        var hoje = DateTime.UtcNow.Date;
        var treino1 = new Treino
        {
            UsuarioId = 1,
            Data = hoje.AddDays(-2),
            ExerciciosPraticados = new List<TreinoExercicio>
            {
                new()
                {
                    ExercicioId = 1,
                    Ordem = 1,
                    Series = new List<TreinoSerie>
                    {
                        new() { Repeticoes = 15, Peso = 40, TipoSerie = "Aquecimento" },
                        new() { Repeticoes = 8, Peso = 80, TipoSerie = "Trabalho" }
                    }
                },
                new()
                {
                    ExercicioId = 2,
                    Ordem = 2,
                    Series = new List<TreinoSerie>
                    {
                        new() { Repeticoes = 10, Peso = 35, TipoSerie = "Trabalho" },
                        new() { Repeticoes = 8, Peso = 25, TipoSerie = "Trabalho" }
                    }
                },
                new()
                {
                    ExercicioId = 3,
                    Ordem = 3,
                    DuracaoMinutos = 30,
                    DistanciaKm = 4.5m,
                    Nivel = 9
                }
            }
        };

        var treino2 = new Treino
        {
            UsuarioId = 1,
            Data = hoje,
            ExerciciosPraticados = new List<TreinoExercicio>
            {
                new()
                {
                    ExercicioId = 2,
                    Ordem = 1,
                    Series = new List<TreinoSerie>
                    {
                        new() { Repeticoes = 10, Peso = 15, TipoSerie = "Trabalho" }
                    }
                }
            }
        };

        db.Treinos.AddRange(treino1, treino2);
        await db.SaveChangesAsync();

        var service = new MetricasService(db);

        // Supino (Normal): PR = 80 kg, Aquecimento ignorado na tonagem (8*80 = 640), 1RM Epley = 80 * (1 + 8/30) = 101.3
        var progSupino = await service.ObterProgressaoExercicioAsync(1, 1);
        Assert.NotNull(progSupino);
        Assert.Equal(80, progSupino!.PrHistoricoKg);
        Assert.Equal(640, progSupino.UltimaTonagemKg);
        Assert.Equal(101.3, progSupino.MelhorOneRmEstimadoKg);

        // Graviton (ProgressaoInversa = true): PR deve ser o MENOR peso (15 kg), não 35 kg
        var progGraviton = await service.ObterProgressaoExercicioAsync(1, 2);
        Assert.NotNull(progGraviton);
        Assert.True(progGraviton!.ProgressaoInversa);
        Assert.Equal(15, progGraviton.PrHistoricoKg);

        // Esteira (Cardio): aparece em exercicios praticados e devolve distância/nível
        var praticados = await service.ObterExerciciosPraticadosAsync(1);
        Assert.Equal(3, praticados.Count);

        var progEsteira = await service.ObterProgressaoExercicioAsync(1, 3);
        Assert.NotNull(progEsteira);
        Assert.Equal("Cardio", progEsteira!.Tipo);
        Assert.Equal(4.5m, progEsteira.MelhorDistanciaKm);
        Assert.Equal(9, progEsteira.MelhorNivel);

        // Volume semanal por grupo (exclui Aquecimento): Peito = 1 série, Costas = 3 séries
        var volume = await service.ObterVolumeSemanalPorGrupoAsync(1, 7);
        Assert.Equal(1, volume.Single(v => v.GrupoMuscular == "Peito").SeriesValidas);
        Assert.Equal(3, volume.Single(v => v.GrupoMuscular == "Costas").SeriesValidas);

        // Contexto enxuto para IA (v2.0) via ContextoIaService dedicado
        var contextoIaService = new ContextoIaService(db, service);
        var contextoIa = await contextoIaService.ObterContextoIaAsync(1);
        Assert.Equal(2, contextoIa.TreinosUltimos30Dias);
        Assert.Equal(3, contextoIa.PrincipaisPrs.Count);
        Assert.NotEmpty(contextoIa.VolumeSemanalPorGrupo);
    }

    [Fact]
    public async Task RecuperacaoMuscular_DeveCalcularFadigaPrimariaAuxiliar_EQuatroEstadosDeCor()
    {
        await using var db = TestDbFactory.CriarContexto();

        var puxada = new Exercicio
        {
            Id = 10,
            Nome = "Puxada Frontal",
            GrupoMuscular = "Costas",
            Tipo = "Musculacao",
            Tags = new List<string> { "Costas", "Bíceps", "Deltóide Posterior" }
        };
        var agachamento = new Exercicio
        {
            Id = 11,
            Nome = "Agachamento Livre",
            GrupoMuscular = "Quadríceps",
            Tipo = "Musculacao",
            Tags = new List<string> { "Quadríceps", "Glúteos" }
        };
        var supino = new Exercicio
        {
            Id = 12,
            Nome = "Supino Reto",
            GrupoMuscular = "Peito",
            Tipo = "Musculacao",
            Tags = new List<string> { "Peito", "Tríceps" }
        };
        db.Exercicios.AddRange(puxada, agachamento, supino);

        var refUtc = new DateTime(2026, 12, 26, 18, 0, 0, DateTimeKind.Utc);
        var hoje = refUtc.Date;

        // Hoje: 8 séries válidas + 2 aquecimentos de Costas (Bíceps recebe 4 séries auxiliares)
        var seriesCostas = Enumerable.Range(0, 8)
            .Select(_ => new TreinoSerie { Repeticoes = 10, Peso = 60, TipoSerie = "Trabalho" })
            .Concat(Enumerable.Range(0, 2).Select(_ => new TreinoSerie { Repeticoes = 15, Peso = 25, TipoSerie = "Aquecimento" }))
            .ToList();

        // Ontem: 6 séries válidas de Quadríceps (72h base -> 24h depois fica ~52% recuperado = amarelo)
        var seriesPernas = Enumerable.Range(0, 6)
            .Select(_ => new TreinoSerie { Repeticoes = 10, Peso = 100, TipoSerie = "Trabalho" })
            .ToList();

        // Há 5 dias: 6 séries de Peito (72h já passou, dentro de 10 dias -> verde recuperado)
        var seriesPeito = Enumerable.Range(0, 6)
            .Select(_ => new TreinoSerie { Repeticoes = 10, Peso = 80, TipoSerie = "Trabalho" })
            .ToList();

        db.Treinos.AddRange(
            new Treino
            {
                UsuarioId = 1,
                Data = hoje,
                ExerciciosPraticados = new List<TreinoExercicio>
                {
                    new() { ExercicioId = 10, Ordem = 1, Series = seriesCostas }
                }
            },
            new Treino
            {
                UsuarioId = 1,
                Data = hoje.AddDays(-1),
                ExerciciosPraticados = new List<TreinoExercicio>
                {
                    new() { ExercicioId = 11, Ordem = 1, Series = seriesPernas }
                }
            },
            new Treino
            {
                UsuarioId = 1,
                Data = hoje.AddDays(-5),
                ExerciciosPraticados = new List<TreinoExercicio>
                {
                    new() { ExercicioId = 12, Ordem = 1, Series = seriesPeito }
                }
            }
        );
        await db.SaveChangesAsync();

        var service = new MetricasService(db);
        var res = await service.ObterRecuperacaoMuscularAsync(1, refUtc);

        Assert.Equal(11, res.Grupos.Count);

        var costas = res.Grupos.Single(g => g.Chave == "costas");
        Assert.Equal("fadigado", costas.Status);
        Assert.True(costas.RecuperacaoPercentual < 50);
        Assert.Equal(8.0, costas.SeriesUltimoEstimulo);
        Assert.Equal("hoje", costas.UltimoEstimuloTexto);
        Assert.False(costas.EstimuloApenasAuxiliar);

        var biceps = res.Grupos.Single(g => g.Chave == "biceps");
        Assert.Equal("recuperando", biceps.Status);
        Assert.InRange(biceps.RecuperacaoPercentual, 50, 85);
        Assert.Equal(4.0, biceps.SeriesUltimoEstimulo);
        Assert.True(biceps.EstimuloApenasAuxiliar);

        var quads = res.Grupos.Single(g => g.Chave == "quadriceps");
        Assert.Equal("recuperando", quads.Status);
        Assert.InRange(quads.RecuperacaoPercentual, 50, 85);
        Assert.Equal("ontem", quads.UltimoEstimuloTexto);

        var peito = res.Grupos.Single(g => g.Chave == "peito");
        Assert.Equal("recuperado", peito.Status);
        Assert.Equal(100, peito.RecuperacaoPercentual);

        var panturrilha = res.Grupos.Single(g => g.Chave == "panturrilha");
        Assert.Equal("relaxado", panturrilha.Status);
        Assert.Equal(0, panturrilha.SeriesUltimoEstimulo);
    }
}
