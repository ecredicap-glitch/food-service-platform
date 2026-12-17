# Fluxos Operacionais e Jornadas (`WORKFLOW.md`)

Este documento descreve os fluxos ponta a ponta do ecossistema usando diagramas Mermaid.

---

## 1. Jornada A: Pedido pelo Cardápio Digital PWA

```mermaid
flowchart TD
    A[Cliente acessa /r/:slug ou lê QR Code] --> B{Loja ativa, aberta e online?}
    B -- Não --> C[Exibe banner de loja fechada / indisponível]
    B -- Sim --> D[Navega categorias, busca e personaliza itens]
    D --> E[Adiciona à sacola e aplica cupom opcional]
    E --> F{Modalidade}
    F -- DELIVERY --> G[Informa endereço + calcula frete por raio/bairro]
    F -- TAKEOUT --> H[Informa nome/WhatsApp + recebe previsão]
    F -- DINE_IN --> I[Valida qr_token da mesa + PIN diário/geofence]
    G --> J[POST /api/orders com idempotency_key]
    H --> J
    I --> J
    J --> K{Estoque e preços válidos?}
    K -- Conflito 409 --> L[Alerta item esgotado e atualiza sacola]
    K -- OK --> M{Pagamento}
    M -- PIX_ONLINE --> N[Gera QR Code + aguarda Webhook PAID]
    M -- CARD_ONLINE --> O[Autoriza cartão no gateway]
    M -- Na entrega/mesa --> P[Pedido entra como PENDING no KDS]
    N -- Webhook PAID --> P
    O -- Aprovado --> P
    P --> Q[Acompanhamento em tempo real + avisos no WhatsApp]
```

---

## 2. Jornada B & C: Atendimento WhatsApp (IA + Transbordo Humano)

```mermaid
flowchart TD
    A[Webhook recebe mensagem WhatsApp] --> B{Evento duplicado em webhook_events?}
    B -- Sim --> C[Retorna HTTP 200 e ignora]
    B -- Não --> D{Tipo de mídia}
    D -- Áudio --> E[Transcreve áudio via STT]
    D -- Texto/Interativo --> F[Normaliza texto]
    E --> G{Modo da conversa}
    F --> G
    G -- HUMAN_WAITING ou HUMAN_ACTIVE --> H[Salva mensagem e notifica painel humano]
    G -- BOT --> I{Gatilho de transbordo?}
    I -- Sim: pediu humano / reclamação / dúvida complexa --> J[Muda para HUMAN_WAITING + alerta sonoro no painel]
    I -- Não --> K[Orquestrador LLM + Function Calling]
    K --> L{Intenção}
    L -- Ver cardápio --> M[Envia resumo + link /r/:slug]
    L -- Montar pedido --> N[Atualiza cart_snapshot + calcula frete/total]
    N --> O[Fecha pedido no mesmo motor POST /api/orders]
    J --> P[Operador assume conversa -> HUMAN_ACTIVE]
    P --> Q[Responde pelo painel -> operador devolve ao BOT ou encerra]
```

---

## 3. Jornada D: Ciclo de Vida no KDS, Impressão e Entrega

```mermaid
stateDiagram-v2
    [*] --> PENDING : Pedido criado (PWA / WhatsApp / Mesa)
    PENDING --> CONFIRMED : Operador aceita (ou auto-accept)
    PENDING --> CANCELLED : Recusado / Pix expirado
    CONFIRMED --> PREPARING : Cozinha inicia preparo + Print ESC/POS
    CONFIRMED --> CANCELLED : Cancelado (+ estorno se PAID)
    PREPARING --> READY : Prato finalizado na cozinha
    PREPARING --> CANCELLED : Cancelado (+ estorno se PAID)
    READY --> OUT_FOR_DELIVERY : Motoboy vinculado (somente DELIVERY)
    READY --> COMPLETED : Retirado no balcão / Entregue na mesa
    OUT_FOR_DELIVERY --> COMPLETED : Código de entrega validado
    COMPLETED --> [*]
    CANCELLED --> [*]
```

---

## 4. Jornada E: Contingência e Estorno Automático

```mermaid
sequenceDiagram
    participant Op as Operador KDS
    participant API as Backend API
    participant GW as Gateway Pix/Cartão
    participant DB as PostgreSQL (Ledger)
    participant WA as WhatsApp Notifier

    Op->>API: PATCH /api/admin/orders/:id/status (CANCELLED + motivo)
    API->>DB: Verifica payment_status == PAID
    alt Pedido já foi pago online
        API->>GW: Solicita Refund total
        GW-->>API: Refund confirmado (refund_id)
        API->>DB: Atualiza payment_status = REFUNDED + grava ledger_entries (DEBIT)
    end
    API->>DB: Atualiza order.status = CANCELLED
    API->>WA: Envia notificação de cancelamento e estorno ao cliente
```
