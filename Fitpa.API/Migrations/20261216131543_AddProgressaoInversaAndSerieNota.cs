using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddProgressaoInversaAndSerieNota : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Idempotente: garante compatibilidade com bancos onde a coluna já foi criada manualmente no Neon
            migrationBuilder.Sql(@"
                ALTER TABLE ""TreinosSeries""
                ADD COLUMN IF NOT EXISTS ""Nota"" character varying(200);
            ");

            migrationBuilder.Sql(@"
                ALTER TABLE ""Exercicios""
                ADD COLUMN IF NOT EXISTS ""ProgressaoInversa"" boolean NOT NULL DEFAULT FALSE;
            ");

            // Ativa automaticamente a progressão inversa para exercícios de Graviton já cadastrados
            migrationBuilder.Sql(@"
                UPDATE ""Exercicios""
                SET ""ProgressaoInversa"" = TRUE
                WHERE LOWER(""Nome"") LIKE '%graviton%';
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Nota",
                table: "TreinosSeries");

            migrationBuilder.DropColumn(
                name: "ProgressaoInversa",
                table: "Exercicios");
        }
    }
}
