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
        // [MFA STANDBY]
        // string CriarTrustToken(string username);
        // bool IsTrustTokenValido(string token, string username);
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

        /*
         * [MFA STANDBY] Trust Token (Dispositivo Confiável 30 dias)
         *
        public string CriarTrustToken(string username)
        {
            var tokenHandler = new JwtSecurityTokenHandler();
            var key = Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!);
            var trustTokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, username),
                    new Claim("TokenType", "MfaTrust")
                }),
                Expires = DateTime.UtcNow.AddDays(30),
                SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256Signature),
                Issuer = _configuration["Jwt:Issuer"],
                Audience = _configuration["Jwt:Audience"]
            };
            return tokenHandler.WriteToken(tokenHandler.CreateToken(trustTokenDescriptor));
        }

        public bool IsTrustTokenValido(string token, string username)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var key = Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!);

                var principal = tokenHandler.ValidateToken(token, new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ValidateIssuer = true,
                    ValidIssuer = _configuration["Jwt:Issuer"],
                    ValidateAudience = true,
                    ValidAudience = _configuration["Jwt:Audience"],
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                }, out _);

                var tokenUsername = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var tokenType = principal.FindFirst("TokenType")?.Value;

                return tokenUsername == username && tokenType == "MfaTrust";
            }
            catch
            {
                return false;
            }
        }
        */
    }
}
