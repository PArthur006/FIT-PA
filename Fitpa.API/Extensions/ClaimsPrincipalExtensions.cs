using System.Security.Claims;

namespace Fitpa.API.Extensions
{
    /*
     * Extensões de ClaimsPrincipal
     * Centraliza a extração segura do ID do usuário autenticado via JWT.
     */
    public static class ClaimsPrincipalExtensions
    {
        public static int ObterUsuarioId(this ClaimsPrincipal user)
        {
            if (user.TentarObterUsuarioId(out var usuarioId))
                return usuarioId;

            throw new UnauthorizedAccessException("Usuário não autenticado ou token inválido.");
        }

        public static bool TentarObterUsuarioId(this ClaimsPrincipal user, out int usuarioId)
        {
            var claim = user.FindFirst(ClaimTypes.NameIdentifier)?.Value
                        ?? user.FindFirst("id")?.Value;

            return int.TryParse(claim, out usuarioId);
        }
    }
}
