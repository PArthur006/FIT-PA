using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddWeeklyGoalAndWorkoutDuration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MetaSemanalTreinos",
                table: "Usuarios",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "DuracaoTotalSegundos",
                table: "Treinos",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TempoDescansoSegundos",
                table: "Treinos",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MetaSemanalTreinos",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "DuracaoTotalSegundos",
                table: "Treinos");

            migrationBuilder.DropColumn(
                name: "TempoDescansoSegundos",
                table: "Treinos");
        }
    }
}
