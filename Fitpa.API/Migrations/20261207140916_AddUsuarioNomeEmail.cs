using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddUsuarioNomeEmail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "Usuarios" ADD COLUMN IF NOT EXISTS "Email" text NULL;
                ALTER TABLE "Usuarios" ADD COLUMN IF NOT EXISTS "Nome" text NULL;
                CREATE UNIQUE INDEX IF NOT EXISTS "IX_Usuarios_Email"
                    ON "Usuarios" ("Email")
                    WHERE "Email" IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Usuarios_Email",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "Email",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "Nome",
                table: "Usuarios");
        }
    }
}
