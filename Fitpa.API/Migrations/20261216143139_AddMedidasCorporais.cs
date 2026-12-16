using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddMedidasCorporais : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "MedidasCorporais",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UsuarioId = table.Column<int>(type: "integer", nullable: false),
                    Data = table.Column<DateOnly>(type: "date", nullable: false),
                    AlturaCm = table.Column<decimal>(type: "numeric", nullable: true),
                    CinturaCm = table.Column<decimal>(type: "numeric", nullable: true),
                    AbdomenCm = table.Column<decimal>(type: "numeric", nullable: true),
                    ToraxCm = table.Column<decimal>(type: "numeric", nullable: true),
                    BracoDireitoCm = table.Column<decimal>(type: "numeric", nullable: true),
                    BracoEsquerdoCm = table.Column<decimal>(type: "numeric", nullable: true),
                    CoxaDireitaCm = table.Column<decimal>(type: "numeric", nullable: true),
                    CoxaEsquerdaCm = table.Column<decimal>(type: "numeric", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MedidasCorporais", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MedidasCorporais_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MedidasCorporais_UsuarioId_Data",
                table: "MedidasCorporais",
                columns: new[] { "UsuarioId", "Data" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MedidasCorporais");
        }
    }
}
