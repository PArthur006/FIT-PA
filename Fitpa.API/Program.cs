using Microsoft.EntityFrameworkCore;
using Fitpa.API.Data;
using Microsoft.OpenApi.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

/*
 * Política de CORS
 * Libera o front-end local (incluindo acesso via IP na rede Wi-Fi em dev) para consumir a API.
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
            policy.WithOrigins("http://localhost:4200", "https://fit-pa.vercel.app")
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
    });
});

/*
 * Persistência
 * Configura o contexto do banco com PostgreSQL.
 */
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

/*
 * Autenticação JWT
 * Configura a validação dos tokens usados pela API.
 */
var jwtKey = builder.Configuration["Jwt:Key"];
var keyBytes = Encoding.ASCII.GetBytes(jwtKey!);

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
 * API MVC
 * Registra os controllers e os metadados necessários.
 */
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

/*
 * Swagger (Swashbuckle) com suporte a JWT
 * Expõe a documentação interativa com autenticação via Bearer token.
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
 * Execução do Seeder
 * Popula o banco com dados iniciais caso esteja vazio.
*/
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var context = services.GetRequiredService<AppDbContext>();
        DbSeeder.SeedExercicios(context);
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Ocorreu um erro ao popular o banco de dados: {ex.Message}");
    }
}

/*
 * Interface visual do Swagger
 * Exibe a documentação apenas no ambiente de desenvolvimento.
 */
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}
app.UseCors("PermitirFrontEnd");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();