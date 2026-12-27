using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Fitpa.API.Migrations
{
    /// <inheritdoc />
    public partial class AddGamificacaoEProtetores : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ProtetoresSequencia",
                table: "Usuarios",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "SaldoCreditos",
                table: "Usuarios",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "SemanasProtegidas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UsuarioId = table.Column<int>(type: "integer", nullable: false),
                    AnoSemanaIso = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    CriadoEmUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SemanasProtegidas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SemanasProtegidas_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TransacoesCreditos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UsuarioId = table.Column<int>(type: "integer", nullable: false),
                    Quantidade = table.Column<int>(type: "integer", nullable: false),
                    Tipo = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    ReferenciaUnica = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Descricao = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    CriadoEmUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransacoesCreditos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TransacoesCreditos_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SemanasProtegidas_UsuarioId_AnoSemanaIso",
                table: "SemanasProtegidas",
                columns: new[] { "UsuarioId", "AnoSemanaIso" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TransacoesCreditos_UsuarioId_CriadoEmUtc",
                table: "TransacoesCreditos",
                columns: new[] { "UsuarioId", "CriadoEmUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_TransacoesCreditos_UsuarioId_Tipo_ReferenciaUnica",
                table: "TransacoesCreditos",
                columns: new[] { "UsuarioId", "Tipo", "ReferenciaUnica" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SemanasProtegidas");

            migrationBuilder.DropTable(
                name: "TransacoesCreditos");

            migrationBuilder.DropColumn(
                name: "ProtetoresSequencia",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "SaldoCreditos",
                table: "Usuarios");
        }
    }
}
