# FIT-PA — Plataforma de Gestão de Treinos, Analytics e Evolução Física (`v1.4.0`)

O **FIT-PA** é uma aplicação web *full-stack*, *mobile-first* e instalável como **PWA (Progressive Web App)**, projetada para o planejamento, execução, análise de performance e rastreamento de treinos de musculação, cardio e evolução de peso corporal.

Desenvolvido sob os padrões de engenharia da **Cloud to Code (C2C)**, o projeto alia ergonomia prática para o ambiente real de academia — operação com uma mão (*thumb-friendly*), baixa fadiga visual em **Dark Mode** nativo, rascunho automático offline e zero anúncios — a uma arquitetura relacional segura em nuvem.

---

## Arquitetura e Stack Tecnológico

### Front-end (`fitpa-web`)
- **Framework:** Angular 21 (Zoneless + Standalone Components + Server-Side Rendering / SSR) e TypeScript.
- **Estilização & UX:** Tailwind CSS 3 sob o Design System *Ultra Academia* (`#0A0A0A` Ultra Dark, `#141414` Card, `#9d00ff` Neon Purple, `#00e676` Green e `#ff6b00` Orange), navegação por *Bottom Bar* flutuante e modais com `backdrop-blur`.
- **Gráficos & Analytics:** `Chart.js` com gráficos responsivos em tema escuro (gradiente neon, tooltips interativos e alternância de períodos).
- **PWA:** Service Worker (`@angular/service-worker`), `manifest.webmanifest` em modo `standalone`, ícones Ultra Dark e salvamento automático contínuo de rascunho no `localStorage` (`visibilitychange` + `pagehide`).
- **Hospedagem:** Vercel.

### Back-end (`Fitpa.API`)
- **Runtime & Framework:** C# com **.NET 10** (ASP.NET Core Web API RESTful).
- **ORM & Banco de Dados:** Entity Framework Core 10 + **PostgreSQL** (**Neon Serverless Postgres**), com integridade referencial, índice único filtrado para e-mails, deleções em cascata e aplicação automática de *migrations* no startup.
- **Segurança:**
  - Senhas com hash via **BCrypt** (`BCrypt.Net-Next`).
  - Autenticação stateless via **JWT (JSON Web Tokens)** com Claims de `Nome` e `E-mail` embutidas no payload (e renovação automática de JWT na edição de perfil).
  - **MFA / 2FA via TOTP** (`Otp.NET`), compatível com Google Authenticator e Microsoft Authenticator, com geração de QR Code na interface, fluxo `setupMfaRequired` e *Trust Token* para dispositivos confiáveis.
  - Segredos isolados em desenvolvimento via **.NET User Secrets**.
- **Containerização & Hospedagem:** Docker multi-stage build hospedado no Render.

---

## Módulos Funcionais (`v1.4.0`)

1. **Autenticação Multi-usuário, Recuperação de Senha e Perfil (`/login`, `/registrar`, `/esqueci-senha`, `/redefinir-senha`, `/perfil`)**
   - Cadastro público com Nome, E-mail e Senha (BCrypt) e login unificado por e-mail ou username.
   - Fluxo de recuperação de senha com token temporário de 15 minutos.
   - Edição inline de Nome e E-mail no Perfil com emissão imediata de novo JWT.
   - Ativação self-service de MFA (QR Code + chave Base32) e exibição da versão atual do app (`FIT-PA v1.4.0`).

2. **Home Expansível, Execução de Treinos e Consistência (`/novo-treino` — Home)**
   - **Calendário Expansível (`HomeCalendar`):** faixa de 7 dias (`DOM–SÁB`) no estado fechado e **Calendário de Consistência** completo (estilo GitHub em *Ultra Purple*) ao expandir, com contagem dinâmica das semanas restantes no ano, *streaks* (sequência atual e recorde) e navegação livre entre dias passados e futuros.
   - **Suporte Híbrido Musculação + Cardio:** séries/repetições/carga (`kg`) para Musculação e duração (`min`), distância (`km`) e `nível/velocidade` para Cardio.
   - **Autosave PWA:** rascunho persistido continuamente no `localStorage` para evitar perda de dados ao alternar aplicativos no celular.
   - CRUD completo do treino diário com badges de status (`Treino Pendente` / `Treino Concluído`).

3. **Gestão de Rotinas / Fichas de Treino (`/lista-rotinas`, `/nova-rotina`)**
   - Criação, edição, reordenação e exclusão de fichas híbridas (Musculação + Cardio) com dia da semana opcional.
   - Integração temporal: iniciar uma rotina aplica automaticamente os exercícios à data selecionada no calendário da Home.

4. **Catálogo Central de Exercícios (`/exercicios`)**
   - Busca textual e filtros por agrupamentos musculares carregados dinamicamente do banco (*Single Source of Truth*).
   - **Hub Interativo:** exibe em quais rotinas o exercício já está vinculado e permite adicioná-lo diretamente a qualquer ficha.

5. **Dashboard Temporal de Pesagem (`/pesagem`)**
   - Cards KPI de **Peso Inicial**, **Peso Médio Mensal** e **Peso Atual** (com variação acumulada).
   - Gráfico de linha (`Chart.js`) com alternância **Semanal (7d)**, **Mensal (30d)** e **Trimestral (90d)**.
   - CRUD diário em `kg` (até 2 casas decimais) com validação contra datas futuras/duplicidade e botão **Exportar Histórico de Pesagem (CSV)**.

6. **Analytics de Performance & Exportação CSV (Aba `Analytics` em `/perfil`)**
   - **Progressão de Carga & PR (Personal Record):** seleção de exercício com gráfico temporal da carga máxima levantada por sessão (ignorando séries de aquecimento), KPI de **PR Recorde**, **Último PR** e **Tonagem**.
   - **Tonagem Total por Treino:** evolução do volume total levantado no dia (`Séries × Repetições × CargaKg`).
   - **Exportação de Relatórios CSV** (UTF-8 com BOM, delimitado por `;` para Excel/Sheets):
     - `GET /api/metricas/exportar/pesagem` (`Data;Peso`)
     - `GET /api/metricas/exportar/treinos` (`Data;Exercício;Série;Reps;Peso`)
     - `GET /api/metricas/exportar/prs` (PRs por exercício + Top 5 treinos de maior tonagem)

---

## Estrutura do Repositório

```text
FIT-PA/
├── Fitpa.slnx                  # Solução .NET
├── Fitpa.API/                  # Back-end ASP.NET Core (.NET 10)
│   ├── Controllers/            # Auth, Exercicios, Metricas, Pesagem, Rotinas, Treinos
│   ├── Data/                   # AppDbContext (EF Core + Fluent API)
│   ├── Migrations/             # Histórico de migrations PostgreSQL
│   ├── Models/                 # Entidades de domínio e DTOs (Auth, Metrica, Rotina, Treino)
│   ├── Dockerfile              # Build multi-stage para Render
│   └── Program.cs              # Pipeline HTTP, CORS, JWT, Swagger e Migrations
└── fitpa-web/                  # Front-end Angular 21 (SSR + PWA)
    ├── public/                 # Manifest PWA e ícones Ultra Dark
    └── src/app/
        ├── components/         # HomeCalendar, AnalyticsTreinos, Pesagem
        ├── core/               # Controle centralizado de versão (app-version.ts)
        ├── guards/             # authGuard / guestGuard
        ├── interceptors/       # JWT, retry para cold start do Render e alerta global de rede
        ├── models/             # Contratos TypeScript
        ├── pages/              # Login, Registro, Esqueci/Redefinir Senha, Novo Treino, Rotinas, Catálogo, Perfil
        └── services/           # Consumo HTTP da API REST e download de CSV
```

---

## Como Executar Localmente

### Pré-requisitos
- **.NET SDK 10.0+**
- **Node.js 20+** e **npm**
- Instância **PostgreSQL** (local ou Neon)

### 1. Configurar e Rodar o Back-end (`Fitpa.API`)

Configure os segredos de desenvolvimento via `.NET User Secrets`:

```bash
cd Fitpa.API

dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=fitpa_db;Username=postgres;Password=SUA_SENHA"
dotnet user-secrets set "Jwt:Key" "SUA_CHAVE_SECRETA_COM_NO_MINIMO_32_CARACTERES"
```

Aplique as migrations e inicie a API:

```bash
dotnet ef database update
dotnet run
```
> A API fica disponível em `http://0.0.0.0:5142` (com Swagger em `/swagger` em ambiente `Development`).

### 2. Configurar e Rodar o Front-end (`fitpa-web`)

```bash
cd fitpa-web
npm install
npm start
```
> O servidor sobe em `http://0.0.0.0:4200`, permitindo acesso tanto no desktop (`http://localhost:4200`) quanto no celular via IP da rede Wi-Fi.

---

## Próximos Passos (Roadmap)

- [ ] **Envio real de e-mails (SMTP / Resend):** substituir a simulação de link na recuperação de senha por disparo transacional real.
- [ ] **Exercícios Customizados:** permitir que cada usuário cadastre movimentos próprios pela interface do Catálogo.
- [ ] **Onboarding guiado de MFA:** redirecionamento opcional pós-login usando a flag `setupMfaRequired` já exposta pela API.
