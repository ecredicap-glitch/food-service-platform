# Contratos de API e Webhooks (`API_CONTRACTS.md`)

Todos os payloads utilizam `application/json`, validação com **Zod** e formato padronizado de erro:

```json
{
  "error": {
    "code": "ITEM_UNAVAILABLE",
    "message": "O item X-Bacon Smash foi pausado pela cozinha.",
    "details": { "menu_item_id": "uuid" }
  }
}
```

---

## 1. Endpoints Públicos (Cardápio PWA)

### 1.1. `GET /api/public/restaurants/:slug/menu`
Retorna dados públicos do restaurante, categorias ativas e itens filtrados pelo fuso/horário local.
- **Query params opcionais:** `?table=<qr_token>`
- **200 OK:**
  ```json
  {
    "restaurant": {
      "id": "uuid",
      "name": "Pizzaria do Chef",
      "slug": "pizzaria-do-chef",
      "is_open": true,
      "is_online": true,
      "fraction_pricing_strategy": "HIGHEST_PRICE",
      "min_order_amount": 25.00
    },
    "table": { "id": "uuid", "table_number": "04", "requires_pin": true },
    "categories": [ ... ]
  }
  ```

### 1.2. `POST /api/public/delivery-quote`
Calcula taxa de entrega e valida área de cobertura.
- **Request:**
  ```json
  {
    "restaurant_id": "uuid",
    "zip_code": "01310-100",
    "neighborhood": "Bela Vista",
    "latitude": -23.5614,
    "longitude": -46.6558
  }
  ```
- **200 OK:** `{ "deliverable": true, "fee": 8.50, "estimated_minutes": 40, "distance_km": 3.2 }`
- **422 Unprocessable Entity:** `{ "error": { "code": "OUT_OF_DELIVERY_AREA", "message": "Endereço fora do raio máximo." } }`

### 1.3. `POST /api/public/orders` (Motor Único de Checkout)
Cria o pedido de forma atômica, valida estoque, recalcula valores e gera cobrança se online.
- **Headers obrigatórios:** `Idempotency-Key: <uuid-v4>`
- **Request:**
  ```json
  {
    "restaurant_id": "uuid",
    "fulfillment_type": "DELIVERY",
    "customer": { "name": "João Silva", "phone": "5511999998888" },
    "delivery_address": {
      "street": "Av. Paulista",
      "number": "1000",
      "complement": "Apto 42",
      "neighborhood": "Bela Vista",
      "zip_code": "01310-100",
      "latitude": -23.5614,
      "longitude": -46.6558
    },
    "coupon_code": "PRIMEIRA10",
    "payment_method": "PIX_ONLINE",
    "items": [
      {
        "menu_item_id": "uuid",
        "quantity": 1,
        "notes": "Sem cebola na metade calabresa",
        "fractions": [
          { "option_item_id": "uuid-calabresa", "ratio": 0.5, "notes": "Sem cebola" },
          { "option_item_id": "uuid-mussarela", "ratio": 0.5 }
        ],
        "options": [
          { "option_item_id": "uuid-borda-catupiry", "quantity": 1 }
        ]
      }
    ]
  }
  ```
- **201 Created:** Retorna `order_id`, `display_code`, `customer_session_token`, `total` e `payment` (`pix_qr_code`, `pix_copy_paste`, `expires_at` se Pix).
- **409 Conflict:** Item/opcional esgotado ou loja offline (`STORE_OFFLINE` / `ITEM_UNAVAILABLE`).

### 1.4. `GET /api/public/orders/:id?token=<customer_session_token>`
Retorna status atualizado do pedido em tempo real para a tela de acompanhamento.

---

## 2. Endpoints Operacionais do Restaurante (`/api/admin/*`)
*Exigem JWT válido do Supabase Auth + vínculo em `user_profiles` (`RESTAURANT_OWNER` ou `RESTAURANT_STAFF`).*

- `POST /api/admin/heartbeat` — Atualiza `restaurants.last_heartbeat_at = NOW()`.
- `PATCH /api/admin/orders/:id/status` — Transiciona status (`CONFIRMED`, `PREPARING`, `READY`, `OUT_FOR_DELIVERY`, `COMPLETED`, `CANCELLED`). Exige `driver_id` ao mover para `OUT_FOR_DELIVERY` e `cancellation_reason` ao mover para `CANCELLED`.
- `PATCH /api/admin/menu/items/:id/availability` — Pausa/ativa item em 1 clique (`is_available`).
- `POST /api/admin/whatsapp/conversations/:id/takeover` — Assume atendimento humano (`mode = 'HUMAN_ACTIVE'`, lock otimista verificando `assigned_agent_id IS NULL`).
- `POST /api/admin/whatsapp/conversations/:id/messages` — Envia mensagem humana via adapter WhatsApp.
- `POST /api/admin/whatsapp/conversations/:id/release` — Devolve conversa para o bot (`mode = 'BOT'`).
- `GET /api/admin/print-jobs/pending` & `PATCH /api/admin/print-jobs/:id` — Fila consumida pelo Print Agent local ESC/POS.

---

## 3. Webhooks Externos

### 3.1. `POST /api/webhooks/whatsapp/:provider` (`evolution` | `meta`)
- **Validação:** Assinatura HMAC (`X-Hub-Signature-256` na Meta ou token secreto da instância na Evolution API).
- **Idempotência:** Insere `external_event_id` em `webhook_events`; se já existir, retorna `200 OK` imediato.
- **Payload Normalizado Interno:**
  ```json
  {
    "provider": "evolution",
    "external_event_id": "wamid.HBgL...",
    "instance_id": "pizzaria-do-chef",
    "customer_phone": "5511999998888",
    "customer_name": "João Silva",
    "message_type": "AUDIO",
    "text": null,
    "media_url": "https://..."
  }
  ```

### 3.2. `POST /api/webhooks/payments/:provider`
- **Validação:** Assinatura criptográfica do gateway.
- **Eventos Tratados:** `payment.paid`, `payment.expired`, `payment.refunded`.
- **Ação em `payment.paid`:** Atualiza `payments.status = 'PAID'`, `orders.payment_status = 'PAID'`, grava `ledger_entries` (`GROSS_SALE`, e `PLATFORM_FEE` se split), enfileira `print_jobs` e dispara notificação no WhatsApp.

---

## 4. Function Calling do Agente de IA (WhatsApp)

O orquestrador LLM no backend só pode operar sobre o catálogo e pedidos usando estas ferramentas:

1. `get_menu_summary(restaurant_id, search_query?)` — Lista categorias e itens disponíveis com preços reais.
2. `get_item_details(restaurant_id, menu_item_id)` — Retorna grupos de opcionais, frações permitidas e adicionais.
3. `calculate_delivery_quote(restaurant_id, address_text)` — Geocodifica/consulta `delivery_zones` e retorna taxa real.
4. `upsert_session_cart(conversation_id, items)` — Atualiza `whatsapp_conversations.cart_snapshot` validando regras de `min_quantity`/`max_quantity`.
5. `submit_order(conversation_id, fulfillment_type, payment_method, address?, change_for?)` — Chama o motor único `createOrder` e retorna `display_code` + Pix Copia e Cola se aplicável.
6. `trigger_human_handoff(conversation_id, reason)` — Muda `mode = 'HUMAN_WAITING'` e alerta o painel.
