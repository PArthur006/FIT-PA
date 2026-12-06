using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddCardioSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "TreinosExercicios" ADD COLUMN IF NOT EXISTS "DistanciaKm" numeric NULL;
                ALTER TABLE "TreinosExercicios" ADD COLUMN IF NOT EXISTS "DuracaoMinutos" integer NULL;
                ALTER TABLE "TreinosExercicios" ADD COLUMN IF NOT EXISTS "Nivel" integer NULL;

                ALTER TABLE "RotinasExercicios" ALTER COLUMN "Series" DROP NOT NULL;
                ALTER TABLE "RotinasExercicios" ADD COLUMN IF NOT EXISTS "DistanciaKm" numeric NULL;
                ALTER TABLE "RotinasExercicios" ADD COLUMN IF NOT EXISTS "DuracaoMinutos" integer NULL;
                ALTER TABLE "RotinasExercicios" ADD COLUMN IF NOT EXISTS "Nivel" integer NULL;

                ALTER TABLE "Exercicios" ADD COLUMN IF NOT EXISTS "Tipo" text NOT NULL DEFAULT 'Musculacao';
                UPDATE "Exercicios" SET "Tipo" = 'Musculacao' WHERE "Tipo" IS NULL OR "Tipo" = '';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DistanciaKm",
                table: "TreinosExercicios");

            migrationBuilder.DropColumn(
                name: "DuracaoMinutos",
                table: "TreinosExercicios");

            migrationBuilder.DropColumn(
                name: "Nivel",
                table: "TreinosExercicios");

            migrationBuilder.DropColumn(
                name: "DistanciaKm",
                table: "RotinasExercicios");

            migrationBuilder.DropColumn(
                name: "DuracaoMinutos",
                table: "RotinasExercicios");

            migrationBuilder.DropColumn(
                name: "Nivel",
                table: "RotinasExercicios");

            migrationBuilder.DropColumn(
                name: "Tipo",
                table: "Exercicios");

            migrationBuilder.AlterColumn<int>(
                name: "Series",
                table: "RotinasExercicios",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);
        }
    }
}
