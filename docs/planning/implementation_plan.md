# Plano de Construção da Documentação Completa — Plataforma Food Service Multi-Restaurante

## Objetivo
Consolidar, auditar e gerar no repositório toda a documentação técnica, funcional e operacional da **Plataforma Food Service Multi-Restaurante**, eliminando lacunas do rascunho anterior para que qualquer agente construtor, IDE ou CLI consiga implementar o sistema ponta a ponta sem ambiguidades nem alucinações.

---

## Diagnóstico do Material Fornecido (O que já existe vs. O que faltou)

Ao analisar o documento colado, identificamos os seguintes pontos já cobertos e as **lacunas críticas** que precisam ser preenchidas:

### Já coberto parcialmente
- Visão geral, módulos de alto nível e jornadas principais (`README.md`, `SPEC.md`, `WORKFLOW.md`, `AGENTS.md`, `DATABASE.md`, `API_CONTRACTS.md` em formato resumido).
- **Módulo 1** (Catálogo complexo, frações, combos, disponibilidade e SQL de catálogo).
- **Módulo 6** (PWA Mobile-First, RBAC, Superadmin, SQL de `restaurants`/`user_profiles` e base de RLS).

### Lacunas Críticas Identificadas (Serão acrescentadas)
1. **Módulos 2, 3, 4 e 5 ausentes no texto detalhado:**
   - **Módulo 2 (Modalidades de Recebimento & Logística):** Cálculo de frete (raio Haversine/Google Maps, polígonos/bairros, frete grátis condicional), fluxo de retirada com PIN de 4 dígitos, fluxo de mesa (comanda individual vs. compartilhada, taxa de serviço opcional, prevenção de fraude por geolocalização/PIN rotativo diário) e tabelas SQL (`delivery_zones`, `restaurant_tables`, `table_sessions`, `drivers`).
   - **Módulo 3 (WhatsApp Conversacional & Transbordo):** Máquina de estados da conversa (`GREETING`, `BROWSING`, `BUILDING_CART`, `COLLECTING_ADDRESS`, `PAYMENT_PENDING`, `HUMAN_HANDOFF`), transcrição de áudio (Whisper/STT), processamento de intenções via Function Calling, timeout/expiração de carrinho, proteção contra comprovante de Pix falso, fila de transbordo humano com lock otimista (dois atendentes não respondem juntos) e esquema SQL (`whatsapp_conversations`, `whatsapp_messages`).
   - **Módulo 4 (KDS, Expedição, Realtime e Impressão Térmica):** Máquina de estados estrita dos pedidos (transições válidas e inválidas), cronômetro SLA/atraso crítico, gestão de entregadores/motoboys com código de entrega, e arquitetura prática de impressão térmica ESC/POS 58mm/80mm a partir da web (CSS print + bridge local tipo QZ Tray / Print Agent) com layout de via da cozinha vs. via do motoboy.
   - **Módulo 5 (Financeiro, Gateways, Split, Cupons e Contingência):** Modelos financeiros (`DIRECT_ACCOUNT` SaaS vs. `PLATFORM_SPLIT`), fluxo completo de Pix Dinâmico + Cartão, tabela `payments` e `ledger_entries`, rotina de estorno automático (`Refund API`), cupons/descontos (`coupons`), heartbeat de loja online/offline (impedir pedidos se cozinha estiver sem internet há >5 min) e fila de retry para notificações.
2. **Documentos prometidos no índice, mas não escritos:**
   - `DESIGN_SYSTEM.md` (tokens semânticos de status, layout PWA estilo iFood, legibilidade KDS a 2m, alertas sonoros e acessibilidade).
   - `AGENT_PERSONA.md` (system prompt do bot, tom humanizado, regras estritas de anti-alucinação de preços/itens, gatilhos de transbordo e exemplos few-shot).
3. **Lacunas de engenharia essenciais para qualquer agente construtor:**
   - **Independência de plataforma:** Remover dependência implícita de "Lovable Cloud" e definir contratos agnósticos sobre **PostgreSQL + Supabase (Auth, RLS, Storage, Realtime)** ou stack equivalente definida por você.
   - **Contratos completos de API (`API_CONTRACTS.md`):** Expandir além de 2 JSONs — especificar todos os endpoints REST/RPC (catálogo público, cotação de frete, criação atômica de pedido com `idempotency_key`, mudança de status KDS, webhooks WhatsApp/Pix com validação HMAC e deduplicação por `event_id`).
   - **Segurança, LGPD e RLS completo:** Políticas RLS para *todas* as tabelas (incluindo `customer`/sessão anônima via token assinado para acompanhar pedido sem expor pedidos alheios, e `service_role` apenas no backend/webhooks), rate limiting e mascaramento de PII em logs.
   - **Estratégia de Testes (`TEST_PLAN.md`):** Matriz de testes obrigatórios (cálculo de frações, lock de estoque, isolamento RLS entre tenants, idempotência de webhook Pix/WhatsApp e fluxo E2E de checkout).

---

## Decisões Confirmadas
- **Diretório de destino:** `C:\Users\Cliente\.gemini\antigravity\scratch\food-service-platform`
- **Escopo desta entrega:** Gerar toda a suíte de documentação técnica e operacional completa antes de iniciar código ou migrations.
- **Stack padronizada nos documentos:**
  - **Frontend / BFF / Webhooks:** Next.js (App Router), React, TypeScript, Tailwind CSS, Shadcn/UI.
  - **Banco, Autenticação, Realtime e Storage:** Supabase (PostgreSQL com Row-Level Security, Supabase Auth, Realtime e Storage).
  - **Mensageria WhatsApp:** Camada desacoplada compatível com **Evolution API v2** e **WhatsApp Cloud API (Meta)**.
  - **IA Conversacional & Áudio:** Function Calling estruturado no servidor + transcrição de áudio (STT/Whisper).
  - **Pagamentos & Impressão:** Adapter de gateway Pix/Cartão (conciliação via webhook + estorno) e bridge local ESC/POS (58mm/80mm) para impressão térmica.
  - **Qualidade:** Vitest (unitário/regras/RLS) + Playwright (E2E mobile PWA e KDS).

---

## Mudanças Propostas (Estrutura de Arquivos a Gerar)

Todos os documentos serão organizados de forma modular e inter-referenciada na raiz e em `docs/`:

### Raiz do Projeto (Entrada imediata para Agentes e Humanos)
- `[NEW] README.md` — Visão do produto, mapa da documentação, arquitetura resumida e guia de início rápido.
- `[NEW] AGENTS.md` — Regras estritas de desenvolvimento, invariantes de negócio, convenções de código, comandos de verificação e checklist anti-alucinação.
- `[NEW] SPEC.md` — Requisitos funcionais/não-funcionais completos, máquina de estados, edge cases e regras de negócio consolidadas.
- `[NEW] WORKFLOW.md` — Fluxogramas Mermaid de ponta a ponta (Cliente PWA, WhatsApp IA, Transbordo Humano, KDS, Impressão, Estorno).

### Especificação Técnica Modular (`docs/`)
- `[NEW] docs/DATABASE.md` — Dicionário de dados completo, diagrama ER (Mermaid), enums, índices de performance e políticas RLS para *todas* as tabelas.
- `[NEW] docs/API_CONTRACTS.md` — Contratos completos de API (Cardápio, Frete, Checkout atômico, KDS, Mesas, Webhooks WhatsApp/Pix, Function Calling da IA e códigos de erro padronizados).
- `[NEW] docs/DESIGN_SYSTEM.md` — Tokens visuais, paleta semântica, tipografia, componentes PWA mobile-first, padrões de KDS (contraste/som) e estados vazios/erro.
- `[NEW] docs/AGENT_PERSONA.md` — Engenharia de prompt completa do bot WhatsApp, regras de segurança conversacional, tratamento de áudio/texto e matriz de transbordo.
- `[NEW] docs/MODULE_01_CATALOG.md` — Catálogo complexo, frações, combos, horários, estoque concorrente e snapshot imutável.
- `[NEW] docs/MODULE_02_FULFILLMENT_TABLES.md` — Delivery (raio/bairros), Retirada, Mesas/QR Code (comanda individual/compartilhada e anti-fraude) e SQL correspondente.
- `[NEW] docs/MODULE_03_WHATSAPP_BOT.md` — Orquestração conversacional, estados de sessão, áudio, timeout, fila de atendimento humano e SQL de mensageria.
- `[NEW] docs/MODULE_04_KDS_PRINTING.md` — KDS em tempo real, SLA de preparo, motoboys/expedição, impressão térmica ESC/POS (58mm/80mm) e heartbeat de loja.
- `[NEW] docs/MODULE_05_PAYMENTS_CONTINGENCY.md` — Pix dinâmico, cartão, pagamento na entrega, split SaaS vs. conta direta, cupons, estorno automático e contingência.
- `[NEW] docs/MODULE_06_PWA_RBAC_TENANCY.md` — Arquitetura PWA sem login obrigatório, painel Superadmin, RBAC e isolamento multi-tenant completo.
- `[NEW] docs/TEST_PLAN.md` — Critérios de aceite, testes unitários, testes de segurança/RLS, testes de carga/idempotência e cenários E2E.

---

## Plano de Verificação (Pós-Geração)
1. **Auditoria de Consistência Cruzada:** Verificar se todos os nomes de tabelas, colunas, enums e rotas citados em `SPEC.md`, `API_CONTRACTS.md`, `AGENT_PERSONA.md` e `MODULE_01..06` correspondem exatamente ao definido em `docs/DATABASE.md`.
2. **Validação de DDL PostgreSQL:** Validar sintaxe dos blocos SQL (dependências entre tabelas, chaves estrangeiras, enums e políticas RLS) para garantir ordem de criação sem erros.
3. **Verificação de Cobertura de Edge Cases:** Conferir um checklist final garantindo que todos os cenários teorizados (meio a meio, estoque concorrente, fraude QR Code, comprovante falso, transbordo duplo, loja offline, estorno Pix) possuem regra explícita, tabela e contrato de API associados.
