using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class TreinoCreateDto
    {
        [MaxLength(64)]
        public string? OperationId { get; set; }

        [Required(ErrorMessage = "A data do treino é obrigatória.")]
        public DateTime Data { get; set; }

        [Required(ErrorMessage = "Informe os exercícios executados no treino.")]
        [MinLength(1, ErrorMessage = "O treino deve conter pelo menos 1 exercício.")]
        public List<TreinoExercicioCreateDto> ExerciciosExecutados { get; set; } = new();

        [Range(0, 18000, ErrorMessage = "A duração total do treino deve estar entre 0 e 5 horas (18000s).")]
        public int? DuracaoTotalSegundos { get; set; }

        [Range(0, 10800, ErrorMessage = "O tempo de descanso deve estar entre 0 e 3 horas (10800s).")]
        public int? TempoDescansoSegundos { get; set; }
    }

    public class TreinoExercicioCreateDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "ExercicioId inválido.")]
        public int ExercicioId { get; set; }

        public List<TreinoSerieCreateDto> Series { get; set; } = new();

        [Range(0, 600, ErrorMessage = "A duração deve estar entre 0 e 600 minutos.")]
        public int? DuracaoMinutos { get; set; }

        [Range(0, 500, ErrorMessage = "A distância deve estar entre 0 e 500 km.")]
        public decimal? DistanciaKm { get; set; }

        [Range(0, 100, ErrorMessage = "O nível/velocidade deve estar entre 0 e 100.")]
        public int? Nivel { get; set; }
    }

    public class TreinoSerieCreateDto
    {
        [Range(0, 500, ErrorMessage = "As repetições devem estar entre 0 e 500.")]
        public int Repeticoes { get; set; }

        [Range(0, 1000, ErrorMessage = "A carga deve estar entre 0 e 1000 kg.")]
        public double Peso { get; set; }

        [Range(1, 3600, ErrorMessage = "A duração da série deve estar entre 1 e 3600 segundos.")]
        public int? DuracaoSegundos { get; set; }

        [MaxLength(200, ErrorMessage = "A nota de execução deve ter no máximo 200 caracteres.")]
        public string? Nota { get; set; }

        [MaxLength(30)]
        public string? TipoSerie { get; set; } = "Trabalho";

        [Range(1, 10, ErrorMessage = "O RPE deve estar entre 1 e 10.")]
        public decimal? Rpe { get; set; }

        public bool Concluida { get; set; } = true;
    }

    public class TreinoSerieResponseDto
    {
        public int Repeticoes { get; set; }
        public double Peso { get; set; }
        public int? DuracaoSegundos { get; set; }
        public string? Nota { get; set; }
        public string TipoSerie { get; set; } = "Trabalho";
        public decimal? Rpe { get; set; }
        public bool Concluida { get; set; } = true;
    }

    public class TreinoExercicioResponseDto
    {
        public int ExercicioId { get; set; }
        public string NomeExercicio { get; set; } = string.Empty;
        public string GrupoMuscular { get; set; } = string.Empty;
        public string Tipo { get; set; } = "Musculacao";
        public bool ProgressaoInversa { get; set; }
        public List<string> MidiaUrls { get; set; } = new();
        public List<string> Instrucoes { get; set; } = new();
        public int Ordem { get; set; }
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
        public List<TreinoSerieResponseDto> Series { get; set; } = new();
    }

    public class TreinoResponseDto
    {
        public int Id { get; set; }
        public DateTime Data { get; set; }
        public int? DuracaoTotalSegundos { get; set; }
        public int? TempoDescansoSegundos { get; set; }
        public List<TreinoExercicioResponseDto> ExerciciosExecutados { get; set; } = new();
    }

    public class UltimaExecucaoExercicioDto
    {
        public int ExercicioId { get; set; }
        public string Data { get; set; } = string.Empty;
        public double PesoDestaque { get; set; }
        public int RepeticoesDestaque { get; set; }
        public int? DuracaoSegundosDestaque { get; set; }
        public List<TreinoSerieResponseDto> Series { get; set; } = new();
        public int? DuracaoMinutos { get; set; }
        public decimal? DistanciaKm { get; set; }
        public int? Nivel { get; set; }
    }

    public class NovoPrDetectadoDto
    {
        public int ExercicioId { get; set; }
        public string NomeExercicio { get; set; } = string.Empty;
        public double? CargaAnteriorKg { get; set; }
        public double NovaCargaKg { get; set; }
        public double DiferencaKg { get; set; }
        public bool ProgressaoInversa { get; set; }
    }

    public class TreinoSalvoResponseDto
    {
        public string Mensagem { get; set; } = string.Empty;
        public int TreinoId { get; set; }
        public List<NovoPrDetectadoDto> NovosPrs { get; set; } = new();
        public CreditosGanhosTreinoDto? CreditosGanhos { get; set; }
    }
}
