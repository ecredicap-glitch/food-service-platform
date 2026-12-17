# Especificação de Requisitos e Regras de Negócio (`SPEC.md`)

## 1. Visão Geral do Ecossistema

Plataforma SaaS multi-restaurante composta por três frentes integradas a um único núcleo transacional:

1. **Cardápio Digital PWA (`/r/:slug`):** Experiência mobile-first estilo iFood para pedidos de Delivery, Retirada e Mesa (QR Code).
2. **Painel Operacional do Restaurante (`/admin`) & Superadmin (`/master`):** Gestão multi-tenant, KDS em tempo real, cardápio complexo, mesas/comandas, entregadores, impressão térmica e central de atendimento WhatsApp.
3. **Agente Inteligente de WhatsApp:** Atendimento automatizado via linguagem natural (texto e áudio) com transbordo instantâneo para atendente humano e notificações ativas de status.

---

## 2. Requisitos Funcionais por Domínio

### 2.1. Multi-Tenancy e Perfis de Acesso (RBAC)
- **Isolamento:** Cada restaurante (`restaurants`) é um tenant isolado por `restaurant_id` e `slug` único.
- **Papéis (`user_role_enum`):**
  - `SUPERADMIN`: Gestão global de tenants, planos/taxas, bloqueio de inadimplentes e métricas consolidadas (GMV, receita de split).
  - `RESTAURANT_OWNER`: Controle total do restaurante (financeiro, cardápio, equipe, horários, zonas de entrega, WhatsApp, KDS).
  - `RESTAURANT_STAFF`: Operação diária (KDS, alteração de status, atendimento humano no WhatsApp, abertura/fechamento de mesas).
  - `DRIVER`: Visualização de entregas atribuídas e confirmação de entrega por código.
  - `CUSTOMER`: Acesso público ao cardápio, checkout sem senha e acompanhamento de pedido via token de sessão.

### 2.2. Catálogo Complexo (Detalhado em `docs/MODULE_01_CATALOG.md`)
- Categorias ordenáveis com janela de disponibilidade por dia da semana e horário.
- Produtos simples, combos (etapas sequenciais) e produtos fracionados (`max_fractions` de 1 a 4, ex.: pizza meio a meio).
- Estratégias de precificação fracionada por restaurante: `HIGHEST_PRICE`, `AVERAGE_PRICE`, `PROPORTIONAL_SUM`.
- Grupos de opcionais com `min_quantity`, `max_quantity`, `free_quantity` e `allow_repetition`.
- Pausa rápida (`is_available = false`) e trava atômica de estoque no checkout (HTTP 409 em conflito).

### 2.3. Modalidades de Recebimento (Detalhado em `docs/MODULE_02_FULFILLMENT_TABLES.md`)
- **Delivery (`DELIVERY`):**
  - Cálculo de frete por `RADIUS` (Haversine/faixas de km), `NEIGHBORHOOD` (lista de bairros) ou `HYBRID`.
  - Bloqueio fora do raio máximo; frete grátis condicional (`free_delivery_above`); validação obrigatória de rua, número e bairro.
  - Código de entrega de 4 dígitos (`delivery_code`) para validação pelo entregador.
- **Retirada (`TAKEOUT`):**
  - Frete zero, estimativa de preparo e `pickup_pin` de 4 dígitos para retirada no balcão.
- **Consumo na Mesa (`DINE_IN`):**
  - Acesso via `/r/:slug?table=<qr_token>`.
  - Suporte a comanda individual (paga no celular) ou compartilhada (`table_sessions` aberta até o fechamento).
  - Taxa de serviço opcional (`service_fee_percent`, ex.: 10%) aplicável apenas em `DINE_IN`.
  - Prevenção de fraude: `daily_pin` rotativo ou validação de raio geográfico (geofence).

### 2.4. Pagamentos, Split e Contingência (Detalhado em `docs/MODULE_05_PAYMENTS_CONTINGENCY.md`)
- **Métodos:** `PIX_ONLINE`, `CARD_ONLINE`, `CASH_ON_DELIVERY` (com campo `change_for`), `CARD_ON_DELIVERY`, `PAY_AT_TABLE`.
- **Modelos Financeiros:**
  - `DIRECT_ACCOUNT`: O restaurante recebe 100% na própria conta e paga mensalidade SaaS.
  - `PLATFORM_SPLIT`: A plataforma processa, retém `platform_fee_percent` e registra o líquido no `ledger_entries`.
- **Cupons:** Desconto percentual, valor fixo ou frete grátis com regra de pedido mínimo e limite de uso.
- **Estorno Automático:** Cancelamento de pedido `PAID` dispara rotina de estorno no gateway e registra débito em `ledger_entries`.
- **Heartbeat de Loja:** Se `last_heartbeat_at` do painel da cozinha exceder 5 minutos sem sinal (quando habilitado), novos pedidos são bloqueados com aviso de indisponibilidade temporária.

### 2.5. KDS, Expedição e Impressão (Detalhado em `docs/MODULE_04_KDS_PRINTING.md`)
- **Máquina de Estados do Pedido:**
  - `PENDING` ➔ `CONFIRMED` ➔ `PREPARING` ➔ `READY` ➔ `OUT_FOR_DELIVERY` (somente `DELIVERY`) ➔ `COMPLETED`
  - Cancelamento permitido a partir de `PENDING`, `CONFIRMED` ou `PREPARING` (exige `cancellation_reason`).
- **Alertas:** Alerta sonoro para novos pedidos `PENDING` e destaque visual crítico quando `PREPARING` ultrapassar `estimated_minutes`.
- **Impressão Térmica:** Fila `print_jobs` para impressoras 58mm/80mm (ESC/POS) com via da cozinha (sem valores, destaque em observações) e via da expedição (endereço e valor a cobrar).

### 2.6. WhatsApp IA e Transbordo (Detalhado em `docs/MODULE_03_WHATSAPP_BOT.md` e `docs/AGENT_PERSONA.md`)
- Recepção de texto e áudio (transcrição automática via STT).
- Saudações contextualizadas com nome, status de abertura e horário do restaurante.
- Dois caminhos ao cliente: link direto do cardápio PWA ou montagem completa do pedido no chat via *Function Calling*.
- Transbordo imediato (`mode = 'HUMAN_WAITING'`) por pedido explícito, frustração detectada ou dúvida fora do cardápio.
- Lock otimista no painel humano (`assigned_agent_id`) para evitar respostas duplicadas de dois operadores.
- Disparo automático de templates/mensagens a cada transição relevante de status do pedido.

---

## 3. Requisitos Não-Funcionais

- **Performance:** Carregamento inicial do cardápio PWA < 2s em 4G; atualização KDS via Realtime < 1s.
- **Segurança & LGPD:** TLS obrigatório, HMAC em webhooks, `webhook_events` para idempotência, rate limiting em rotas públicas e mascaramento de telefone/endereço em logs.
- **Disponibilidade:** Retentativa exponencial (backoff) para envio de mensagens WhatsApp e confirmação de webhooks.
