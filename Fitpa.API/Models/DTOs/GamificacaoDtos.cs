namespace Fitpa.API.Models.DTOs
{
    public class TransacaoCreditoDto
    {
        public int Id { get; set; }
        public int Quantidade { get; set; }
        public string Tipo { get; set; } = string.Empty;
        public string Descricao { get; set; } = string.Empty;
        public DateTime CriadoEmUtc { get; set; }
    }

    public class GamificacaoResumoDto
    {
        public int SaldoCreditos { get; set; }
        public int ProtetoresSequencia { get; set; }
        public int MaxProtetores { get; set; } = 2;
        public int CustoProtetor { get; set; } = 400;
        public int SequenciaSemanasAtual { get; set; }
        public int RecordeSemanas { get; set; }
        public int TreinosSemanaAtual { get; set; }
        public int MetaSemanal { get; set; }
        public bool SemanaAtualConcluida { get; set; }
        public bool ProtetorUsadoNaUltimaSemana { get; set; }
        public List<string> SemanasProtegidas { get; set; } = new();
        public List<TransacaoCreditoDto> UltimasTransacoes { get; set; } = new();
    }

    public class ComprarProtetorResponseDto
    {
        public string Mensagem { get; set; } = string.Empty;
        public int SaldoCreditos { get; set; }
        public int ProtetoresSequencia { get; set; }
        public int MaxProtetores { get; set; } = 2;
    }

    public class EventoCreditoGanhoDto
    {
        public string Tipo { get; set; } = string.Empty;
        public int Quantidade { get; set; }
        public string Descricao { get; set; } = string.Empty;
    }

    public class CreditosGanhosTreinoDto
    {
        public int Total { get; set; }
        public int SaldoAtual { get; set; }
        public List<EventoCreditoGanhoDto> Eventos { get; set; } = new();
    }
}
