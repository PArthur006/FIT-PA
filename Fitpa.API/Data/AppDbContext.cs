using Fitpa.API.Models;
using Microsoft.EntityFrameworkCore;


namespace Fitpa.API.Data
{
    /*
     * Contexto principal do banco
     * Centraliza o acesso ao Entity Framework para as entidades da aplicação.
     */
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions options) : base(options) { }

        /*
         * Tabela de pesagens
         * Representa o conjunto de registros persistidos no banco.
         */
        public DbSet<Pesagem> Pesagens { get; set; }
        public DbSet<Usuario> Usuarios { get; set; }

        public DbSet<Exercicio> Exercicios { get; set; }
        public DbSet<Rotina> Rotinas { get; set; }
        public DbSet<RotinaExercicio> RotinasExercicios { get; set; }
        public DbSet<Treino> Treinos { get; set; }
        public DbSet<TreinoExercicio> TreinosExercicios { get; set; }
        public DbSet<TreinoSerie> TreinosSeries { get; set; }
        public DbSet<MedidaCorporal> MedidasCorporais { get; set; }
        public DbSet<RefreshToken> RefreshTokens { get; set; }
        public DbSet<Feedback> Feedbacks { get; set; }
        public DbSet<TransacaoCredito> TransacoesCreditos { get; set; }
        public DbSet<SemanaProtegida> SemanasProtegidas { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Usuario>()
                .HasIndex(u => u.Email)
                .IsUnique()
                .HasFilter("\"Email\" IS NOT NULL");

            modelBuilder.Entity<Usuario>()
                .Property(u => u.AvatarTipo)
                .HasMaxLength(20)
                .HasDefaultValue("inicial");

            modelBuilder.Entity<Usuario>()
                .Property(u => u.AvatarValor)
                .HasMaxLength(40)
                .HasDefaultValue("#9333EA");

            modelBuilder.Entity<Pesagem>()
                .Property(p => p.Id)
                .HasColumnName("ID");

            modelBuilder.Entity<Pesagem>()
                .HasIndex(p => new { p.UsuarioId, p.Data })
                .IsUnique();

            modelBuilder.Entity<Treino>()
                .HasIndex(t => new { t.UsuarioId, t.Data });

            modelBuilder.Entity<Treino>()
                .HasIndex(t => new { t.UsuarioId, t.OperationId })
                .IsUnique()
                .HasFilter("\"OperationId\" IS NOT NULL");

            modelBuilder.Entity<Pesagem>()
                .HasIndex(p => new { p.UsuarioId, p.OperationId })
                .IsUnique()
                .HasFilter("\"OperationId\" IS NOT NULL");

            // Configura a relação 1:N (Pesagem -> Usuario)
            modelBuilder.Entity<Pesagem>()
                .HasOne(p => p.Usuario)
                .WithMany(u => u.Pesagens)
                .HasForeignKey(p => p.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade); // Exclui pesagens ao remover usuário

            // Configura a relação 1:N (Treino -> Usuario) para isolamento multi-usuário e integridade referencial
            modelBuilder.Entity<Treino>()
                .HasOne(t => t.Usuario)
                .WithMany(u => u.Treinos)
                .HasForeignKey(t => t.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade); // Exclui treinos (e em cascata exercícios/séries) ao remover usuário


            modelBuilder.Entity<Rotina>()
                .HasMany(r => r.Exercicios)
                .WithMany(e => e.Rotinas)
                .UsingEntity<RotinaExercicio>(
                    j => j.HasOne(re => re.Exercicio)
                        .WithMany()
                        .HasForeignKey(re => re.ExercicioId),
                    j => j.HasOne(re => re.Rotina)
                        .WithMany()
                        .HasForeignKey(re => re.RotinaId),
                    j =>
                    {
                        j.HasKey(re => new { re.RotinaId, re.ExercicioId });
                    });

            modelBuilder.Entity<TreinoExercicio>()
                .HasMany(te => te.Series)
                .WithOne(s => s.TreinoExercicio)
                .HasForeignKey(s => s.TreinoExercicioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Treino>()
                .HasMany(t => t.ExerciciosPraticados)
                .WithOne(te => te.Treino)
                .HasForeignKey(te => te.TreinoId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Exercicio>()
                .HasOne(e => e.Usuario)
                .WithMany()
                .HasForeignKey(e => e.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Exercicio>()
                .Property(e => e.MidiaUrls)
                .HasDefaultValueSql("'{}'::text[]");

            modelBuilder.Entity<Exercicio>()
                .Property(e => e.Instrucoes)
                .HasDefaultValueSql("'{}'::text[]");

            modelBuilder.Entity<MedidaCorporal>()
                .HasIndex(m => new { m.UsuarioId, m.Data });

            modelBuilder.Entity<MedidaCorporal>()
                .HasOne(m => m.Usuario)
                .WithMany()
                .HasForeignKey(m => m.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<RefreshToken>()
                .HasIndex(rt => rt.TokenHash)
                .IsUnique();

            modelBuilder.Entity<RefreshToken>()
                .HasIndex(rt => rt.UsuarioId);

            modelBuilder.Entity<RefreshToken>()
                .HasOne(rt => rt.Usuario)
                .WithMany()
                .HasForeignKey(rt => rt.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Feedback>()
                .HasIndex(f => f.CriadoEmUtc);

            modelBuilder.Entity<Feedback>()
                .HasOne(f => f.Usuario)
                .WithMany()
                .HasForeignKey(f => f.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TransacaoCredito>()
                .HasIndex(t => new { t.UsuarioId, t.Tipo, t.ReferenciaUnica })
                .IsUnique();

            modelBuilder.Entity<TransacaoCredito>()
                .HasIndex(t => new { t.UsuarioId, t.CriadoEmUtc });

            modelBuilder.Entity<TransacaoCredito>()
                .HasOne(t => t.Usuario)
                .WithMany()
                .HasForeignKey(t => t.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SemanaProtegida>()
                .HasIndex(s => new { s.UsuarioId, s.AnoSemanaIso })
                .IsUnique();

            modelBuilder.Entity<SemanaProtegida>()
                .HasOne(s => s.Usuario)
                .WithMany()
                .HasForeignKey(s => s.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}