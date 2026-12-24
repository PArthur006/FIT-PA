namespace Fitpa.API.Services
{
    public interface IAdminAccessService
    {
        bool EhAdminEmail(string? email);
    }

    /*
     * Resolve administradores exclusivamente via configuração (Admin:Emails),
     * sem e-mails pessoais hardcoded no código-fonte.
     * Suporta tanto array (Admin__Emails__0) quanto string separada por vírgula/ponto e vírgula (Admin__Emails).
     */
    public class AdminAccessService : IAdminAccessService
    {
        private readonly HashSet<string> _adminEmails;

        public AdminAccessService(IConfiguration configuration)
        {
            _adminEmails = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            var listaConfig = configuration.GetSection("Admin:Emails").Get<string[]>();
            if (listaConfig != null)
            {
                foreach (var item in listaConfig)
                {
                    AdicionarEmails(item);
                }
            }

            var valorDireto = configuration["Admin:Emails"];
            if (!string.IsNullOrWhiteSpace(valorDireto))
            {
                AdicionarEmails(valorDireto);
            }
        }

        public bool EhAdminEmail(string? email)
        {
            if (string.IsNullOrWhiteSpace(email))
                return false;

            return _adminEmails.Contains(email.Trim());
        }

        private void AdicionarEmails(string? entrada)
        {
            if (string.IsNullOrWhiteSpace(entrada))
                return;

            var partes = entrada.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var parte in partes)
            {
                var limpo = parte.Trim();
                if (!string.IsNullOrWhiteSpace(limpo))
                {
                    _adminEmails.Add(limpo);
                }
            }
        }
    }
}
