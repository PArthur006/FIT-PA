namespace Fitpa.API.Models.DTOs
{
    public class MetricasHistoricoResponseDto
    {
        public int TotalTreinos { get; set; }
        public int TreinosNaSemana { get; set; }
        public int TreinosNoMes { get; set; }
        public int SequenciaAtualDias { get; set; }
        public int MaiorSequenciaDias { get; set; }

        // Meta Semanal + Streak Protection
        public int MetaSemanalTreinos { get; set; } = 4;
        public int TreinosSemanaCalendario { get; set; }
        public bool MetaSemanalAtingida { get; set; }
        public int SemanasConsecutivasMeta { get; set; }
        public int MaiorSequenciaSemanasMeta { get; set; }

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
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; }
        public double PrKg { get; set; }
        public decimal? MelhorDistanciaKm { get; set; }
        public int? MelhorNivel { get; set; }
        public int? MelhorDuracaoMinutos { get; set; }
        public int TotalSessoes { get; set; }
    }

    public class ExercicioProgressaoPontoDto
    {
        public string Data { get; set; } = string.Empty; // YYYY-MM-DD
        public double CargaMaximaKg { get; set; } // PR do dia (Maior carga, ou Menor carga se ProgressaoInversa)
        public double TonagemKg { get; set; }     // Soma de (Reps * CargaKg) nas séries válidas do exercício
        public double OneRmEstimadoKg { get; set; } // 1RM estimado (fórmula de Epley)
        public int TotalSeries { get; set; }
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }

    public class ExercicioProgressaoResponseDto
    {
        public int ExercicioId { get; set; }
        public string NomeExercicio { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; }
        public double PrHistoricoKg { get; set; }
        public string? DataPrHistorico { get; set; }
        public double UltimoPesoMaximoKg { get; set; }
        public double UltimaTonagemKg { get; set; }
        public double MelhorOneRmEstimadoKg { get; set; }
        public decimal? MelhorDistanciaKm { get; set; }
        public string? DataMelhorDistancia { get; set; }
        public int? MelhorNivel { get; set; }
        public int? MelhorDuracaoMinutos { get; set; }
        public decimal? UltimaDistanciaKm { get; set; }
        public int? UltimoNivel { get; set; }
        public int? UltimaDuracaoMinutos { get; set; }
        public int TotalSessoes { get; set; }
        public List<ExercicioProgressaoPontoDto> Pontos { get; set; } = new();
    }

    public class VolumeGrupoMuscularDto
    {
        public string GrupoMuscular { get; set; } = string.Empty;
        public int SeriesValidas { get; set; }
        public double VolumeTotalKg { get; set; }
        public int MetaMinimaSeries { get; set; } = 10;
        public int MetaMaximaSeries { get; set; } = 20;
        public string Status { get; set; } = "Abaixo"; // Abaixo | Ideal | Alto
    }

    public class RecuperacaoGrupoMuscularDto
    {
        public string Grupo { get; set; } = string.Empty;
        public string Chave { get; set; } = string.Empty;
        public int RecuperacaoPercentual { get; set; } = 100;
        public double FadigaResidualPercentual { get; set; }
        public string Status { get; set; } = "relaxado"; // fadigado | recuperando | recuperado | relaxado
        public int HorasRecuperacaoBase { get; set; } = 48;
        public int HorasRestantesEstimadas { get; set; }
        public string? UltimoEstimuloData { get; set; }
        public string UltimoEstimuloTexto { get; set; } = "sem estímulo recente";
        public double SeriesUltimoEstimulo { get; set; }
        public double SeriesUltimos7Dias { get; set; }
        public bool EstimuloApenasAuxiliar { get; set; }
    }

    public class RecuperacaoMuscularResponseDto
    {
        public DateTime GeradoEmUtc { get; set; } = DateTime.UtcNow;
        public int JanelaDias { get; set; } = 14;
        public List<RecuperacaoGrupoMuscularDto> Grupos { get; set; } = new();
    }

    public class ResumoContextoUsuarioDto
    {
        public DateTime GeradoEmUtc { get; set; } = DateTime.UtcNow;
        public int TreinosUltimos30Dias { get; set; }
        public int SequenciaAtualDias { get; set; }
        public decimal? PesoAtualKg { get; set; }
        public decimal? VariacaoPesoKg { get; set; }
        public decimal? UltimaCinturaCm { get; set; }
        public List<VolumeGrupoMuscularDto> VolumeSemanalPorGrupo { get; set; } = new();
        public List<ExercicioPraticadoResumoDto> PrincipaisPrs { get; set; } = new();
        public List<string> RotinasAtivas { get; set; } = new();
    }
}
