using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddOfflineOperationIds : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "OperationId",
                table: "Treinos",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OperationId",
                table: "Pesagens",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Treinos_UsuarioId_OperationId",
                table: "Treinos",
                columns: new[] { "UsuarioId", "OperationId" },
                unique: true,
                filter: "\"OperationId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Pesagens_UsuarioId_OperationId",
                table: "Pesagens",
                columns: new[] { "UsuarioId", "OperationId" },
                unique: true,
                filter: "\"OperationId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Treinos_UsuarioId_OperationId",
                table: "Treinos");

            migrationBuilder.DropIndex(
                name: "IX_Pesagens_UsuarioId_OperationId",
                table: "Pesagens");

            migrationBuilder.DropColumn(
                name: "OperationId",
                table: "Treinos");

            migrationBuilder.DropColumn(
                name: "OperationId",
                table: "Pesagens");
        }
    }
}
