using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class FixProgressaoInversaNotNull : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                UPDATE ""Exercicios""
                SET ""ProgressaoInversa"" = FALSE
                WHERE ""ProgressaoInversa"" IS NULL;

                ALTER TABLE ""Exercicios""
                ALTER COLUMN ""ProgressaoInversa"" SET DEFAULT FALSE;

                ALTER TABLE ""Exercicios""
                ALTER COLUMN ""ProgressaoInversa"" SET NOT NULL;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
