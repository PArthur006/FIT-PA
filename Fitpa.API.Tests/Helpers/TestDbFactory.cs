using Fitpa.API.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;

namespace Fitpa.API.Tests.Helpers;

public static class TestDbFactory
{
    public static AppDbContext CriarContexto(string? nomeBanco = null)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(nomeBanco ?? Guid.NewGuid().ToString("N"))
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;

        return new AppDbContext(options);
    }

    public static IConfiguration CriarConfigJwt()
    {
        var valores = new Dictionary<string, string?>
        {
            ["Jwt:Key"] = "CHAVE_SECRETA_DE_TESTE_FITPA_COM_MAIS_DE_32_BYTES_2026!",
            ["Jwt:Issuer"] = "FitpaAPI",
            ["Jwt:Audience"] = "FitpaApp"
        };

        return new ConfigurationBuilder()
            .AddInMemoryCollection(valores)
            .Build();
    }
}
