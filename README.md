# FIT-PA — Plataforma de Gestão de Treinos, Analytics e Evolução Física (`v1.9.9`)

![FIT-PA CI](https://github.com/PArthur006/FIT-PA/actions/workflows/ci.yml/badge.svg)

O **FIT-PA** é uma aplicação web *full-stack*, *mobile-first* e instalável como **PWA (Progressive Web App)**, projetada para o planejamento, execução, análise avançada de performance e rastreamento de musculação, cardio, peso corporal e perimetria.

Desenvolvido sob os padrões comerciais de engenharia de software da **Cloud to Code (C2C)**, o projeto combina ergonomia real para o ambiente de academia — operação *thumb-friendly*, Light/Dark/Sistema sincronizado em nuvem, gestos nativos com Pointer Events, cronômetro automático e fila offline — com uma API REST em camadas, segura, testada e pronta para o **Assistente de IA (`v2.0`)**.

---

## Arquitetura do Sistema

```mermaid
flowchart LR
    PWA["FIT-PA Web (PWA + SSR)\nAngular 21 Zoneless · Tailwind · Chart.js\nVercel"] -->|HTTPS + JWT + Refresh Token| API["Fitpa.API (.NET 10)\nServices · Rate Limiter · SplitQuery\nDocker Non-Root · Render"]
    API -->|EF Core 10 + Npgsql| DB[("Neon Serverless\nPostgreSQL")]
    CI["GitHub Actions CI\ndotnet test (xUnit) + ng test (Vitest) + ng build"] -.->|Qualidade contínua| API
    CI -.->|Qualidade contínua| PWA
```

### Stack Tecnológico

#### Front-end (`fitpa-web`)
- **Framework:** Angular 21 (Zoneless, Standalone Components, Lazy Loading via `loadComponent`, SSR) e TypeScript estrito (`0` ocorrências de `any`).
- **Estilização & UX:** Tailwind CSS 3 sob o Design System *Ultra Academia* com suporte completo a **Light Mode, Dark Mode e Tema do Sistema** sincronizado no perfil (`ThemeService`), animações GPU-accelerated e gestos nativos com **Pointer Events API** (swipe-to-delete com desfazer + navegação lateral entre abas).
- **Gráficos & Analytics:** `Chart.js` com *tree-shaking* (`LineController` + `BarController`), totalmente reativo ao Light/Dark Mode.
- **PWA & Offline-First:** `@angular/service-worker` com atualização automática (`SwUpdate`), cache de catálogo (`dataGroups` em `ngsw-config.json`), autosave de rascunho (`TreinoDraftService`) e **Fila de Sincronização Offline (`OfflineSyncService`)** para salvar treinos sem sinal.
- **Compartilhamento Social:** geração de **Workout Summary Card** em PNG via HTML5 Canvas API + Web Share API.

#### Back-end (`Fitpa.API`)
- **Runtime & Framework:** C# com **.NET 10** (ASP.NET Core Web API) em arquitetura em camadas (`Controllers` enxutos → `Services/` de domínio → `AppDbContext`).
- **Banco de Dados & ORM:** Entity Framework Core 10 + **Neon Serverless PostgreSQL** com `QuerySplittingBehavior.SplitQuery`, índices compostos, integridade referencial multi-usuário (`FK` em cascata), transações explícitas e aplicação automática de *migrations*.
- **Segurança & Governança:**
  - Senhas com **BCrypt** (`BCrypt.Net-Next`).
  - **Access Token JWT curto (60 min)** padronizado em UTF-8 (validação *fail-fast* no startup) + **Refresh Token rotativo** com hash SHA-256 e gestão de **Sessões Ativas** por dispositivo.
  - **Rate Limiting nativo (.NET 10)** com `UseForwardedHeaders` para proxy reverso (Render): `AuthLimit` (10 req/min por IP), `AuthenticatedUserLimit` (120 req/min por `UsuarioId`) e `AiLimit` (15 req/min por `UsuarioId`).
  - **Global Exception Handler** (`IExceptionHandler`) + envelope padronizado `{ mensagem, erros, statusCode }` (incluindo `409 Conflict` para violações de unicidade).
  - **Health Checks:** `/health` (liveness) e `/health/ready` (readiness validando `CanConnectAsync` no Neon).
  - *Nota:* o módulo de **MFA / 2FA (TOTP)** está estruturado em *standby* no código para ativação futura.
- **Containerização:** Docker multi-stage build rodando com `USER $APP_UID` (non-root) no Render.

---

## Módulos Funcionais (`v1.9.9`)

1. **Autenticação, Refresh Token & Perfil (`/login`, `/registrar`, `/perfil`)**
   - Cadastro público, login por e-mail/usuário, edição inline de perfil com renovação de JWT, seleção de tema (**Sistema / Escuro / Claro**) e gerenciamento de **Sessões Ativas** (revogar dispositivo individual ou encerrar todas).
2. **Home Expansível, Execução Inteligente e Consistência (`/novo-treino`)**
   - **HomeCalendar:** faixa semanal (`DOM–SÁB`) expansível para o Calendário de Consistência anual em *Ultra Purple* com contagem dinâmica de semanas restantes e *streaks*.
   - **Execução Musculação + Cardio:** check de série concluída com **disparo automático do cronômetro de descanso**, tipos de série (`Trabalho`, `Aquecimento`, `DropSet`, `Falha`), **RPE**, **1RM Estimado (Epley)**, **Notas de Execução por série** (`"banco no furo 3"`), histórico da última carga e **Calculadora de Anilhas** visual.
   - **Substituição por Similares:** sugestão de exercícios alternativos com mesmo tipo e interseção `>= 3 tags` em comum.
   - **Detecção Automática de Novo PR + Share Card:** badges `↑ +2,5kg` em tempo real, modal celebrando recordes batidos ao salvar (respeitando `ProgressaoInversa`) e geração de card PNG compartilhável.
   - **Resiliência Offline:** autosave contínuo de rascunho + fila offline automática (`OfflineSyncService`).
3. **Gestão de Rotinas (`/lista-rotinas`, `/nova-rotina`)**
   - CRUD transacional de fichas híbridas (Musculação + Cardio) com dia da semana e integração temporal direta com a data selecionada na Home.
4. **Catálogo Central & Exercícios Customizados (`/exercicios`)**
   - Catálogo global dinâmico + **criação, edição e exclusão de exercícios próprios por usuário** (com suporte a `Tipo`, `ProgressaoInversa` e `Tags`), além de vínculo direto às rotinas.
5. **Evolução Corporal: Peso & Perimetria (`/pesagem`)**
   - **Peso (kg):** KPIs (*Peso Inicial*, *Médio Mensal*, *Atual*), gráfico temporal `Chart.js` (`7d` / `30d` / `90d`) e exportação CSV.
   - **Medidas (cm):** registro de altura, cintura, abdômen, tórax, braços e coxas com cálculo automático da **Relação Cintura/Altura (RCA)**.
6. **Analytics Avançado & Exportação CSV (Aba `Analytics` em `/perfil`)**
   - **Progressão por Exercício:** alternância dinâmica no Eixo Y para **Musculação** (*Peso/PR* vs *Tonagem*, com **Progressão Inversa `MIN`** para Graviton + **1RM Estimado**) e **Cardio** (*Distância km* vs *Nível/Velocidade*).
   - **Tonagem Total por Treino** e **Mapa de Volume Semanal por Grupo Muscular** (séries válidas excluindo aquecimento vs faixa alvo `10–20 séries`).
   - **Exportação CSV** (UTF-8 BOM, delimitado por `;`): Pesagem, Histórico de Treinos e PRs/Top 5 Tonagem.
   - **Contrato de Contexto IA (`GET /api/Metricas/contexto-ia`):** payload enxuto preparado para o Assistente de IA da `v2.0`.

---

## Estrutura do Repositório

```text
FIT-PA/
├── .github/workflows/ci.yml    # Pipeline CI (xUnit + Vitest + Release/SSR Builds)
├── Fitpa.slnx                  # Solução .NET (API + Tests)
├── Fitpa.API/                  # Back-end ASP.NET Core (.NET 10)
│   ├── Controllers/            # Auth, Exercicios, Medidas, Metricas, Pesagem, Rotinas, Treinos
│   ├── Data/                   # AppDbContext (EF Core + Fluent API)
│   ├── Extensions/             # ClaimsPrincipalExtensions
│   ├── Middleware/             # GlobalExceptionHandler (IExceptionHandler)
│   ├── Migrations/             # Histórico de migrations PostgreSQL
│   ├── Models/                 # Entidades de domínio e Models/DTOs tipados
│   ├── Services/               # Camada de domínio (Auth, Token, Treino, Rotina, Exercicio, Pesagem, Medida, Metricas)
│   ├── Dockerfile              # Build multi-stage non-root
│   └── Program.cs              # ForwardedHeaders, CORS, RateLimiter, JWT, SplitQuery e Health Checks
├── Fitpa.API.Tests/            # Suíte de testes unitários e isolamento multi-usuário (xUnit + EF InMemory)
└── fitpa-web/                  # Front-end Angular 21 (Zoneless + SSR + PWA)
    ├── public/                 # Manifest PWA e ícones Ultra Dark
    └── src/app/
        ├── animations/         # Transições direcionais de rota
        ├── components/         # HomeCalendar, AnalyticsTreinos, RestTimer, PlateCalculator, MedidasCorporais, Modais
        ├── core/               # Versão centralizada (app-version.ts) e cálculos (fitness-math.ts)
        ├── directives/         # SwipeToDelete e TabSwipeNav (Pointer Events nativos)
        ├── guards/             # authGuard / guestGuard (validação exp + refresh)
        ├── interceptors/       # JWT, refresh token silencioso com fila, retry cold-start e alerta global (429/5xx)
        ├── pages/              # Login, Registro, Recuperação, Novo Treino, Rotinas, Catálogo, Pesagem, Perfil
        └── services/           # HTTP REST, Theme, PwaUpdate, TreinoDraft, OfflineSync, WorkoutShareCard
```

---

## Como Executar Localmente & Rodar Testes

### Pré-requisitos
- **.NET SDK 10.0+**
- **Node.js 22+** e **npm**
- Instância **PostgreSQL** (local ou Neon)

### 1. Back-end (`Fitpa.API`)

```bash
cd Fitpa.API
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=fitpa_db;Username=postgres;Password=SUA_SENHA"
dotnet user-secrets set "Jwt:Key" "SUA_CHAVE_SECRETA_COM_NO_MINIMO_32_CARACTERES"
dotnet ef database update
dotnet run
```

**Testes xUnit (da raiz do repositório):**
```bash
dotnet test Fitpa.API.Tests/Fitpa.API.Tests.csproj
```

### 2. Front-end (`fitpa-web`)

```bash
cd fitpa-web
npm install
npm start
```

**Testes Vitest & Build de Produção:**
```bash
npm test -- --watch=false
npm run build
```

---

## Convenção de Branching & Versionamento
- `main`: código estável em produção (deploy contínuo na Vercel e Render).
- Branches versionais (`v1.2-*`, `v1.4-*`, `v1.6-*`, `v1.8-*`, `v1.9-*`): consolidam o escopo de cada release.
- Sub-branches semânticas em inglês (`feat/...`, `fix/...`, `refactor/...`, `test/...`, `chore/...`) com commits versionados (ex.: `feat(v1.9.4): ...`).

---

## Próxima Grande Versão — `v2.0` (Assistente de IA)
- [ ] **FIT-PA AI Coach:** integração com LLM via *Function Calling* consumindo `IMetricasService.ObterContextoIaAsync`, `IRotinaService` e `ITreinoService` (montagem inteligente de fichas, análise de estagnação/volume semanal e recomendação de progressão de cargas).
- [ ] **Envio transacional real de e-mails (Resend / SMTP)** na recuperação de senha e reativação opcional do **MFA (TOTP)**.
