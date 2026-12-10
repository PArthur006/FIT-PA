namespace Fitpa.API.Models.DTOs
{
    public class MetricasHistoricoResponseDto
    {
        public int TotalTreinos { get; set; }
        public int TreinosNaSemana { get; set; }
        public int TreinosNoMes { get; set; }
        public int SequenciaAtualDias { get; set; }
        public int MaiorSequenciaDias { get; set; }

        public double VolumeTotalHistoricoKg { get; set; }
        public double VolumeSemanaKg { get; set; }
        public double VolumeMesKg { get; set; }

        public decimal? PesoAtualKg { get; set; }
        public decimal? PesoInicialKg { get; set; }
        public decimal? VariacaoPesoKg { get; set; }

        public List<string> DatasTreinadas { get; set; } = new();
        public List<TreinoDiaMetricaDto> TreinosPorDia { get; set; } = new();
        public List<VolumeTreinoDto> VolumePorTreino { get; set; } = new();
    }

    public class TreinoDiaMetricaDto
    {
        public string Data { get; set; } = string.Empty; // YYYY-MM-DD
        public int QuantidadeTreinos { get; set; }
        public double VolumeTotalKg { get; set; }
        public int TotalSeries { get; set; }
        public int MinutosCardio { get; set; }
    }

    public class VolumeTreinoDto
    {
        public int TreinoId { get; set; }
        public string Data { get; set; } = string.Empty; // YYYY-MM-DD
        public double VolumeTotalKg { get; set; }
        public int TotalExercicios { get; set; }
        public int TotalSeries { get; set; }
        public int MinutosCardio { get; set; }
    }

    public class ExercicioPraticadoResumoDto
    {
        public int ExercicioId { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public double PrKg { get; set; }
        public int TotalSessoes { get; set; }
    }

    public class ExercicioProgressaoPontoDto
    {
        public string Data { get; set; } = string.Empty; // YYYY-MM-DD
        public double CargaMaximaKg { get; set; } // PR do dia (ignora aquecimento)
        public double TonagemKg { get; set; }     // Soma de (Reps * CargaKg) nas séries do exercício
        public int TotalSeries { get; set; }
    }

    public class ExercicioProgressaoResponseDto
    {
        public int ExercicioId { get; set; }
        public string NomeExercicio { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public double PrHistoricoKg { get; set; }
        public string? DataPrHistorico { get; set; }
        public double UltimoPesoMaximoKg { get; set; }
        public double UltimaTonagemKg { get; set; }
        public int TotalSessoes { get; set; }
        public List<ExercicioProgressaoPontoDto> Pontos { get; set; } = new();
    }
}
