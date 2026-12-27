# FIT-PA — Seu Caderno de Treino Inteligente (`v2.5.0`)

![FIT-PA CI](https://github.com/PArthur006/FIT-PA/actions/workflows/ci.yml/badge.svg)
![Versão](https://img.shields.io/badge/versão-v2.5.0-6D28D9)
![Front-end](https://img.shields.io/badge/Angular_21-Zoneless_PWA-DD0031)
![Back-end](https://img.shields.io/badge/.NET_10-EF_Core_10-512BD4)
![Database](https://img.shields.io/badge/PostgreSQL-Neon_Serverless-00E599)

O **FIT-PA** é a evolução digital do tradicional "caderninho de treino". Ele une registro rápido de cargas, cronômetros integrados, demonstrações visuais de exercícios, mapa anatômico de recuperação muscular, controle corporal e gamificação por constância — **com zero anúncios, zero distrações e zero paywalls**.

---

## Sumário

- **Parte 1 — Guia Completo de Uso**
  - [Primeiros Passos](#primeiros-passos)
  - [Manual das 4 Abas do Aplicativo](#manual-das-4-abas-do-aplicativo)
    - [1. Aba Treino](#1-aba-treino)
    - [2. Aba Rotinas e Catálogo](#2-aba-rotinas-e-catálogo)
    - [3. Aba Evolução](#3-aba-evolução)
    - [4. Aba Perfil](#4-aba-perfil)
  - [Sequência Semanal, Créditos e Protetores](#sequência-semanal-créditos-e-protetores)
  - [Galeria de Telas](#galeria-de-telas)
- **Parte 2 — Documentação de Engenharia**
  - [Documentação Técnica e Arquitetura](#documentação-técnica-e-arquitetura)
  - [Como Rodar Localmente](#como-rodar-localmente)

---

## Primeiros Passos

### Criando sua Conta e Entrando
1. Acesse o aplicativo e toque em **Criar conta** (`/registrar`), informando **Nome**, **E-mail** e uma **Senha** com no mínimo 6 caracteres.
2. Caso esqueça sua senha no futuro, utilize **Esqueci minha senha** (`/esqueci-senha`) na tela de login para receber o link seguro de redefinição por e-mail (`/redefinir-senha`).

### Instalando como Aplicativo no Celular (PWA)
O FIT-PA é um **Progressive Web App (PWA)**: ocupa menos de 2 MB no aparelho, abre em tela cheia e funciona como um aplicativo nativo.

- **No Android (Chrome / Edge):** abra o site, toque no menu `⋮` do navegador e selecione **Instalar aplicativo** (ou **Adicionar à tela inicial**).
- **No iPhone / iOS (Safari):** toque no botão **Compartilhar** (quadrado com seta para cima) na barra inferior e escolha **Adicionar à Tela de Início**.

### Rascunho Automático e Modo Sem Sinal (Offline-First)
Academias frequentemente têm sinal instável de 4G/Wi-Fi, e sistemas operacionais móveis costumam fechar abas em segundo plano quando você alterna para o player de música ou WhatsApp. O FIT-PA protege seu treino em duas camadas:

1. **Rascunho Instantâneo Contínuo:** cada quilo, repetição, minuto ou anotação digitada é salvo instantaneamente no aparelho. Se o celular reiniciar ou fechar o app no meio do treino, tudo estará exatamente onde você parou ao reabrir.
2. **Fila Offline Inteligente:** se você tocar em **Finalizar Treino** sem internet, o treino entra em uma fila segura no dispositivo (exibindo um banner âmbar no topo) e é sincronizado automaticamente com a nuvem assim que o sinal voltar — sem risco de duplicar registros.

---

## Manual das 4 Abas do Aplicativo

A navegação principal fica fixa na parte inferior da tela (**Bottom Bar plana de 4 abas**), além de aceitar gestos de deslizar lateralmente entre as abas.

---

### 1. Aba Treino

Rota: `/novo-treino` · É a tela inicial do aplicativo (**Treino de Hoje**), focada exclusivamente na execução prática.

#### Cabeçalho e Calendário Compacto
- **Faixa da Semana Atual (`SEG` a `DOM`):** mostra os 7 dias da semana com destaque roxo nos dias já treinados.
- **Badge de Sequência e Escudos (`🔥 X sem seguidas | 🛡 Y/2`):** exibe sua sequência semanal ativa e seus protetores disponíveis. Tocar nele abre o painel **Sequência & Créditos**.
- **Barra de Meta Semanal:** acompanha quantos treinos você já concluiu na semana frente à sua meta (ex.: `3/4 treinos`).
- **Calendário Mensal Expansível:** toque em **Calendário mensal** para navegar por meses anteriores, consultar treinos antigos ou lançar um treino esquecido em data passada.

#### Como Iniciar o Treino do Dia
Você tem três formas rápidas de montar o treino:
- **A partir de uma ficha pronta:** vá na aba **Rotinas** e toque em **Iniciar Treino** na ficha desejada.
- **Treino avulso:** toque em **+ Adicionar Exercício** para buscar movimentos no catálogo.
- **Repetir a última sessão:** com a tela vazia, toque em **Copiar Último Treino** para trazer todos os exercícios e séries do seu treino mais recente.

#### Três Modalidades de Registro Biomecânico
O FIT-PA adapta automaticamente os campos de acordo com a natureza do exercício:

| Modalidade | Exemplos | O que você registra | Recursos dedicados |
| :--- | :--- | :--- | :--- |
| **Musculação** | Supino, Agachamento, Rosca, Graviton | Séries, **Carga decimal** (`kg`, aceita vírgula ou ponto), **Repetições**, Tipo de Série (`Trabalho`, `Aquecimento`, `DropSet`, `Falha`), **RPE** (`1–10`) e nota da série | Herança automática da série anterior, botões **Repetir S1** e **Última carga**, **Calculadora de Anilhas** e cálculo automático de **1RM** |
| **Isometria** | Prancha Abdominal, Prancha Lateral | Séries e **Duração em segundos** (`s`) | **Temporizador de Isometria** integrado dentro do modal (modo **Meta** com contagem regressiva de 3s de preparo ou modo **Livre**) |
| **Cardio** | Esteira, Bicicleta, Escada, Elíptico, Remo | **Tempo** (`min`), **Distância** (`km`) e **Nível / Velocidade** | Edição rápida direto no card do exercício, sem exigir séries ou quilos |

#### Ferramentas de Chão de Academia (Durante o Treino)
- **Cronômetro da Sessão em Tempo Real (`MM:SS` → `HH:MM:SS`):** acompanha os minutos e segundos totais do treino ao vivo, separando o **Tempo Ativo** do **Tempo de Descanso**.
  > [!NOTE]
  > **Proteção contra treino esquecido aberto:** se o treino ficar mais de **45 minutos sem interação** (ou passar de **3 horas**), o app limita automaticamente a duração à última atividade real e permite ajustar os minutos manualmente em **Ajustar**.
- **Histórico da Última Execução:** cada exercício exibe quanto você levantou na última vez (ex.: `Último: 80kg - 10 reps`), além de badges automáticos de evolução (`↑ +2,5kg`).
- **Demonstração Visual (`?`):** botão rápido em cada card que abre a animação de execução (posição inicial e final) + passo a passo técnico e tags musculares, sem poluir a tela durante as séries.
- **Substituição por Exercícios Similares (Máquina Ocupada):** ao tocar no ícone de setas circulares do card, o FIT-PA cruza o vetor biomecânico e os músculos envolvidos (exigindo ao menos **3 tags em comum** do mesmo tipo) e sugere substitutos equivalentes apenas para o treino daquele dia, sem alterar sua ficha original.
- **Cronômetro de Descanso Flutuante:** dispara automaticamente ao marcar uma série como concluída (com presets rápidos de `45s` a `3m`, ajustes `-15s / +15s`, alerta sonoro suave e notificação).
- **Calculadora de Anilhas:** toque no ícone de anilha ao lado do peso para descobrir exatamente quantos discos de cada lado montar na barra (configurável para diferentes pesos de barra).
- **Exclusão por Gesto (*Swipe*):** arraste um exercício para a esquerda para removê-lo, com barra temporária de **Desfazer** por 5 segundos.
- **Celebração de PR e Card Compartilhável:** ao finalizar o treino, o app detecta automaticamente novos **Recordes Pessoais (PRs)** e permite gerar uma imagem vertical (`PNG`) com o resumo do treino e PRs batidos para compartilhar ou salvar.

---

### 2. Aba Rotinas e Catálogo

Rota: `/rotinas` · Dividida no topo pelo seletor **`Minhas Fichas`** | **`Catálogo`**.

#### Sub-aba Minhas Fichas
- **Templates Prontos em 1 Toque (Onboarding):** se você está começando agora, importe divisões clássicas completas montadas com exercícios reais do catálogo:
  - **PPL (*Push / Pull / Legs*):** 3 fichas (Empurrar, Puxar e Pernas).
  - **Upper / Lower:** 4 fichas (Superior A/B e Inferior A/B).
  - **Full Body A/B:** 2 fichas de corpo inteiro.
- **Destaque da Ficha de Hoje:** fichas vinculadas ao dia atual da semana ganham destaque automático no topo com botão direto **Iniciar Treino**.
- **Criação e Edição (`/nova-rotina`, `/editar-rotina/:id`):** escolha o nome, dia da semana opcional, adicione vários exercícios de uma vez na busca com seleção em lote, ajuste a quantidade de séries em botões confortáveis (`− / +`) e reordene a sequência dos exercícios.
- **Menu de Ações (`⋮`):** permite **Editar**, **Duplicar rotina** (ótimo para criar variações Treino A / Treino B) ou **Excluir**.

#### Sub-aba Catálogo
- **Mais de 100 Exercícios Mapeados:** filtros rápidos por grupo muscular — incluindo a divisão anatômica completa de membros inferiores (**Quadríceps**, **Posterior**, **Glúteos** e **Panturrilha**), além de **Peito**, **Costas**, **Ombros**, **Bíceps**, **Tríceps**, **Antebraço**, **Core** e **Cardio**.
- **Guia de Execução sob Demanda:** toque em qualquer exercício para abrir o painel com animação em 2 quadros, instruções objetivas em etapas e tags biomecânicas, além do atalho **Adicionar a uma rotina**.
- **Exercícios Customizados (`+ Novo`):** a academia tem um aparelho específico que não está na lista? Cadastre seu próprio exercício definindo modalidade (`Musculação`, `Isometria` ou `Cardio`), grupo muscular, tags e se ele usa **Progressão Inversa** (contrapeso). Exercícios criados por você ficam visíveis apenas na sua conta.

---

### 3. Aba Evolução

Rota: `/evolucao` · Central analítica dividida entre **`Treinos`** e **`Corpo`**.

#### Sub-aba Treinos (Organizada em 3 Blocos)

1. **Resumo & Consistência + Sequência & Créditos:**
   - **4 KPIs Principais (`2×2`):** **Sequência** (semanas seguidas + recorde), **Na Semana** (treinos + tonagem semanal), **No Mês** (treinos + tonagem mensal) e **Total Acumulado** (treinos + tonagem histórica).
   - **Heatmap de Consistência (16 semanas):** grade estilo GitHub orientada por meses (`Set`, `Out`, `Nov`, `Dez`) e dias da semana (`Seg`, `Qua`, `Sex`), com **5 níveis sólidos de intensidade roxa** baseados no volume diário. Toque em qualquer quadradinho para ler o resumo exato daquele dia logo abaixo (ex.: `23/11/2026 · 1 treino · 3.200 kg`).
   - **Card Sequência & Créditos:** exibe seu saldo de créditos, estoque de protetores (`0/2` a `2/2`), botão de resgate e extrato recente.

2. **Mapa de Recuperação Muscular (Anatomia Frente & Costas):**
   - Diagrama corporal interativo dos **11 grupos anatômicos** calculado sobre os últimos 14 dias de treino (ignorando séries de aquecimento):
     - **Músculos grandes (`72h` de base):** Peito, Costas, Quadríceps, Posterior e Glúteos.
     - **Músculos médios/pequenos (`48h` de base):** Ombros, Bíceps, Tríceps, Panturrilha, Antebraço e Core.
   - **Ponderação Primário vs. Auxiliar:** séries em que o músculo é o motor principal contam **`1,0` série efetiva**; séries em que ele atua como sinergista/auxiliar (ex.: tríceps no supino, bíceps na remada) contam **`0,5` série efetiva**.
   - **4 Estados Acessíveis (Cor + Símbolo):**
     - `▲` **Fadigado** (Vermelho, `< 50%` recuperado): fadiga aguda recente; priorize descanso desse grupo.
     - `◐` **Recuperando** (Âmbar, `50%–85%` recuperado): em regeneração ativa.
     - `✓` **Recuperado** (Esmeralda, `> 85%` recuperado): pronto para um novo estímulo intenso.
     - `○` **Relaxado** (Cinza, `> 10 dias` sem estímulo): descansado há bastante tempo, ótimo candidato para receber ênfase.
   - **Barra Integrada de Dose Semanal (`10–20 séries`):** ao selecionar qualquer músculo no corpo ou nos chips, o detalhe exibe onde seu volume dos últimos 7 dias está em relação à faixa científica de hipertrofia:
     - `< 10 séries`: *Abaixo da faixa alvo (10–20)*
     - `10–20 séries`: *Na faixa ideal (10–20)*
     - `> 20 séries`: *Volume elevado (>20)*

3. **Progressão de Carga & PR:**
   - Seletor categorizado por grupo muscular com busca rápida.
   - **Musculação Tradicional:** alterna o gráfico entre **Peso / PR (`kg`)** e **Tonagem (`kg`)**, exibindo **PR Recorde**, **Último PR** e **1RM Estimado** (calculado pela **Fórmula de Epley**: $\text{1RM} = \text{Peso} \times (1 + \text{Reps} / 30)$, explicada no botão `?`).
   - **Progressão Inversa (Graviton / Contrapeso):** em aparelhos assistidos, menos peso de ajuda significa mais força real — o FIT-PA inverte automaticamente a regra e celebra o **menor contrapeso (`MIN`)** como novo PR.
   - **Cardio:** adapta automaticamente os KPIs e o eixo do gráfico para **Distância (`km`)** e **Nível / Velocidade**.

#### Sub-aba Corpo (Pesagem & Medidas)
- **Registro Rápido no Topo:** botões diretos **Registrar Peso** ou **Registrar Medida** abrindo um painel limpo focado apenas no número e na data.
- **KPIs e Gráfico Temporal Real:** acompanha **Peso Inicial**, **Peso Médio** e **Peso Atual** (com variação total em `kg`) e plota a curva de `7 dias`, `30 dias` ou `90 dias` respeitando a **distância real proporcional entre as datas** (2 dias de intervalo vs. 9 dias de intervalo não ficam distorcidos).
- **Edição Limpa:** toque em qualquer linha do histórico para editar ou excluir com confirmação, e use o menu `⋮` no topo para exportar o histórico.
- **Medidas Corporais (Perimetria):** registre altura, cintura, abdômen, tórax, braços (D/E) e coxas (D/E), com cálculo automático da **Relação Cintura/Altura (RCA)** e deltas comparativos em relação à última medição.

---

### 4. Aba Perfil

Rota: `/perfil` · Gestão completa da conta, personalização e privacidade.

- **Saldo de Créditos no Topo (`⚡`):** atalho sempre visível no canto superior direito para abrir o painel de **Sequência & Créditos**.
- **Identidade e Dados da Conta:**
  - **Seletor de Avatar Leve:** personalize seu perfil escolhendo entre **Inicial** (8 cores curadas com alto contraste) ou **Ícones** (8 símbolos esportivos minimalistas: haltere, fogo, raio, coroa, alvo, foguete, escudo e troféu), com pré-visualização instantânea.
  - Edição de **Nome**, **E-mail** e campos opcionais de **Data de nascimento** e **Sexo**.
- **Aparência:** alterne instantaneamente entre **Sistema** (acompanha o celular), **Escuro** e **Claro** — ambos calibrados para contraste de leitura **WCAG 2.1 AA** (inclusive sob luz forte de academia) e sincronizados na sua conta.
- **Meta Semanal:** ajuste de `1` a `7 dias/sem` em botões `− / +`.
- **Sessões Ativas:** veja todos os navegadores/aparelhos conectados (ex.: `Chrome · Linux`, `Safari · iOS`), identifique o aparelho atual pelo selo **Este dispositivo** e encerre sessões antigas remotamente.
- **Feedback do Aplicativo:** envie relatos classificados como **Erro**, **Melhoria** ou **Elogio** direto para a base do produto.
- **Dados e Privacidade:** baixe planilhas de **Treinos**, **Pesagem** e **PRs**, gere seu **Backup Completo** de portabilidade ou exclua permanentemente sua conta na **Zona de perigo** (mediante confirmação de senha).
- **Rodapé:** exibe a versão instalada (`FIT-PA · v2.5.0`) e o botão **Buscar atualizações** para forçar a verificação imediata de novas versões do PWA.

---

## Sequência Semanal, Créditos e Protetores

### Por que a sequência do FIT-PA é Semanal (e não Diária)?
Ninguém treina 365 dias seguidos — **descanso faz parte da hipertrofia**. Em aplicativos com sequência diária rígida, um único domingo de descanso ou feriado zera meses de dedicação.

No FIT-PA, a sequência conta **Semanas Consecutivas** (de **Segunda a Domingo**, no horário de Brasília) em que você cumpriu sua **Meta Semanal**:
- Se sua meta é `4 dias/sem`, você pode descansar 3 dias na semana em qualquer ordem sem nunca quebrar sua sequência.
- Enquanto a semana atual está em andamento (ex.: `2/4` na quarta-feira), sua sequência anterior permanece **100% ativa e intacta**; assim que você completa o 4º treino da semana, ela já soma **`+1 semana`** na hora.

### Como Ganhar Créditos

| Ação | Recompensa | Regra de Validação Justa (Anti-Abuso) |
| :--- | :--- | :--- |
| **Treino Concluído** | **`+20 créditos`** | Exige um treino minimamente válido (`≥ 2` exercícios **ou** `≥ 3` séries válidas **ou** `≥ 10 min` de cardio). Limitado a **1x por data** . |
| **Novo PR Real** | **`+10 créditos`** | Concedido quando você supera um recorde pré-existente em um exercício de musculação (não pontua na 1ª vez que o exercício é cadastrado). Teto de **`+20 créditos/dia`** (até 2 PRs bonificados por dia). |
| **Meta Semanal Batida** | **`+40 créditos`** | Concedido automaticamente no treino em que você atinge sua meta de dias daquela semana. Limitado a **1x por semana ISO**. |

> [!TIP]
> **Ritmo natural de evolução:** um praticante consistente com meta de `4 treinos/semana` acumula entre **`120` e `140 créditos` por semana** — conquistando um **Protetor de Sequência** a cada ~3 semanas de disciplina.

### Como Funciona o Protetor de Sequência (`🛡`)
- **Custo de resgate:** **`400 créditos`** (no painel *Sequência & Créditos*).
- **Estoque máximo:** até **`2 protetores`** acumulados simultaneamente (`2/2`).
- **Ativação 100% automática:** ficou doente, viajou ou teve uma semana corrida e fechou a semana passada abaixo da meta? Se você tinha uma sequência ativa (`≥ 1 semana`) e possui ao menos `1` protetor no estoque, o FIT-PA **ativa o escudo automaticamente** na virada da semana, preserva toda a sua sequência e avisa você com um banner discreto na Home.

---

## Galeria de Telas

> [!NOTE]
> Espaço reservado para os screenshots oficiais da versão `v2.5.0` em `docs/screenshots/` (Dark Mode e Light Mode):

| Aba | Modo Escuro (`Dark`) | Modo Claro (`Light`) |
| :--- | :---: | :---: |
| **1. Treino de Hoje & Cronômetro** | `docs/screenshots/treino-dark.png` | `docs/screenshots/treino-light.png` |
| **2. Rotinas & Catálogo (Sheet de Execução)** | `docs/screenshots/rotinas-dark.png` | `docs/screenshots/rotinas-light.png` |
| **3. Evolução (Heatmap & Mapa Muscular)** | `docs/screenshots/evolucao-dark.png` | `docs/screenshots/evolucao-light.png` |
| **4. Perfil, Avatar & Sequência/Créditos** | `docs/screenshots/perfil-dark.png` | `docs/screenshots/perfil-light.png` |

---

## Documentação Técnica e Arquitetura

```mermaid
flowchart LR
    PWA["fitpa-web na Vercel (Angular 21 Zoneless PWA + SSR)"] -->|HTTPS + Brotli + JWT/Refresh| API["Fitpa.API no Render (.NET 10 + Services + Rate Limiter)"]
    API -->|EF Core 10 + Npgsql| DB[("PostgreSQL (Neon Serverless)")]
    API -->|HTTPS REST| RESEND["Resend (E-mails Transacionais)"]
    CI["GitHub Actions CI/CD (xUnit + Vitest + EF Migrations)"] -.->|Push em main| DB
```

### Principais Decisões de Engenharia
- **Angular 21 Zoneless + SSR + View Transitions:** zero `zone.js`, reatividade baseada em `signal()`/`computed()`, rotas *lazy-loaded* (`loadComponent`), transições nativas via `withViewTransitions()` e bundle inicial enxuto (`~428 kB` brutos / `~113 kB` transferidos).
- **Design Tokens Acessíveis (WCAG 2.1 AA & Apple HIG):** variáveis CSS semânticas (`--surface-page`, `--surface-card`, `--surface-elevated`, `--border-subtle`, `--text-primary`, `--text-secondary`, `--accent-*`) calibradas independentemente para Dark Mode e Light Mode, com alvos de toque mínimos de `44×44px`.
- **Carregamento Instantâneo (`0 ms` via SWR) + Resiliência a Cold Start:** cache local *Stale-While-Revalidate* (`comCacheSwr`) isolado por `usuarioId` (limpo no logout), pré-conexão DNS/TLS, ping silencioso de aquecimento em `/health` na tela de login, detector `ColdStartService` após 3s e compressão HTTP **Brotli + Gzip** na API.
- **Arquitetura em Camadas e Preparação para IA (`Fitpa.API`):** `Controllers` enxutos delegando 100% das regras para interfaces de domínio (`ITreinoService`, `IRotinaService`, `IExercicioService`, `IMetricasService`, `IGamificacaoService`, `IPesagemService`, `IMedidaService`, `IAuthService`, `IContextoIaService`, `IExportacaoCsvService`), prontas para consumo futuro por *Function Calling* / assistente de IA.
- **Modelagem Transacional Anti-Fraude (Ledger):** `TransacoesCreditos` com índice único composto `(UsuarioId, Tipo, ReferenciaUnica)` e `SemanasProtegidas` com `(UsuarioId, AnoSemanaIso)` sob transações `Serializable`, garantindo idempotência a nível de banco.
- **Segurança & Governança:** hash **BCrypt**, **JWT (60 min)** + **Refresh Token rotativo (30 dias, hash SHA-256)** com listagem/revogação de sessões e identificação do dispositivo atual (`X-Refresh-Token`), Rate Limiting particionado por IP (`AuthLimit`) e por usuário (`AuthenticatedUserLimit`, `AiLimit`), administradores configurados exclusivamente via ambiente (`Admin:Emails`) e container Docker *non-root*.
- **Startup Rápido em Produção:** `Database.Migrate()` roda apenas em `Development`; em produção, as migrations são aplicadas no Neon pelo pipeline do **GitHub Actions** após aprovação dos testes xUnit e Vitest.

### Principais Módulos da API REST (`/api`)

| Controller | Principais Rotas | Responsabilidade |
| :--- | :--- | :--- |
| `AuthController` | `POST /registrar`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `PUT /perfil`, `PUT /tema`, `PUT /meta-semanal`, `GET /sessoes`, `GET /exportar-dados`, `DELETE /conta` | Autenticação, rotação de sessão, perfil/avatar, portabilidade e exclusão de conta |
| `TreinosController` | `GET /data/{data}`, `GET /ultimo`, `GET /ultimas-execucoes`, `POST /`, `PUT /{id}`, `DELETE /{id}` | Registro idempotente de treinos, detecção de PRs no SQL e disparo de recompensas |
| `RotinasController` | `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `DELETE /{id}`, `POST /{id}/exercicios` | CRUD transacional de fichas de treino e vínculo rápido de exercícios |
| `ExerciciosController` | `GET /`, `GET /grupos`, `GET /{id}/similares`, `POST /`, `PUT /{id}`, `DELETE /{id}` | Catálogo global com mídia/instruções, exercícios customizados e busca por similaridade (`≥ 3` tags) |
| `MetricasController` | `GET /historico`, `GET /recuperacao-muscular`, `GET /exercicios-praticados`, `GET /exercicio/{id}`, `GET /volume-semanal`, `GET /contexto-ia`, `GET /exportar/*` | Consistência, mapa anatômico de fadiga, curvas de progressão/1RM e exportações |
| `GamificacaoController` | `GET /resumo`, `POST /comprar-protetor` | Sequência semanal ISO, extrato de créditos e compra/consumo atômico de protetores |
| `PesagemController` / `MedidasController` | `GET /`, `POST /`, `PUT /{id}`, `DELETE /{id}` | Histórico de peso corporal e perimetria com RCA |
| `FeedbacksController` | `POST /`, `GET /` (admin), `DELETE /{id}` (admin) | Canal de feedbacks de usuários e triagem administrativa |
| *Health Checks* | `GET /health` (em memória) · `GET /health/ready` (valida PostgreSQL) | Monitoramento e *keep-alive* sem consumir cota desnecessária do banco serverless |

---

## Como Rodar Localmente

### Pré-requisitos
- **.NET SDK 10.0+** (e `dotnet-ef` caso deseje gerar novas migrations)
- **Node.js 22 LTS** e **npm**
- **PostgreSQL 15+** (local ou banco gratuito no **Neon**)

### 1. Configurando e Subindo a API (`Fitpa.API`)

Configure os segredos locais com `dotnet user-secrets` (nunca versione chaves reais em `appsettings.json`):

```bash
cd Fitpa.API

dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=fitpa_db;Username=postgres;Password=SUA_SENHA"
dotnet user-secrets set "Jwt:Key" "SUA_CHAVE_SECRETA_COM_NO_MINIMO_32_BYTES_AQUI"

# Opcionais (e-mail transacional via Resend, administradores e telemetria Sentry)
dotnet user-secrets set "Admin:Emails:0" "admin@exemplo.com"
dotnet user-secrets set "Resend:ApiKey" "re_sua_chave_opcional"
dotnet user-secrets set "Sentry:Dsn" ""

# Em ambiente Development, o EF Core aplica as migrations automaticamente ao iniciar
dotnet run --urls "http://0.0.0.0:5142"
```

A API ficará disponível em `http://localhost:5142` (com Swagger em `http://localhost:5142/swagger`).

### 2. Configurando e Subindo o Front-end (`fitpa-web`)

O ambiente de desenvolvimento (`fitpa-web/src/environments/environment.development.ts`) detecta automaticamente o `hostname` atual na porta `5142`, permitindo testar tanto em `http://localhost:4200` no computador quanto pelo IP da rede Wi-Fi local no celular:

```bash
cd fitpa-web
npm install
npm start
```

Acesse `http://localhost:4200` no navegador (ou `http://SEU_IP_LOCAL:4200` no celular conectado ao mesmo Wi-Fi).

### 3. Executando os Testes Automatizados e Build de Produção

```bash
# Suíte Back-end (xUnit — autenticação, isolamento multi-usuário, métricas e gamificação)
dotnet test Fitpa.API.Tests/Fitpa.API.Tests.csproj -c Release

# Suíte Front-end (Vitest — cache SWR, formatação PT-BR, timers, avatar, mapa muscular e gamificação)
npm --prefix fitpa-web test -- --watch=false

# Build completo de Produção + Prerender SSR + Service Worker PWA
npm --prefix fitpa-web run build
```
