using System.Data;
using Fitpa.API.Data;
using Fitpa.API.Helpers;
using Fitpa.API.Models;
using Fitpa.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Fitpa.API.Services
{
    public record ResultadoSequenciaSemanal(
        bool UsuarioEncontrado,
        int SaldoCreditos,
        int ProtetoresSequencia,
        int TreinosSemanaAtual,
        int MetaSemanal,
        bool SemanaAtualConcluida,
        int SequenciaSemanasAtual,
        int RecordeSemanas,
        bool ProtetorUsadoNaUltimaSemana,
        List<string> SemanasProtegidas);

    public interface IGamificacaoService
    {
        Task<GamificacaoResumoDto?> ObterResumoAsync(int usuarioId, DateOnly? hojeOverride = null, CancellationToken ct = default);
        Task<ServiceResult> ComprarProtetorAsync(int usuarioId, CancellationToken ct = default);
        Task<ResultadoSequenciaSemanal> AvaliarEProtegerSequenciaAsync(int usuarioId, DateOnly? hojeOverride = null, CancellationToken ct = default);
        Task<CreditosGanhosTreinoDto> ProcessarRecompensasTreinoAsync(
            int usuarioId,
            Treino treinoSalvo,
            List<NovoPrDetectadoDto> novosPrs,
            CancellationToken ct = default);
    }

    public class GamificacaoService : IGamificacaoService
    {
        public const int CustoProtetor = 400;
        public const int MaxProtetores = 2;
        public const int CreditosTreinoConcluido = 20;
        public const int CreditosNovoPr = 10;
        public const int TetoDiarioPrCreditos = 20;
        public const int CreditosMetaSemanal = 40;

        private readonly AppDbContext _context;

        public GamificacaoService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<GamificacaoResumoDto?> ObterResumoAsync(int usuarioId, DateOnly? hojeOverride = null, CancellationToken ct = default)
        {
            var sequencia = await AvaliarEProtegerSequenciaAsync(usuarioId, hojeOverride, ct);
            if (!sequencia.UsuarioEncontrado)
                return null;

            var ultimasTransacoes = await _context.TransacoesCreditos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .OrderByDescending(t => t.CriadoEmUtc)
                .ThenByDescending(t => t.Id)
                .Take(15)
                .Select(t => new TransacaoCreditoDto
                {
                    Id = t.Id,
                    Quantidade = t.Quantidade,
                    Tipo = t.Tipo,
                    Descricao = t.Descricao,
                    CriadoEmUtc = t.CriadoEmUtc
                })
                .ToListAsync(ct);

            return new GamificacaoResumoDto
            {
                SaldoCreditos = sequencia.SaldoCreditos,
                ProtetoresSequencia = sequencia.ProtetoresSequencia,
                MaxProtetores = MaxProtetores,
                CustoProtetor = CustoProtetor,
                SequenciaSemanasAtual = sequencia.SequenciaSemanasAtual,
                RecordeSemanas = sequencia.RecordeSemanas,
                TreinosSemanaAtual = sequencia.TreinosSemanaAtual,
                MetaSemanal = sequencia.MetaSemanal,
                SemanaAtualConcluida = sequencia.SemanaAtualConcluida,
                ProtetorUsadoNaUltimaSemana = sequencia.ProtetorUsadoNaUltimaSemana,
                SemanasProtegidas = sequencia.SemanasProtegidas,
                UltimasTransacoes = ultimasTransacoes
            };
        }

        public async Task<ServiceResult> ComprarProtetorAsync(int usuarioId, CancellationToken ct = default)
        {
            Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null;
            if (_context.Database.IsRelational())
                transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

            try
            {
                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == usuarioId, ct);
                if (usuario == null)
                    return new ServiceResult(StatusCodes.Status404NotFound, new MensagemResponseDto { Mensagem = "Usuário não encontrado." });

                if (usuario.ProtetoresSequencia >= MaxProtetores)
                {
                    return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                    {
                        Mensagem = $"Você já atingiu o estoque máximo de {MaxProtetores} protetores de sequência."
                    });
                }

                if (usuario.SaldoCreditos < CustoProtetor)
                {
                    return new ServiceResult(StatusCodes.Status400BadRequest, new MensagemResponseDto
                    {
                        Mensagem = $"Créditos insuficientes. Você precisa de {CustoProtetor} créditos para resgatar um protetor."
                    });
                }

                usuario.SaldoCreditos -= CustoProtetor;
                usuario.ProtetoresSequencia += 1;

                _context.TransacoesCreditos.Add(new TransacaoCredito
                {
                    UsuarioId = usuarioId,
                    Quantidade = -CustoProtetor,
                    Tipo = TipoTransacaoCredito.CompraProtetor,
                    ReferenciaUnica = $"compra:{Guid.NewGuid():N}",
                    Descricao = "Resgate de Protetor de Sequência",
                    CriadoEmUtc = DateTime.UtcNow
                });

                await _context.SaveChangesAsync(ct);

                if (transaction != null)
                    await transaction.CommitAsync(ct);

                return new ServiceResult(StatusCodes.Status200OK, new ComprarProtetorResponseDto
                {
                    Mensagem = "Protetor de Sequência resgatado com sucesso!",
                    SaldoCreditos = usuario.SaldoCreditos,
                    ProtetoresSequencia = usuario.ProtetoresSequencia,
                    MaxProtetores = MaxProtetores
                });
            }
            catch
            {
                if (transaction != null)
                    await transaction.RollbackAsync(ct);
                throw;
            }
            finally
            {
                if (transaction != null)
                    await transaction.DisposeAsync();
            }
        }

        public async Task<ResultadoSequenciaSemanal> AvaliarEProtegerSequenciaAsync(
            int usuarioId,
            DateOnly? hojeOverride = null,
            CancellationToken ct = default)
        {
            var hojeBrasil = hojeOverride ?? SemanaIsoHelper.ObterHojeBrasil();
            var semanaAtualInicio = SemanaIsoHelper.ObterInicioSemanaIso(hojeBrasil);

            var usuarioInfo = await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => new { u.SaldoCreditos, u.MetaSemanalTreinos, u.ProtetoresSequencia })
                .FirstOrDefaultAsync(ct);

            if (usuarioInfo == null)
            {
                return new ResultadoSequenciaSemanal(false, 0, 0, 0, 4, false, 0, 0, false, new List<string>());
            }

            var protetoresAtuais = usuarioInfo.ProtetoresSequencia;

            var metaSemanal = Math.Clamp(usuarioInfo.MetaSemanalTreinos <= 0 ? 4 : usuarioInfo.MetaSemanalTreinos, 1, 7);

            var datasTreinos = await _context.Treinos
                .AsNoTracking()
                .Where(t => t.UsuarioId == usuarioId)
                .Select(t => t.Data)
                .ToListAsync(ct);

            var diasUnicosAteHoje = datasTreinos
                .Select(d => DateOnly.FromDateTime(d.Date))
                .Where(d => d <= hojeBrasil)
                .Distinct()
                .OrderBy(d => d)
                .ToList();

            var contagemPorSemana = diasUnicosAteHoje
                .GroupBy(SemanaIsoHelper.ObterInicioSemanaIso)
                .ToDictionary(g => g.Key, g => g.Count());

            var protegidasDb = await _context.SemanasProtegidas
                .AsNoTracking()
                .Where(s => s.UsuarioId == usuarioId)
                .OrderByDescending(s => s.AnoSemanaIso)
                .Select(s => s.AnoSemanaIso)
                .ToListAsync(ct);

            var protegidasSet = new HashSet<string>(protegidasDb, StringComparer.OrdinalIgnoreCase);

            bool SemanaCumprida(DateOnly inicioSemana)
            {
                if (contagemPorSemana.TryGetValue(inicioSemana, out var qtd) && qtd >= metaSemanal)
                    return true;
                return protegidasSet.Contains(SemanaIsoHelper.FormatarAnoSemanaIso(inicioSemana));
            }

            // Consumo automático de protetores em semanas fechadas falhas imediatamente anteriores à semana atual
            if (diasUnicosAteHoje.Count > 0 && usuarioInfo.ProtetoresSequencia > 0)
            {
                var primeiraSemana = SemanaIsoHelper.ObterInicioSemanaIso(diasUnicosAteHoje[0]);
                var semanasFalhas = new List<DateOnly>();
                var cursorFalha = semanaAtualInicio.AddDays(-7);

                while (cursorFalha >= primeiraSemana
                    && !SemanaCumprida(cursorFalha)
                    && semanasFalhas.Count <= usuarioInfo.ProtetoresSequencia)
                {
                    semanasFalhas.Add(cursorFalha);
                    cursorFalha = cursorFalha.AddDays(-7);
                }

                // Só consome protetores se havia sequência ativa antes do hiato E o estoque consegue salvar o hiato
                var haviaSequenciaAntes = cursorFalha >= primeiraSemana && SemanaCumprida(cursorFalha);
                if (haviaSequenciaAntes && semanasFalhas.Count > 0 && semanasFalhas.Count <= usuarioInfo.ProtetoresSequencia)
                {
                    semanasFalhas.Reverse(); // ordem cronológica
                    var consumidos = await ConsumirProtetoresParaSemanasAsync(usuarioId, semanasFalhas, protegidasSet, ct);
                    protetoresAtuais = Math.Max(0, protetoresAtuais - consumidos);
                }
            }

            var treinosSemanaAtual = contagemPorSemana.GetValueOrDefault(semanaAtualInicio, 0);
            var semanaAtualConcluida = treinosSemanaAtual >= metaSemanal;

            // Semana atual concluída já soma +1; em andamento mantém intacta a sequência construída até a semana anterior
            var cursorSequencia = semanaAtualConcluida
                ? semanaAtualInicio
                : semanaAtualInicio.AddDays(-7);

            int sequenciaAtual = 0;
            while (SemanaCumprida(cursorSequencia))
            {
                sequenciaAtual++;
                cursorSequencia = cursorSequencia.AddDays(-7);
            }

            // Calcula recorde histórico de semanas consecutivas (cumpridas + protegidas)
            var todasSemanasCumpridas = new HashSet<DateOnly>(
                contagemPorSemana
                    .Where(kv => kv.Value >= metaSemanal)
                    .Select(kv => kv.Key));

            foreach (var iso in protegidasSet)
            {
                if (TentarConverterAnoSemanaIsoParaSegunda(iso, out var segunda))
                {
                    todasSemanasCumpridas.Add(segunda);
                }
            }

            var ordenadas = todasSemanasCumpridas.OrderBy(d => d).ToList();
            int recorde = 0;
            int corrida = 0;
            for (int i = 0; i < ordenadas.Count; i++)
            {
                if (i == 0 || ordenadas[i] == ordenadas[i - 1].AddDays(7))
                    corrida++;
                else
                    corrida = 1;

                if (corrida > recorde)
                    recorde = corrida;
            }

            var semanaAnteriorIso = SemanaIsoHelper.FormatarAnoSemanaIso(semanaAtualInicio.AddDays(-7));
            var protetorUsadoNaUltimaSemana = protegidasSet.Contains(semanaAnteriorIso);

            var listaProtegidasRecentes = protegidasSet
                .OrderByDescending(x => x, StringComparer.OrdinalIgnoreCase)
                .Take(12)
                .ToList();

            return new ResultadoSequenciaSemanal(
                UsuarioEncontrado: true,
                SaldoCreditos: usuarioInfo.SaldoCreditos,
                ProtetoresSequencia: protetoresAtuais,
                TreinosSemanaAtual: treinosSemanaAtual,
                MetaSemanal: metaSemanal,
                SemanaAtualConcluida: semanaAtualConcluida,
                SequenciaSemanasAtual: sequenciaAtual,
                RecordeSemanas: recorde,
                ProtetorUsadoNaUltimaSemana: protetorUsadoNaUltimaSemana,
                SemanasProtegidas: listaProtegidasRecentes);
        }

        public async Task<CreditosGanhosTreinoDto> ProcessarRecompensasTreinoAsync(
            int usuarioId,
            Treino treinoSalvo,
            List<NovoPrDetectadoDto> novosPrs,
            CancellationToken ct = default)
        {
            var resultado = new CreditosGanhosTreinoDto();

            var dataTreino = DateOnly.FromDateTime(treinoSalvo.Data.Date);
            var dataIso = dataTreino.ToString("yyyy-MM-dd");
            var inicioSemanaIso = SemanaIsoHelper.ObterInicioSemanaIso(dataTreino);
            var anoSemanaIso = SemanaIsoHelper.FormatarAnoSemanaIso(dataTreino);

            var exercicios = treinoSalvo.ExerciciosPraticados ?? new List<TreinoExercicio>();
            var totalSeriesValidas = exercicios
                .SelectMany(e => e.Series ?? new List<TreinoSerie>())
                .Count(s => !string.Equals(s.TipoSerie, "Aquecimento", StringComparison.OrdinalIgnoreCase));
            var totalMinutosCardio = exercicios.Sum(e => e.DuracaoMinutos ?? 0);

            var treinoMinimamenteValido =
                exercicios.Count >= 2 ||
                totalSeriesValidas >= 3 ||
                totalMinutosCardio >= 10;

            Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null;
            if (_context.Database.IsRelational())
                transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

            try
            {
                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == usuarioId, ct);
                if (usuario == null)
                    return resultado;

                var agoraUtc = DateTime.UtcNow;
                int totalGanho = 0;

                // 1. Treino Concluído (+20 créditos, máx 1x por data)
                if (treinoMinimamenteValido)
                {
                    var refTreino = $"treino:{dataIso}";
                    var jaCreditouTreino = await _context.TransacoesCreditos.AnyAsync(
                        t => t.UsuarioId == usuarioId
                            && t.Tipo == TipoTransacaoCredito.TreinoConcluido
                            && t.ReferenciaUnica == refTreino,
                        ct);

                    if (!jaCreditouTreino)
                    {
                        _context.TransacoesCreditos.Add(new TransacaoCredito
                        {
                            UsuarioId = usuarioId,
                            Quantidade = CreditosTreinoConcluido,
                            Tipo = TipoTransacaoCredito.TreinoConcluido,
                            ReferenciaUnica = refTreino,
                            Descricao = $"Treino concluído em {dataTreino:dd/MM/yyyy}",
                            CriadoEmUtc = agoraUtc
                        });

                        totalGanho += CreditosTreinoConcluido;
                        resultado.Eventos.Add(new EventoCreditoGanhoDto
                        {
                            Tipo = TipoTransacaoCredito.TreinoConcluido,
                            Quantidade = CreditosTreinoConcluido,
                            Descricao = "Treino concluído"
                        });
                    }
                }

                // 2. Novo PR Real (+10 créditos cada, teto de +20/dia)
                if (novosPrs != null && novosPrs.Count > 0)
                {
                    var prefixoPrDia = $"pr:{dataIso}:";
                    var prsDoDia = await _context.TransacoesCreditos
                        .AsNoTracking()
                        .Where(t => t.UsuarioId == usuarioId
                            && t.Tipo == TipoTransacaoCredito.NovoPR
                            && t.ReferenciaUnica.StartsWith(prefixoPrDia))
                        .Select(t => new { t.ReferenciaUnica, t.Quantidade })
                        .ToListAsync(ct);

                    var creditosPrHoje = prsDoDia.Sum(x => x.Quantidade);
                    var refsPrJaCreditadas = new HashSet<string>(prsDoDia.Select(x => x.ReferenciaUnica), StringComparer.OrdinalIgnoreCase);

                    foreach (var pr in novosPrs.GroupBy(p => p.ExercicioId).Select(g => g.First()))
                    {
                        if (creditosPrHoje + CreditosNovoPr > TetoDiarioPrCreditos)
                            break;

                        var refPr = $"{prefixoPrDia}{pr.ExercicioId}";
                        if (refsPrJaCreditadas.Contains(refPr))
                            continue;

                        _context.TransacoesCreditos.Add(new TransacaoCredito
                        {
                            UsuarioId = usuarioId,
                            Quantidade = CreditosNovoPr,
                            Tipo = TipoTransacaoCredito.NovoPR,
                            ReferenciaUnica = refPr,
                            Descricao = $"Novo PR em {pr.NomeExercicio}",
                            CriadoEmUtc = agoraUtc
                        });

                        refsPrJaCreditadas.Add(refPr);
                        creditosPrHoje += CreditosNovoPr;
                        totalGanho += CreditosNovoPr;
                        resultado.Eventos.Add(new EventoCreditoGanhoDto
                        {
                            Tipo = TipoTransacaoCredito.NovoPR,
                            Quantidade = CreditosNovoPr,
                            Descricao = $"Novo PR · {pr.NomeExercicio}"
                        });
                    }
                }

                // 3. Meta Semanal Batida (+40 créditos, máx 1x por semana ISO)
                var metaSemanal = Math.Clamp(usuario.MetaSemanalTreinos <= 0 ? 4 : usuario.MetaSemanalTreinos, 1, 7);
                var inicioSemanaUtc = DateTime.SpecifyKind(inicioSemanaIso.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
                var fimSemanaUtc = inicioSemanaUtc.AddDays(7);

                var datasNaSemana = await _context.Treinos
                    .AsNoTracking()
                    .Where(t => t.UsuarioId == usuarioId && t.Data >= inicioSemanaUtc && t.Data < fimSemanaUtc)
                    .Select(t => t.Data)
                    .ToListAsync(ct);

                var treinosDistintosNaSemana = datasNaSemana
                    .Select(d => DateOnly.FromDateTime(d.Date))
                    .Distinct()
                    .Count();

                if (treinosDistintosNaSemana >= metaSemanal)
                {
                    var refMeta = $"meta:{anoSemanaIso}";
                    var jaCreditouMeta = await _context.TransacoesCreditos.AnyAsync(
                        t => t.UsuarioId == usuarioId
                            && t.Tipo == TipoTransacaoCredito.MetaSemanal
                            && t.ReferenciaUnica == refMeta,
                        ct);

                    if (!jaCreditouMeta)
                    {
                        _context.TransacoesCreditos.Add(new TransacaoCredito
                        {
                            UsuarioId = usuarioId,
                            Quantidade = CreditosMetaSemanal,
                            Tipo = TipoTransacaoCredito.MetaSemanal,
                            ReferenciaUnica = refMeta,
                            Descricao = $"Meta semanal batida ({metaSemanal}x na semana)",
                            CriadoEmUtc = agoraUtc
                        });

                        totalGanho += CreditosMetaSemanal;
                        resultado.Eventos.Add(new EventoCreditoGanhoDto
                        {
                            Tipo = TipoTransacaoCredito.MetaSemanal,
                            Quantidade = CreditosMetaSemanal,
                            Descricao = "Meta semanal batida!"
                        });
                    }
                }

                if (totalGanho > 0)
                {
                    usuario.SaldoCreditos += totalGanho;
                    await _context.SaveChangesAsync(ct);
                }

                if (transaction != null)
                    await transaction.CommitAsync(ct);

                resultado.Total = totalGanho;
                resultado.SaldoAtual = usuario.SaldoCreditos;
                return resultado;
            }
            catch
            {
                if (transaction != null)
                    await transaction.RollbackAsync(ct);
                throw;
            }
            finally
            {
                if (transaction != null)
                    await transaction.DisposeAsync();
            }
        }

        private async Task<int> ConsumirProtetoresParaSemanasAsync(
            int usuarioId,
            List<DateOnly> semanasFalhas,
            HashSet<string> protegidasSet,
            CancellationToken ct)
        {
            Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction = null;
            if (_context.Database.IsRelational())
                transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

            try
            {
                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == usuarioId, ct);
                if (usuario == null || usuario.ProtetoresSequencia < semanasFalhas.Count)
                {
                    if (transaction != null) await transaction.RollbackAsync(ct);
                    return 0;
                }

                var isosAlvo = semanasFalhas.Select(SemanaIsoHelper.FormatarAnoSemanaIso).ToList();
                var jaProtegidas = await _context.SemanasProtegidas
                    .Where(s => s.UsuarioId == usuarioId && isosAlvo.Contains(s.AnoSemanaIso))
                    .Select(s => s.AnoSemanaIso)
                    .ToListAsync(ct);

                var jaProtegidasSet = new HashSet<string>(jaProtegidas, StringComparer.OrdinalIgnoreCase);
                var agoraUtc = DateTime.UtcNow;
                int consumidos = 0;

                foreach (var iso in isosAlvo)
                {
                    if (jaProtegidasSet.Contains(iso))
                        continue;

                    if (usuario.ProtetoresSequencia <= 0)
                        break;

                    usuario.ProtetoresSequencia -= 1;
                    consumidos++;

                    _context.SemanasProtegidas.Add(new SemanaProtegida
                    {
                        UsuarioId = usuarioId,
                        AnoSemanaIso = iso,
                        CriadoEmUtc = agoraUtc
                    });

                    var refUso = $"uso:{iso}";
                    var jaRegistrouTransacao = await _context.TransacoesCreditos.AnyAsync(
                        t => t.UsuarioId == usuarioId
                            && t.Tipo == TipoTransacaoCredito.UsoProtetor
                            && t.ReferenciaUnica == refUso,
                        ct);

                    if (!jaRegistrouTransacao)
                    {
                        _context.TransacoesCreditos.Add(new TransacaoCredito
                        {
                            UsuarioId = usuarioId,
                            Quantidade = 0,
                            Tipo = TipoTransacaoCredito.UsoProtetor,
                            ReferenciaUnica = refUso,
                            Descricao = $"Protetor de Sequência ativado na semana {iso}",
                            CriadoEmUtc = agoraUtc
                        });
                    }

                    protegidasSet.Add(iso);
                }

                if (consumidos > 0)
                {
                    await _context.SaveChangesAsync(ct);
                }

                if (transaction != null)
                    await transaction.CommitAsync(ct);

                return consumidos;
            }
            catch
            {
                if (transaction != null)
                    await transaction.RollbackAsync(ct);
                throw;
            }
            finally
            {
                if (transaction != null)
                    await transaction.DisposeAsync();
            }
        }

        private static bool TentarConverterAnoSemanaIsoParaSegunda(string anoSemanaIso, out DateOnly segunda)
        {
            segunda = default;
            if (string.IsNullOrWhiteSpace(anoSemanaIso)) return false;
            var partes = anoSemanaIso.Split("-W", StringSplitOptions.RemoveEmptyEntries);
            if (partes.Length != 2) return false;
            if (!int.TryParse(partes[0], out var ano) || !int.TryParse(partes[1], out var semana))
                return false;
            if (ano < 1900 || ano > 2200 || semana < 1 || semana > 53)
                return false;

            try
            {
                var dt = System.Globalization.ISOWeek.ToDateTime(ano, semana, DayOfWeek.Monday);
                segunda = DateOnly.FromDateTime(dt);
                return true;
            }
            catch
            {
                return false;
            }
        }
    }
}
