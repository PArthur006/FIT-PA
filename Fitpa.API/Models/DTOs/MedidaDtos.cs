using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class MedidaCreateDto
    {
        [Required(ErrorMessage = "A data da medição é obrigatória.")]
        public DateOnly Data { get; set; }

        [Range(100, 250, ErrorMessage = "Altura deve estar entre 100 e 250 cm.")]
        public decimal? AlturaCm { get; set; }

        [Range(40, 200, ErrorMessage = "Cintura deve estar entre 40 e 200 cm.")]
        public decimal? CinturaCm { get; set; }

        [Range(40, 200, ErrorMessage = "Abdômen deve estar entre 40 e 200 cm.")]
        public decimal? AbdomenCm { get; set; }

        [Range(50, 200, ErrorMessage = "Tórax deve estar entre 50 e 200 cm.")]
        public decimal? ToraxCm { get; set; }

        [Range(15, 80, ErrorMessage = "Braço direito deve estar entre 15 e 80 cm.")]
        public decimal? BracoDireitoCm { get; set; }

        [Range(15, 80, ErrorMessage = "Braço esquerdo deve estar entre 15 e 80 cm.")]
        public decimal? BracoEsquerdoCm { get; set; }

        [Range(30, 120, ErrorMessage = "Coxa direita deve estar entre 30 e 120 cm.")]
        public decimal? CoxaDireitaCm { get; set; }

        [Range(30, 120, ErrorMessage = "Coxa esquerda deve estar entre 30 e 120 cm.")]
        public decimal? CoxaEsquerdaCm { get; set; }
    }

    public class MedidaResponseDto
    {
        public int Id { get; set; }
        public DateOnly Data { get; set; }
        public decimal? AlturaCm { get; set; }
        public decimal? CinturaCm { get; set; }
        public decimal? AbdomenCm { get; set; }
        public decimal? ToraxCm { get; set; }
        public decimal? BracoDireitoCm { get; set; }
        public decimal? BracoEsquerdoCm { get; set; }
        public decimal? CoxaDireitaCm { get; set; }
        public decimal? CoxaEsquerdaCm { get; set; }
        public decimal? RelacaoCinturaAltura { get; set; }
    }
}
