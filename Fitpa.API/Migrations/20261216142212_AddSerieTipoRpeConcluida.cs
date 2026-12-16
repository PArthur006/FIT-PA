using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddSerieTipoRpeConcluida : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Concluida",
                table: "TreinosSeries",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Rpe",
                table: "TreinosSeries",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TipoSerie",
                table: "TreinosSeries",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "Trabalho");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Concluida",
                table: "TreinosSeries");

            migrationBuilder.DropColumn(
                name: "Rpe",
                table: "TreinosSeries");

            migrationBuilder.DropColumn(
                name: "TipoSerie",
                table: "TreinosSeries");
        }
    }
}
