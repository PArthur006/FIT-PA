using Fitpa.API.Extensions;
using Fitpa.API.Models.DTOs;
using Fitpa.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fitpa.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;

        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [HttpPost("registrar")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> Registrar([FromBody] RegistroDto request, CancellationToken ct)
        {
            var result = await _authService.RegistrarAsync(request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("login")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> Login([FromBody] LoginDto request, CancellationToken ct)
        {
            var result = await _authService.LoginAsync(request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpGet("me")]
        public async Task<IActionResult> ObterPerfil(CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.ObterPerfilAsync(usuarioId, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpPut("tema")]
        public async Task<IActionResult> AtualizarTema([FromBody] AtualizarTemaDto request, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.AtualizarTemaAsync(usuarioId, request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpPut("perfil")]
        public async Task<IActionResult> AtualizarPerfil([FromBody] AtualizarPerfilDto request, CancellationToken ct)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.AtualizarPerfilAsync(usuarioId, request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("esqueci-senha")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> EsqueciSenha([FromBody] EsqueciSenhaDto request, CancellationToken ct)
        {
            var result = await _authService.EsqueciSenhaAsync(request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("redefinir-senha")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> RedefinirSenha([FromBody] RedefinirSenhaDto request, CancellationToken ct)
        {
            var result = await _authService.RedefinirSenhaAsync(request, ct);
            return StatusCode(result.StatusCode, result.Body);
        }

        /*
         * [MFA STANDBY] Endpoints de configuração e ativação TOTP desativados temporariamente.
         * Para reativar no futuro, descomentar aqui, em AuthService e em TokenService.
         *
        [Authorize]
        [HttpPost("mfa/gerar")]
        public async Task<IActionResult> GerarChaveMfa()
        {
            ...
        }

        [Authorize]
        [HttpPost("mfa/ativar")]
        public async Task<IActionResult> AtivarMfa([FromBody] MfaAtivarDto request)
        {
            ...
        }
        */
    }
}
