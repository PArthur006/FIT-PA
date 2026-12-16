namespace Fitpa.API.Services
{
    /*
     * Envelope padronizado de retorno da camada de domínio (Services -> Controllers).
     */
    public record ServiceResult(int StatusCode, object Body);
}
