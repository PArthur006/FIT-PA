using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Encodings.Web;

namespace Fitpa.API.Services
{
    public interface IEmailService
    {
        bool EstaConfigurado { get; }
        Task<bool> EnviarRecuperacaoSenhaAsync(string paraEmail, string nomeUsuario, string token, CancellationToken ct = default);
    }

    /*
     * Integração com a API HTTP do Resend (https://resend.com) para envio transacional
     * de e-mails de recuperação de senha sem dependência de SMTP legado.
     */
    public class ResendEmailService : IEmailService
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;
        private readonly ILogger<ResendEmailService> _logger;

        public ResendEmailService(
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration,
            ILogger<ResendEmailService> logger)
        {
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
            _logger = logger;
        }

        public bool EstaConfigurado => !string.IsNullOrWhiteSpace(_configuration["Resend:ApiKey"]);

        public async Task<bool> EnviarRecuperacaoSenhaAsync(
            string paraEmail,
            string nomeUsuario,
            string token,
            CancellationToken ct = default)
        {
            var apiKey = _configuration["Resend:ApiKey"]?.Trim();
            if (string.IsNullOrWhiteSpace(apiKey))
                return false;

            var fromEmail = _configuration["Resend:FromEmail"]?.Trim();
            if (string.IsNullOrWhiteSpace(fromEmail))
                fromEmail = "FIT-PA <onboarding@resend.dev>";

            var frontendUrl = (_configuration["App:FrontendUrl"]?.Trim() ?? "https://fit-pa.vercel.app").TrimEnd('/');
            var link = $"{frontendUrl}/redefinir-senha?token={Uri.EscapeDataString(token)}";
            var nomeSeguro = HtmlEncoder.Default.Encode(string.IsNullOrWhiteSpace(nomeUsuario) ? "Atleta" : nomeUsuario);

            var html = $"""
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0A0A0A; color:#F3F4F6; padding:32px 20px;">
                  <div style="max-width:480px; margin:0 auto; background:#141414; border:1px solid #262626; border-radius:16px; padding:28px;">
                    <h1 style="margin:0 0 8px; font-size:24px; letter-spacing:2px; color:#FFFFFF;">FIT<span style="color:#9D00FF;">PA</span></h1>
                    <p style="margin:0 0 20px; font-size:13px; color:#9CA3AF;">Recuperação de Senha</p>
                    <p style="margin:0 0 16px; font-size:15px; line-height:1.5;">Olá, <strong>{nomeSeguro}</strong>!</p>
                    <p style="margin:0 0 24px; font-size:14px; line-height:1.6; color:#D1D5DB;">
                      Recebemos uma solicitação para redefinir a senha da sua conta no FIT-PA.
                      Clique no botão abaixo para criar uma nova senha (válido por <strong>15 minutos</strong>):
                    </p>
                    <div style="text-align:center; margin:24px 0;">
                      <a href="{link}" style="display:inline-block; background:#9D00FF; color:#FFFFFF; text-decoration:none; font-weight:700; padding:14px 28px; border-radius:12px; font-size:14px;">
                        Redefinir minha senha
                      </a>
                    </div>
                    <p style="margin:20px 0 0; font-size:12px; color:#6B7280; line-height:1.5;">
                      Se você não solicitou essa alteração, pode ignorar este e-mail com segurança.
                    </p>
                  </div>
                </div>
                """;

            try
            {
                var client = _httpClientFactory.CreateClient("Resend");
                using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                request.Content = JsonContent.Create(new
                {
                    from = fromEmail,
                    to = new[] { paraEmail },
                    subject = "FIT-PA — Redefinição de Senha",
                    html
                });

                using var response = await client.SendAsync(request, ct);
                if (!response.IsSuccessStatusCode)
                {
                    var erroBody = await response.Content.ReadAsStringAsync(ct);
                    _logger.LogError("Resend retornou {StatusCode} ao enviar e-mail de recuperação: {Body}",
                        (int)response.StatusCode, erroBody);
                    return false;
                }

                return true;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Erro ao comunicar com a API do Resend.");
                return false;
            }
        }
    }
}
