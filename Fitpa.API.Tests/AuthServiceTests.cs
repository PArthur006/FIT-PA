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

    [Fact]
    public async Task Logout_EsqueciSenhaSeguroEmProducao_E_LgpdExportacaoEExclusao()
    {
        await using var db = TestDbFactory.CriarContexto();
        var tokenService = new TokenService(TestDbFactory.CriarConfigJwt());
        var authService = new AuthService(db, tokenService);

        await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "LGPD User",
            Email = "lgpd@fitpa.dev",
            Password = "Password123!"
        });

        var loginRes = await authService.LoginAsync(new LoginDto
        {
            Username = "lgpd@fitpa.dev",
            Password = "Password123!"
        }, "Mobile PWA");
        var loginBody = Assert.IsType<AuthLoginResponseDto>(loginRes.Body);
        var usuario = db.Usuarios.Single();

        // Logout revoga o refresh token atual no banco
        var logoutRes = await authService.LogoutAsync(usuario.Id, new LogoutRequestDto
        {
            RefreshToken = loginBody.RefreshToken
        });
        Assert.Equal(StatusCodes.Status200OK, logoutRes.StatusCode);
        Assert.Empty(await authService.ListarSessoesAtivasAsync(usuario.Id));

        // EsqueciSenha sem ambiente Development NÃO deve expor o token no corpo
        var esqueciRes = await authService.EsqueciSenhaAsync(new EsqueciSenhaDto { Email = "lgpd@fitpa.dev" });
        Assert.Equal(StatusCodes.Status200OK, esqueciRes.StatusCode);
        Assert.IsType<MensagemResponseDto>(esqueciRes.Body);

        // Exportação LGPD retorna JSON válido com os dados da conta
        var backupBytes = await authService.ExportarDadosLgpdAsync(usuario.Id);
        Assert.NotNull(backupBytes);
        var json = System.Text.Encoding.UTF8.GetString(backupBytes!);
        Assert.Contains("lgpd@fitpa.dev", json);
        Assert.Contains("LGPD", json);

        // Exclusão de conta com senha incorreta retorna 401
        var exErrada = await authService.ExcluirContaAsync(usuario.Id, new ExcluirContaDto { SenhaAtual = "Errada" });
        Assert.Equal(StatusCodes.Status401Unauthorized, exErrada.StatusCode);

        // Exclusão de conta com senha correta remove o usuário
        var exOk = await authService.ExcluirContaAsync(usuario.Id, new ExcluirContaDto { SenhaAtual = "Password123!" });
        Assert.Equal(StatusCodes.Status200OK, exOk.StatusCode);
        Assert.Empty(db.Usuarios.ToList());
    }

    [Fact]
    public async Task AtualizarPerfil_ComCamposOpcionaisEAvatarValidos_DevePersistirERetornarNoPerfilEBackup()
    {
        await using var db = TestDbFactory.CriarContexto();
        var authService = new AuthService(db, new TokenService(TestDbFactory.CriarConfigJwt()));

        await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "Maria Fit",
            Email = "maria@fitpa.dev",
            Password = "Password123!"
        });
        var usuario = db.Usuarios.Single();

        // 1. Atualiza com inicial + cor válida + dataNascimento + sexo
        var resInicial = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Maria Silva",
            Email = "maria@fitpa.dev",
            DataNascimento = new DateOnly(1995, 6, 15),
            Sexo = "Feminino",
            AvatarTipo = "inicial",
            AvatarValor = "#047857"
        });
        Assert.Equal(StatusCodes.Status200OK, resInicial.StatusCode);
        var bodyInicial = Assert.IsType<AtualizarPerfilResponseDto>(resInicial.Body);
        Assert.Equal(new DateOnly(1995, 6, 15), bodyInicial.DataNascimento);
        Assert.Equal("Feminino", bodyInicial.Sexo);
        Assert.Equal("inicial", bodyInicial.AvatarTipo);
        Assert.Equal("#047857", bodyInicial.AvatarValor);

        // 2. Atualiza para ícone pré-definido
        var resIcone = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Maria Silva",
            Email = "maria@fitpa.dev",
            DataNascimento = new DateOnly(1995, 6, 15),
            Sexo = "PrefiroNaoInformar",
            AvatarTipo = "icone",
            AvatarValor = "foguete"
        });
        Assert.Equal(StatusCodes.Status200OK, resIcone.StatusCode);

        // Verifica GET /me
        var perfilRes = await authService.ObterPerfilAsync(usuario.Id);
        Assert.Equal(StatusCodes.Status200OK, perfilRes.StatusCode);
        var perfil = Assert.IsType<PerfilResponseDto>(perfilRes.Body);
        Assert.Equal(new DateOnly(1995, 6, 15), perfil.DataNascimento);
        Assert.Equal("PrefiroNaoInformar", perfil.Sexo);
        Assert.Equal("icone", perfil.AvatarTipo);
        Assert.Equal("foguete", perfil.AvatarValor);

        // Verifica inclusão no backup de portabilidade
        var backupBytes = await authService.ExportarDadosLgpdAsync(usuario.Id);
        Assert.NotNull(backupBytes);
        var json = System.Text.Encoding.UTF8.GetString(backupBytes!);
        Assert.Contains("1995-06-15", json);
        Assert.Contains("PrefiroNaoInformar", json);
        Assert.Contains("foguete", json);
    }

    [Fact]
    public async Task AtualizarPerfil_ComValoresInvalidos_DeveRejeitarCom400()
    {
        await using var db = TestDbFactory.CriarContexto();
        var authService = new AuthService(db, new TokenService(TestDbFactory.CriarConfigJwt()));

        await authService.RegistrarAsync(new RegistroDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            Password = "Password123!"
        });
        var usuario = db.Usuarios.Single();

        // Data futura
        var resFutura = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            DataNascimento = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5))
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resFutura.StatusCode);

        // Data anterior a 1920
        var resAntiga = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            DataNascimento = new DateOnly(1919, 12, 31)
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resAntiga.StatusCode);

        // Sexo inválido
        var resSexo = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            Sexo = "Invalido"
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resSexo.StatusCode);

        // AvatarTipo inválido
        var resTipo = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            AvatarTipo = "foto_base64",
            AvatarValor = "data:image/png;base64,..."
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resTipo.StatusCode);

        // Cor fora da paleta
        var resCor = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            AvatarTipo = "inicial",
            AvatarValor = "#000000"
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resCor.StatusCode);

        // Ícone fora da lista
        var resIcone = await authService.AtualizarPerfilAsync(usuario.Id, new AtualizarPerfilDto
        {
            Nome = "Carlos Teste",
            Email = "carlos@fitpa.dev",
            AvatarTipo = "icone",
            AvatarValor = "inexistente"
        });
        Assert.Equal(StatusCodes.Status400BadRequest, resIcone.StatusCode);
    }
}
