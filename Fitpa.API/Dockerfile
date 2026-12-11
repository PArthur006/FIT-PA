# Etapa de Build (SDK)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

# Copia o csproj e restaura as dependências
COPY *.csproj ./
RUN dotnet restore

# Copia o resto do código e gera o build final
COPY . ./
RUN dotnet publish -c Release -o out

# Etapa de Execução (Runtime leve e seguro non-root)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/out ./

# A porta padrão do Render
ENV ASPNETCORE_HTTP_PORTS=8080

# Executa o container como usuário não-root (padrão .NET 10)
USER $APP_UID

ENTRYPOINT ["dotnet", "Fitpa.API.dll"]
