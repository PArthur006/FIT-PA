using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Fitpa.API.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Fitpa.API.Tests;

public class AuthServiceTests
{
    [Fact]
    public async Task RegistrarELogin_DeveEmitirJwtERefreshTokenERotacionarComSeguranca()
    {
        await using var db = TestDbFactory.CriarContexto();
        var tokenService = new TokenService(TestDbFactory.CriarConfigJwt());
        var authService = new AuthService(db, tokenService);

        // Registro
        var reg = await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "Arthur Teste",
            Email = "arthur@fitpa.dev",
            Password = "Password123!"
        });
        Assert.Equal(StatusCodes.Status200OK, reg.StatusCode);

        // Duplicidade bloqueada
        var dup = await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "Outro",
            Email = "ARTHUR@fitpa.dev",
            Password = "Password123!"
        });
        Assert.Equal(StatusCodes.Status400BadRequest, dup.StatusCode);

        // Login
        var login = await authService.LoginAsync(new LoginDto
        {
            Username = "arthur@fitpa.dev",
            Password = "Password123!"
        }, "Android Chrome");

        Assert.Equal(StatusCodes.Status200OK, login.StatusCode);
        var loginBody = Assert.IsType<AuthLoginResponseDto>(login.Body);
        Assert.False(string.IsNullOrWhiteSpace(loginBody.Token));
        Assert.False(string.IsNullOrWhiteSpace(loginBody.RefreshToken));

        // Rotação do Refresh Token
        var refresh = await authService.RenovarTokenAsync(new RefreshTokenRequestDto
        {
            RefreshToken = loginBody.RefreshToken
        }, "Android Chrome");

        Assert.Equal(StatusCodes.Status200OK, refresh.StatusCode);
        var refreshBody = Assert.IsType<AuthLoginResponseDto>(refresh.Body);
        Assert.NotEqual(loginBody.RefreshToken, refreshBody.RefreshToken);

        // Reutilização do token antigo (já revogado) deve falhar com 401
        var reuso = await authService.RenovarTokenAsync(new RefreshTokenRequestDto
        {
            RefreshToken = loginBody.RefreshToken
        });
        Assert.Equal(StatusCodes.Status401Unauthorized, reuso.StatusCode);

        // Sessões ativas deve conter exatamente 1 sessão (a nova)
        var usuario = db.Usuarios.Single();
        var sessoes = await authService.ListarSessoesAtivasAsync(usuario.Id);
        Assert.Single(sessoes);

        // Revogar todas encerra a sessão ativa
        await authService.RevogarTodasSessoesAsync(usuario.Id);
        var sessoesPosRevogacao = await authService.ListarSessoesAtivasAsync(usuario.Id);
        Assert.Empty(sessoesPosRevogacao);
    }

    [Fact]
    public async Task LoginComSenhaIncorreta_DeveRetornar401()
    {
        await using var db = TestDbFactory.CriarContexto();
        var authService = new AuthService(db, new TokenService(TestDbFactory.CriarConfigJwt()));

        await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "User",
            Email = "user@fitpa.dev",
            Password = "Password123!"
        });

        var login = await authService.LoginAsync(new LoginDto
        {
            Username = "user@fitpa.dev",
            Password = "WrongPassword"
        });

        Assert.Equal(StatusCodes.Status401Unauthorized, login.StatusCode);
    }
}
