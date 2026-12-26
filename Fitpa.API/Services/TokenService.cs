using Fitpa.API.Models;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace Fitpa.API.Services
{
    public interface ITokenService
    {
        string CriarTokenJwt(Usuario usuario);
        string GerarRefreshTokenRaw();
        string ComputarHashRefreshToken(string rawToken);
    }

    /*
     * Serviço de Geração de Tokens JWT
     * Padronizado em UTF-8 tanto na assinatura quanto na validação (Program.cs).
     */
    public class TokenService : ITokenService
    {
        private readonly IConfiguration _configuration;
        private readonly IAdminAccessService _adminAccess;

        public TokenService(IConfiguration configuration, IAdminAccessService? adminAccess = null)
        {
            _configuration = configuration;
            _adminAccess = adminAccess ?? new AdminAccessService(configuration);
        }

        public string CriarTokenJwt(Usuario usuario)
        {
            var nomeExibicao = string.IsNullOrWhiteSpace(usuario.Nome) ? usuario.Username : usuario.Nome;

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
                new Claim(ClaimTypes.Name, nomeExibicao),
                new Claim("username", usuario.Username)
            };

            if (!string.IsNullOrWhiteSpace(usuario.Email))
            {
                claims.Add(new Claim(ClaimTypes.Email, usuario.Email));
            }

            if (_adminAccess.EhAdminEmail(usuario.Email))
            {
                claims.Add(new Claim(ClaimTypes.Role, "Admin"));
                claims.Add(new Claim("is_admin", "true"));
            }

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256Signature);

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddMinutes(60),
                SigningCredentials = creds,
                Issuer = _configuration["Jwt:Issuer"],
                Audience = _configuration["Jwt:Audience"]
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);

            return tokenHandler.WriteToken(token);
        }

        public string GerarRefreshTokenRaw()
        {
            var bytes = RandomNumberGenerator.GetBytes(48);
            return Base64UrlEncoder.Encode(bytes);
        }

        public string ComputarHashRefreshToken(string rawToken)
        {
            var hash = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
            return Convert.ToHexString(hash).ToLowerInvariant();
        }
    }
}
