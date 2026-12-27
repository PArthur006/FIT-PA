using Fitpa.API.Data;
using Fitpa.API.Middleware;
using Fitpa.API.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.IO.Compression;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

/*
 * Telemetria de Erros Técnicos (Sentry)
 * Ativada automaticamente apenas quando 'Sentry:Dsn' estiver configurado no ambiente.
 * Mantém erros técnicos isolados da tabela de Feedbacks humanos.
 */
var sentryDsn = builder.Configuration["Sentry:Dsn"];
if (!string.IsNullOrWhiteSpace(sentryDsn))
{
    builder.WebHost.UseSentry(options =>
    {
        options.Dsn = sentryDsn;
        options.Environment = builder.Environment.EnvironmentName;
        options.TracesSampleRate = 0.2;
        options.SendDefaultPii = false;
    });
}

/*
 * Política de CORS
 * Em Development libera a rede local; em Production restringe ao domínio oficial,
 * previews do próprio projeto (fit-pa-*.vercel.app) e origens extras via configuração.
 */
builder.Services.AddCors(options =>
{
    options.AddPolicy("PermitirFrontEnd", policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.AllowAnyOrigin()
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
        else
        {
            var origensPermitidas = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "https://fit-pa.vercel.app",
                "http://localhost:4200",
                "http://192.168.1.205:4200"
            };

            var origensExtras = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
            if (origensExtras != null)
            {
                foreach (var origem in origensExtras.Where(o => !string.IsNullOrWhiteSpace(o)))
                {
                    origensPermitidas.Add(origem.Trim());
                }
            }

            policy.SetIsOriginAllowed(origin =>
                origensPermitidas.Contains(origin) ||
                (Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
                 uri.Scheme == Uri.UriSchemeHttps &&
                 uri.Host.StartsWith("fit-pa-", StringComparison.OrdinalIgnoreCase) &&
                 uri.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase)))
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
    });
});

/*
 * Rate Limiting
 * - AuthLimit: proteção contra força bruta por IP em rotas públicas de autenticação.
 * - AuthenticatedUserLimit: proteção multi-usuário por UsuarioId em rotas autenticadas e futuras rotas de IA.
 */
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            mensagem = "Muitas tentativas em sequência. Aguarde um minuto e tente novamente.",
            statusCode = StatusCodes.Status429TooManyRequests
        }, cancellationToken);
    };

    options.AddPolicy("AuthLimit", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("AuthenticatedUserLimit", httpContext =>
    {
        var userId = httpContext.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    // Política dedicada às rotas de IA (v2.0): protege cota de tokens por usuário autenticado
    options.AddPolicy("AiLimit", httpContext =>
    {
        var userId = httpContext.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"ai-user:{userId}"
            : $"ai-ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 15,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

/*
 * Compressão HTTP (Brotli + Gzip)
 * Reduz o tamanho dos payloads JSON (catálogo, métricas, histórico) em 70-85% no 4G/5G.
 */
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<BrotliCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});
builder.Services.Configure<GzipCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

/*
 * Tratamento Global de Exceções (IExceptionHandler)
 */
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

/*
 * Forwarded Headers (Proxy Reverso do Render / Nginx)
 * Garante que RemoteIpAddress reflita o IP real do cliente para o Rate Limiting.
 */
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

/*
 * Persistência
 * Configura o contexto do banco com PostgreSQL (Neon / Local) usando SplitQuery por padrão.
 */
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        npgsql => npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery)));

/*
 * Serviços de Domínio / Aplicação (Arquitetura em Camadas)
 */
builder.Services.AddHttpClient("Resend", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddSingleton<IAdminAccessService, AdminAccessService>();
builder.Services.AddScoped<IEmailService, ResendEmailService>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IMetricasService, MetricasService>();
builder.Services.AddScoped<IContextoIaService, ContextoIaService>();
builder.Services.AddScoped<IExportacaoCsvService, ExportacaoCsvService>();
builder.Services.AddScoped<ITreinoService, TreinoService>();
builder.Services.AddScoped<IRotinaService, RotinaService>();
builder.Services.AddScoped<IExercicioService, ExercicioService>();
builder.Services.AddScoped<IPesagemService, PesagemService>();
builder.Services.AddScoped<IMedidaService, MedidaService>();
builder.Services.AddScoped<IFeedbackService, FeedbackService>();
builder.Services.AddScoped<IGamificacaoService, GamificacaoService>();

/*
 * Autenticação JWT (UTF-8 padronizado com TokenService + validação fail-fast no startup)
 */
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException("Configuração inválida: 'Jwt:Key' deve estar definida e ter no mínimo 32 bytes.");
}

if (!builder.Environment.IsDevelopment() && jwtKey.Contains("INSERIR_", StringComparison.OrdinalIgnoreCase))
{
    throw new InvalidOperationException("Configuração insegura: substitua o placeholder de 'Jwt:Key' nas variáveis de ambiente de produção.");
}

var keyBytes = Encoding.UTF8.GetBytes(jwtKey);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(keyBytes),
        ValidateIssuer = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidateAudience = true,
        ValidAudience = builder.Configuration["Jwt:Audience"],
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };
});

/*
 * API MVC + Padronização do envelope de validação (ModelState -> { mensagem, erros, statusCode })
 */
builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var erros = context.ModelState
                .Where(kvp => kvp.Value?.Errors.Count > 0)
                .ToDictionary(
                    kvp => kvp.Key,
                    kvp => kvp.Value!.Errors
                        .Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "Valor inválido." : e.ErrorMessage)
                        .ToArray());

            var primeiraMensagem = erros.Values.SelectMany(v => v).FirstOrDefault()
                ?? "Dados inválidos na requisição.";

            return new BadRequestObjectResult(new
            {
                mensagem = primeiraMensagem,
                erros,
                statusCode = StatusCodes.Status400BadRequest
            });
        };
    });
builder.Services.AddEndpointsApiExplorer();

/*
 * Swagger (Swashbuckle) com suporte a JWT
 */
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Insira o token JWT no campo abaixo."
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

/*
 * Migrations automáticas apenas em Development.
 * Em produção (Render), as migrations são aplicadas via GitHub Actions para não travar o startup esperando o Neon acordar.
 */
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    context.Database.Migrate();
}

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseResponseCompression();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// CORS sempre ativo fora de ifs de ambiente; RateLimiter após Auth para particionar por UsuarioId
app.UseCors("PermitirFrontEnd");

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Health Check leve (liveness) para cron/keep-alive no Render sem encostar no PostgreSQL
app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "Fitpa.API",
    timestampUtc = DateTime.UtcNow
})).AllowAnonymous();

// Health Check completo (readiness) validando conectividade real com o PostgreSQL (Neon)
app.MapGet("/health/ready", async (AppDbContext db, CancellationToken cancellationToken) =>
{
    try
    {
        var conectado = await db.Database.CanConnectAsync(cancellationToken);
        if (conectado)
        {
            return Results.Ok(new
            {
                status = "ready",
                service = "Fitpa.API",
                database = "connected",
                timestampUtc = DateTime.UtcNow
            });
        }
    }
    catch
    {
        // Falha de conexão tratada no retorno 503 abaixo sem vazar credenciais ou stack trace
    }

    return Results.Json(new
    {
        status = "unhealthy",
        service = "Fitpa.API",
        database = "disconnected",
        timestampUtc = DateTime.UtcNow
    }, statusCode: StatusCodes.Status503ServiceUnavailable);
}).AllowAnonymous();

app.MapControllers();

app.Run();
