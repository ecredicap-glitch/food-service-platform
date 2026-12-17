# Módulo 3: Agente Inteligente de WhatsApp e Transbordo Humano (`MODULE_03_WHATSAPP_BOT.md`)

## 1. Arquitetura Desacoplada de Mensageria

- Interface `WhatsAppProviderAdapter` no backend suporta **Evolution API v2** (instâncias por restaurante) e **WhatsApp Cloud API (Meta)**.
- A escolha do provedor é configurada por tenant em `restaurants.whatsapp_provider` e `restaurants.whatsapp_instance_id`.
- Toda entrada via webhook passa primeiro por deduplicação em `webhook_events` (`UNIQUE (provider, external_event_id)`).

---

## 2. Máquina de Estados da Conversa (`whatsapp_conversations`)

### 2.1. Modos de Atendimento (`mode`)
- `BOT`: IA responde automaticamente.
- `HUMAN_WAITING`: Bot pausado; conversa aparece com alerta sonoro/visual na fila de atendimento do painel `/admin/whatsapp`.
- `HUMAN_ACTIVE`: Um atendente assumiu a conversa (`assigned_agent_id` preenchido); bot permanece silenciado.

### 2.2. Estados de Fluxo (`state`)
`GREETING` ➔ `BROWSING` ➔ `BUILDING_CART` ➔ `COLLECTING_FULFILLMENT` ➔ `COLLECTING_PAYMENT` ➔ `COMPLETED` (ou `HUMAN_HANDOFF` em qualquer etapa).

---

## 3. Processamento Multimodal, Timeout e Segurança

- **Mensagens de Áudio (`AUDIO`):**
  - O backend baixa a mídia autenticada, envia para serviço STT (ex.: Whisper) e grava a transcrição em `whatsapp_messages.transcript`.
  - O texto transcrito alimenta o mesmo pipeline do orquestrador LLM.
- **Mudança de Ideia / Edição de Carrinho:**
  - `whatsapp_conversations.cart_snapshot` mantém o estado atual do carrinho. O agente usa `upsert_session_cart` para adicionar, remover ou trocar itens sem reiniciar a conversa.
- **Timeout e Lembrete:**
  - Job agendado verifica conversas em `BUILDING_CART` / `COLLECTING_*` inativas há mais de **20 minutos** (`reminder_sent_at IS NULL`): envia lembrete gentil.
  - Após **60 minutos** sem resposta, expira o carrinho (`cart_snapshot = '[]'`, `state = 'GREETING'`).
- **Proteção contra Comprovante Pix Falso:**
  - Se o cliente enviar uma imagem (`IMAGE`) alegando ser comprovante de Pix, o sistema **nunca** marca o pedido como pago. O bot responde informando que a confirmação é automática via sistema bancário e, se o cliente insistir em erro/divergência, aciona `HUMAN_HANDOFF`.

---

## 4. Transbordo Humano com Lock Otimista

- Ao clicar em **Assumir Conversa** no painel `/admin/whatsapp`:
  ```sql
  UPDATE whatsapp_conversations
  SET mode = 'HUMAN_ACTIVE', assigned_agent_id = :agent_id, updated_at = NOW()
  WHERE id = :conversation_id AND mode = 'HUMAN_WAITING' AND assigned_agent_id IS NULL
  RETURNING *;
  ```
- Se retornar 0 linhas, outro operador já assumiu segundos antes (evita duplicidade de resposta).
- O operador pode clicar em **Devolver para o Robô** (`mode = 'BOT'`, `assigned_agent_id = NULL`, `state = 'GREETING'`).

---

## 5. Notificações Ativas de Status de Pedido

Sempre que `orders.status` mudar para `CONFIRMED`, `PREPARING`, `READY`, `OUT_FOR_DELIVERY` ou `CANCELLED`, o backend enfileira envio automático ao `customer_phone` informando código do pedido, previsão e entregador (quando `OUT_FOR_DELIVERY`).
