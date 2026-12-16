using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddExercicioCustomizadoUsuarioId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "UsuarioId",
                table: "Exercicios",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Exercicios_UsuarioId",
                table: "Exercicios",
                column: "UsuarioId");

            migrationBuilder.AddForeignKey(
                name: "FK_Exercicios_Usuarios_UsuarioId",
                table: "Exercicios",
                column: "UsuarioId",
                principalTable: "Usuarios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Exercicios_Usuarios_UsuarioId",
                table: "Exercicios");

            migrationBuilder.DropIndex(
                name: "IX_Exercicios_UsuarioId",
                table: "Exercicios");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "Exercicios");
        }
    }
}
