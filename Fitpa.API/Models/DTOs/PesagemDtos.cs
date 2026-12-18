using System.ComponentModel.DataAnnotations;

namespace Fitpa.API.Models.DTOs
{
    public class PesagemCreateDto
    {
        [MaxLength(64)]
        public string? OperationId { get; set; }

        [Required(ErrorMessage = "A data da pesagem é obrigatória.")]
        public DateOnly Data { get; set; }

        [Range(20, 400, ErrorMessage = "O peso deve estar entre 20 kg e 400 kg.")]
        public decimal Peso { get; set; }
    }

    public class PesagemUpdateDto
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "A data da pesagem é obrigatória.")]
        public DateOnly Data { get; set; }

        [Range(20, 400, ErrorMessage = "O peso deve estar entre 20 kg e 400 kg.")]
        public decimal Peso { get; set; }
    }

    public class PesagemResponseDto
    {
        public int Id { get; set; }
        public DateOnly Data { get; set; }
        public decimal Peso { get; set; }
    }
}
