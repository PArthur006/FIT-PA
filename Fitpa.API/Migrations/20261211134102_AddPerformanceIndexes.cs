using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddPerformanceIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Pesagens_UsuarioId",
                table: "Pesagens");

            migrationBuilder.CreateIndex(
                name: "IX_Treinos_UsuarioId_Data",
                table: "Treinos",
                columns: new[] { "UsuarioId", "Data" });

            migrationBuilder.CreateIndex(
                name: "IX_Pesagens_UsuarioId_Data",
                table: "Pesagens",
                columns: new[] { "UsuarioId", "Data" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Treinos_UsuarioId_Data",
                table: "Treinos");

            migrationBuilder.DropIndex(
                name: "IX_Pesagens_UsuarioId_Data",
                table: "Pesagens");

            migrationBuilder.CreateIndex(
                name: "IX_Pesagens_UsuarioId",
                table: "Pesagens",
                column: "UsuarioId");
        }
    }
}
