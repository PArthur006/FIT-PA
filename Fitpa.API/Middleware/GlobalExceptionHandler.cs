using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Sentry;

namespace Fitpa.API.Middleware
{
    /*
     * Tratamento Global de Exceções (IExceptionHandler)
     * Padroniza respostas de erro inesperadas no envelope { mensagem, statusCode } sem vazar stack traces.
     */
    public class GlobalExceptionHandler : IExceptionHandler
    {
        private readonly ILogger<GlobalExceptionHandler> _logger;

        public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(
            HttpContext httpContext,
            Exception exception,
            CancellationToken cancellationToken)
        {
            var (statusCode, mensagem) = exception switch
            {
                UnauthorizedAccessException => (StatusCodes.Status401Unauthorized, exception.Message),
                KeyNotFoundException => (StatusCodes.Status404NotFound, exception.Message),
                ArgumentException => (StatusCodes.Status400BadRequest, exception.Message),
                DbUpdateException dbEx when dbEx.InnerException is PostgresException pgEx && pgEx.SqlState == PostgresErrorCodes.UniqueViolation
                    => (StatusCodes.Status409Conflict, "Já existe um registro cadastrado com esses dados."),
                DbUpdateException dbEx when dbEx.InnerException is PostgresException pgEx && pgEx.SqlState == PostgresErrorCodes.ForeignKeyViolation
                    => (StatusCodes.Status400BadRequest, "Referência inválida: o item relacionado não existe."),
                OperationCanceledException => (StatusCodes.Status499ClientClosedRequest, "Requisição cancelada pelo cliente."),
                _ => (StatusCodes.Status500InternalServerError, "Ocorreu um erro interno inesperado. Tente novamente em instantes.")
            };

            if (statusCode == StatusCodes.Status500InternalServerError)
            {
                _logger.LogError(exception, "Erro não tratado na requisição {Method} {Path}",
                    httpContext.Request.Method, httpContext.Request.Path);
                SentrySdk.CaptureException(exception);
            }
            else
            {
                _logger.LogWarning("Exceção controlada ({StatusCode}) em {Method} {Path}: {Message}",
                    statusCode, httpContext.Request.Method, httpContext.Request.Path, exception.Message);
            }

            httpContext.Response.StatusCode = statusCode;
            await httpContext.Response.WriteAsJsonAsync(new
            {
                mensagem,
                statusCode
            }, cancellationToken);

            return true;
        }
    }
}
