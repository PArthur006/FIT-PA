using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddIsometriaSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DuracaoSegundos",
                table: "TreinosSeries",
                type: "integer",
                nullable: true);

            // Atualiza exercícios isométricos já existentes no catálogo (ex: Prancha, Prancha Lateral, Wall Sit)
            migrationBuilder.Sql(@"
                UPDATE ""Exercicios""
                SET ""Tipo"" = 'Isometria'
                WHERE LOWER(""Nome"") LIKE '%prancha%'
                   OR LOWER(""Nome"") LIKE '%isométric%'
                   OR LOWER(""Nome"") LIKE '%isometric%'
                   OR LOWER(""Nome"") LIKE '%wall sit%'
                   OR LOWER(""Nome"") LIKE '%hollow hold%';
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DuracaoSegundos",
                table: "TreinosSeries");
        }
    }
}
