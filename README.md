# FIT-PA — Plataforma de Gestão de Treinos e Evolução Física

O **FIT-PA** é uma aplicação web *full-stack*, *mobile-first* e instalável como **PWA (Progressive Web App)**, projetada para o planejamento, execução e rastreamento de rotinas de musculação, exercícios cardiovasculares e evolução de peso corporal.

Desenvolvido sob os padrões de engenharia da **Cloud to Code (C2C)**, o projeto alia ergonomia prática para o ambiente real de academia — operação com uma mão (*thumb-friendly*), baixa fadiga visual em **Dark Mode** nativo e zero anúncios — a uma arquitetura relacional segura em nuvem.

---

## Arquitetura e Stack Tecnológico

### Front-end (`fitpa-web`)
- **Framework:** Angular 21 (Zoneless + Standalone Components + Server-Side Rendering / SSR) e TypeScript.
- **Estilização & UX:** Tailwind CSS 3 sob o Design System *Ultra Neon* (`#0A0A0A` Ultra Dark, `#141414` Card, `#9d00ff` Neon Purple, `#00e676` Green e `#ff6b00` Orange), navegação por *Bottom Bar* flutuante e modais com `backdrop-blur`.
- **PWA:** Service Worker (`@angular/service-worker`) e `manifest.webmanifest` configurados em modo `standalone` para execução em tela cheia no Android e iOS.
- **Hospedagem:** Vercel.

### Back-end (`Fitpa.API`)
- **Runtime & Framework:** C# com **.NET 10** (ASP.NET Core Web API RESTful).
- **ORM & Banco de Dados:** Entity Framework Core 10 + **PostgreSQL** (hospedado em **Neon Serverless Postgres**), com integridade referencial, deleções em cascata e aplicação automática de *migrations* no startup.
- **Segurança:**
  - Senhas com hash via **BCrypt** (`BCrypt.Net-Next`).
  - Autenticação stateless via **JWT (JSON Web Tokens)**.
  - **MFA / 2FA via TOTP** (`Otp.NET`), compatível com Google Authenticator e Microsoft Authenticator, incluindo geração de QR Code direto na interface e *Trust Token* para dispositivos confiáveis.
  - Segredos e strings de conexão isolados em desenvolvimento via **.NET User Secrets**.
- **Containerização & Hospedagem:** Docker multi-stage build hospedado no Render.

---

## Módulos Funcionais

1. **Autenticação e Governança de MFA (`/login`, `/perfil`)**
   - Login protegido por `authGuard` e `guestGuard`, com suporte a desafio MFA de 6 dígitos.
   - Tela de Perfil com status da conta, ativação self-service do 2FA via QR Code (ou chave manual Base32) e encerramento seguro de sessão.

2. **Execução e Histórico de Treinos (`/novo-treino` — Home)**
   - Registro dinâmico de treinos avulsos ou iniciados a partir de uma ficha salva.
   - **Suporte Híbrido Musculação + Cardio:**
     - *Musculação:* gestão individualizada de séries, repetições e carga (`kg`).
     - *Cardio:* métricas específicas de duração (`minutos`), distância (`km`) e intensidade (`nível/velocidade`).
   - Navegação por data via calendário (registro retroativo, atual ou planejado), indicadores de status (`Treino Pendente` / `Treino Concluído`) e CRUD completo do treino diário.

3. **Gestão de Rotinas / Fichas de Treino (`/lista-rotinas`, `/nova-rotina`)**
   - Criação, edição, reordenação e exclusão de fichas personalizadas (ex.: *Treino A*, *Pernas*, *Cardio + Core*) com vínculo opcional ao dia da semana.
   - Ação rápida **"Iniciar Treino"** que transfere toda a estrutura da ficha para a tela de execução do dia.

4. **Catálogo Central de Exercícios (`/exercicios`)**
   - Base centralizada com busca textual e filtragem por agrupamentos musculares carregados dinamicamente do banco de dados (*Single Source of Truth*).
   - **Hub Interativo:** ao selecionar um movimento, exibe em tempo real em quais rotinas do usuário ele já está presente e permite vinculá-lo diretamente a uma ficha existente.

5. **Controle de Pesagem Corporal (`/pesagem`)**
   - Registro evolutivo de peso em quilogramas (com precisão de até 2 casas decimais), indexado por data.
   - Validações no cliente e na API contra datas futuras e registros duplicados no mesmo dia, com edição e exclusão no histórico recente.

---

## Estrutura do Repositório

```text
FIT-PA/
├── Fitpa.slnx                  # Solução .NET
├── Fitpa.API/                  # Back-end ASP.NET Core (.NET 10)
│   ├── Controllers/            # Endpoints REST (Auth, Exercicios, Pesagem, Rotinas, Treinos)
│   ├── Data/                   # AppDbContext (EF Core + mapeamentos Fluent API)
│   ├── Migrations/             # Histórico de evolução do schema PostgreSQL
│   ├── Models/                 # Entidades de domínio e DTOs
│   ├── Dockerfile              # Build multi-stage para deploy em container
│   └── Program.cs              # Pipeline HTTP, CORS, JWT, Swagger e Migrations
└── fitpa-web/                  # Front-end Angular 21 (SSR + PWA)
    ├── public/                 # Manifest PWA e ícones Ultra Dark
    └── src/app/
        ├── components/         # Componentes de interface
        ├── guards/             # Proteção de rotas (authGuard / guestGuard)
        ├── interceptors/       # Injeção de JWT, retry de cold start e tratamento global de rede
        ├── models/             # Contratos TypeScript
        ├── pages/              # Telas (Login, Novo Treino, Rotinas, Catálogo, Perfil)
        └── services/           # Consumo HTTP da API REST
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

Aplique as migrations (também executadas automaticamente ao iniciar a API) e inicie o servidor:

```bash
dotnet ef database update
dotnet run
```
> A API ficará disponível em `http://0.0.0.0:5142` (com documentação Swagger em `/swagger` no ambiente `Development`).

### 2. Configurar e Rodar o Front-end (`fitpa-web`)

```bash
cd fitpa-web
npm install
npm start
```
> O servidor de desenvolvimento subirá em `http://0.0.0.0:4200`, permitindo acesso tanto via `http://localhost:4200` no desktop quanto via IP da rede local no celular (resolvendo automaticamente o host da API em ambiente de desenvolvimento).

---

