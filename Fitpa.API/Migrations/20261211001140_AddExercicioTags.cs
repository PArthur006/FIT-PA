using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddExercicioTags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE ""Exercicios""
                ADD COLUMN IF NOT EXISTS ""Tags"" text[] NOT NULL DEFAULT ARRAY[]::text[];
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Tags",
                table: "Exercicios");
        }
    }
}
