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
        public async Task<IActionResult> Registrar([FromBody] RegistroDto request)
        {
            var result = await _authService.RegistrarAsync(request);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("login")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> Login([FromBody] LoginDto request)
        {
            var result = await _authService.LoginAsync(request);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpGet("me")]
        public async Task<IActionResult> ObterPerfil()
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.ObterPerfilAsync(usuarioId);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpPut("tema")]
        public async Task<IActionResult> AtualizarTema([FromBody] AtualizarTemaDto request)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.AtualizarTemaAsync(usuarioId, request);
            return StatusCode(result.StatusCode, result.Body);
        }

        [Authorize]
        [EnableRateLimiting("AuthenticatedUserLimit")]
        [HttpPut("perfil")]
        public async Task<IActionResult> AtualizarPerfil([FromBody] AtualizarPerfilDto request)
        {
            var usuarioId = User.ObterUsuarioId();
            var result = await _authService.AtualizarPerfilAsync(usuarioId, request);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("esqueci-senha")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> EsqueciSenha([FromBody] EsqueciSenhaDto request)
        {
            var result = await _authService.EsqueciSenhaAsync(request);
            return StatusCode(result.StatusCode, result.Body);
        }

        [HttpPost("redefinir-senha")]
        [EnableRateLimiting("AuthLimit")]
        public async Task<IActionResult> RedefinirSenha([FromBody] RedefinirSenhaDto request)
        {
            var result = await _authService.RedefinirSenhaAsync(request);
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
