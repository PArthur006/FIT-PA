using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddTreinoUsuarioForeignKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Remove registros órfãos legados (inacessíveis por qualquer usuário) antes de criar a FK
            migrationBuilder.Sql(@"
                DELETE FROM ""Treinos""
                WHERE ""UsuarioId"" NOT IN (SELECT ""Id"" FROM ""Usuarios"");
            ");

            migrationBuilder.AddForeignKey(
                name: "FK_Treinos_Usuarios_UsuarioId",
                table: "Treinos",
                column: "UsuarioId",
                principalTable: "Usuarios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Treinos_Usuarios_UsuarioId",
                table: "Treinos");
        }
    }
}
