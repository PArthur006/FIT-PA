# FIT-PA — Plataforma de Gestão de Treinos, Analytics e Evolução Física (`v2.0.2`)

![FIT-PA CI](https://github.com/PArthur006/FIT-PA/actions/workflows/ci.yml/badge.svg)

O **FIT-PA** é uma aplicação web _full-stack_, _mobile-first_ e instalável como **PWA (Progressive Web App)**, projetada para o planejamento, execução, análise avançada de performance e rastreamento de musculação, isometria, cardio, peso corporal e perimetria.

Desenvolvido sob os padrões comerciais de engenharia de software da **Cloud to Code (C2C)**, o projeto combina ergonomia real para o ambiente de academia, operação _thumb-friendly_, Light/Dark/Sistema sincronizado em nuvem, gestos nativos com Pointer Events, cache SWR (`0ms`), cronômetro automático e fila offline, com uma API REST em camadas, segura, observável via Sentry e pronta para o **Smart Coach com IA**.

---

## Arquitetura do Sistema

```mermaid
flowchart LR
    PWA["FIT-PA Web (PWA + SSR)\nAngular 21 Zoneless · Tailwind · Chart.js\nSWR Cache · View Transitions · Sentry Lazy\nVercel"] -->|HTTPS + JWT + Refresh Token| API["Fitpa.API (.NET 10)\nServices · Rate Limiter · AsSingleQuery/SplitQuery\nResend · Sentry · Docker Non-Root · Render"]
    API -->|EF Core 10 + Npgsql| DB[("Neon Serverless\nPostgreSQL")]
    CI["GitHub Actions CI/CD\nxUnit + Vitest + SSR Build + EF Migrations"] -.->|Deploy contínuo| API
    CI -.->|Qualidade contínua| PWA
```

### Stack Tecnológico

#### Front-end (`fitpa-web`)

- **Framework:** Angular 21 (Zoneless, Standalone Components, Lazy Loading via `loadComponent`, SSR) e TypeScript estrito (`0` ocorrências de `any`).
- **Estilização & UX:** Tailwind CSS 3 sob o Design System _Ultra Academia_ com suporte completo a **Light Mode, Dark Mode e Tema do Sistema** sincronizado no perfil (`ThemeService`), transições nativas via **CSS View Transitions API** (`withViewTransitions()`), gestos com **Pointer Events API** e diretiva `DecimalInputDirective` (`inputmode="decimal"`, aceitando `,` e `.` no mobile).
- **Performance & Cold Start:** cache local **Stale-While-Revalidate (`comCacheSwr`)** isolado por `usuarioId` (com limpeza total no logout), cache em memória com `shareReplay(1)` no catálogo, detector de Cold Start (`ColdStartService` + `coldStartInterceptor`) com banner acima de 3s e _Skeleton Loaders_ em todas as telas.
- **PWA & Offline-First:** `@angular/service-worker` com `registerImmediately`, headers `no-cache` na Vercel (`vercel.json`), tela de atualização inteligente com cooldown de 12h (`PwaUpdateService`), autosave de rascunho (`TreinoDraftService`) e **Fila de Sincronização Offline (`OfflineSyncService`)**.
- **Observabilidade:** `SentryErrorHandler` com carregamento _lazy_ de `@sentry/browser` (0 bytes no bundle inicial), isolado do módulo de Feedbacks humanos.

#### Back-end (`Fitpa.API`)

- **Runtime & Framework:** C# com **.NET 10** (ASP.NET Core Web API) em arquitetura em camadas (`Controllers` enxutos → `Services/` de domínio desacoplados, incluindo `ContextoIaService`, `ExportacaoCsvService`, `FeedbackService`, `AdminAccessService` e `ResendEmailService`).
- **Banco de Dados & ORM:** Entity Framework Core 10 + **Neon Serverless PostgreSQL** com `SplitQuery` global + `.AsSingleQuery()` nas leituras simples, agregação `GROUP BY` direta no SQL para detecção de PRs, índices compostos, FKs em cascata e migrations aplicadas via **GitHub Actions** no push para `main`.
- **Segurança, LGPD & Governança:**
  - Senhas com **BCrypt**, **Access Token JWT (60 min)** + **Refresh Token rotativo** com hash SHA-256, `POST /api/Auth/logout` com revogação real e gestão de **Sessões Ativas**.
  - Recuperação de senha com envio real via **Resend** (token nunca exposto em Produção).
  - Administradores configurados exclusivamente via `Admin:Emails` (`IConfiguration`) + claim/flag `isAdmin`.
  - **Conformidade LGPD:** exportação completa de backup pessoal em JSON (`GET /api/Auth/exportar-dados`) e exclusão permanente de conta com confirmação de senha (`DELETE /api/Auth/conta`).
  - **Rate Limiting nativo (.NET 10)** (`AuthLimit`, `AuthenticatedUserLimit`, `AiLimit`), `GlobalExceptionHandler` integrado ao **Sentry.AspNetCore** e Health Checks anônimos (`/health` leve em memória para keep-alive e `/health/ready`).
- **Containerização:** Docker multi-stage build rodando com `USER $APP_UID` (non-root) no Render.

---

## Módulos Funcionais (`v2.0.2`)

1. **Autenticação, Perfil, LGPD & Feedbacks (`/login`, `/registrar`, `/perfil`)**
   - Cadastro público, login, recuperação via Resend, edição inline de perfil, tema (**Sistema / Escuro / Claro**), **Meta Semanal (1x–7x)**, **Sessões Ativas**, **Backup JSON + Excluir Conta (LGPD)** e módulo de **Feedbacks (`Erro` / `Melhoria` / `Elogio`)** com painel administrativo exclusivo (exclusão com *Desfazer*).
2. **Home Expansível, Execução Inteligente e Consistência (`/novo-treino`)**
   - **HomeCalendar + Streak Protection:** faixa semanal (`DOM–SÁB`) expansível com barra de **Meta Semanal** e escudo de semanas consecutivas (dias de descanso não quebram o streak).
   - **Musculação + Isometria + Cardio:** suporte a séries×kg, **Isometria (séries×segundos com `IsometricTimerComponent` integrado — modo Meta com 3s de preparo e modo Livre)** e Cardio (`Min`/`Km`/`Nível`).
   - **Agilidade na Academia:** herança automática de carga/reps ao adicionar série, botão **"Repetir S1"**, **"Preencher última carga"**, **"Copiar Último Treino"**, **Calculadora de Anilhas**, notas por série, RPE, 1RM Epley, substituição por similares (`>= 3 tags`) e descarte de rascunho com confirmação.
   - **Duração Total vs Descanso:** mede a duração da sessão separada do tempo acumulado no `RestTimerComponent`, com proteção automática para treinos esquecidos abertos (`> 45 min` inativo ou `> 3h`).
   - **Detecção de PR + Share Card PNG:** lista vertical com quebra de linha dinâmica para múltiplos PRs.
3. **Gestão de Rotinas & Onboarding (`/lista-rotinas`, `/nova-rotina`)**
   - CRUD transacional de fichas híbridas, **Templates Prontos em 1 clique (PPL, Upper/Lower e Full Body A/B)** montados a partir do catálogo real e botão **Duplicar Rotina**.
4. **Catálogo Central & Exercícios Customizados (`/exercicios`)**
   - Catálogo global + criação/edição/exclusão de exercícios próprios (`Musculacao`, `Isometria`, `Cardio`), `ProgressaoInversa` e `Tags`.
5. **Evolução Corporal: Peso & Perimetria (`/pesagem`)**
   - KPIs de peso, gráfico `Chart.js` (`7d`/`30d`/`90d`), exportação CSV e medidas corporais com **Relação Cintura/Altura (RCA)**.
6. **Analytics Avançado & Exportação CSV (Aba `Analytics` em `/perfil`)**
   - **Seletor Categorizado de Exercícios** em modal bottom-sheet com busca e filtros por grupo muscular, gráficos dinâmicos para Força/Graviton/Cardio, Tonagem Total, Volume Semanal por Grupo e exportação CSV.
   - **Contrato de Contexto IA (`GET /api/Metricas/contexto-ia`):** via `ContextoIaService` dedicado.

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
dotnet user-secrets set "Admin:Emails" "seu@email.com"
dotnet run
```

**Testes xUnit (da raiz do repositório):**

```bash
dotnet test Fitpa.API.Tests/Fitpa.API.Tests.csproj -c Release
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
