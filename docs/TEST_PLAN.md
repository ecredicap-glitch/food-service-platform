# Plano de Testes e Critérios de Aceite (`TEST_PLAN.md`)

Nenhum módulo deve ser considerado concluído sem cobertura automatizada nas camadas abaixo.

---

## 1. Testes Unitários (Vitest)

1. **Precificação de Catálogo (`MODULE_01`):**
   - Pizza meio a meio nas 3 estratégias (`HIGHEST_PRICE`, `AVERAGE_PRICE`, `PROPORTIONAL_SUM`).
   - Soma das frações diferente de `1.0` deve lançar erro de validação.
   - Grupos com `free_quantity = 2` cobrando apenas a partir do 3º item.
   - Grupos com `allow_repetition = true` respeitando `max_quantity`.
2. **Cálculo de Frete e Cupons (`MODULE_02` e `MODULE_05`):**
   - Cálculo Haversine dentro/fora de `max_delivery_radius_km`.
   - Aplicação de `free_delivery_above`.
   - Cupons `PERCENT`, `FIXED` e `FREE_DELIVERY` respeitando `min_order_amount` e `max_uses`.
3. **Máquina de Estados do Pedido (`MODULE_04`):**
   - Bloquear transições inválidas (ex.: `PENDING` direto para `COMPLETED` ou `OUT_FOR_DELIVERY` em pedido `TAKEOUT`).

---

## 2. Testes de Integração, Concorrência e Segurança RLS

1. **Isolamento Multi-Tenant (RLS):**
   - Usuário `RESTAURANT_OWNER` do Restaurante A tenta `SELECT`, `UPDATE` e `DELETE` em `orders`, `menu_items`, `payments` e `whatsapp_conversations` do Restaurante B ➔ deve retornar 0 linhas / erro de permissão.
   - Usuário anônimo tenta `SELECT * FROM orders` diretamente no Supabase ➔ bloqueado por RLS.
2. **Concorrência de Estoque e Idempotência:**
   - Dois checkouts simultâneos com mesma `Idempotency-Key` ➔ retorna o mesmo pedido sem duplicar cobrança.
   - Checkout com item pausado (`is_available = false`) ➔ retorna `HTTP 409 (ITEM_UNAVAILABLE)`.
   - Webhook Pix duplicado (`external_event_id` repetido) ➔ processa apenas 1 vez e não duplica `ledger_entries`.
3. **Lock Otimista no Transbordo WhatsApp:**
   - Dois operadores clicam simultaneamente em "Assumir Conversa" ➔ apenas 1 obtém sucesso; o segundo recebe conflito informando que a conversa já foi assumida.

---

## 3. Testes End-to-End (Playwright)

1. **Fluxo PWA Mobile (`375x812`):**
   - Abrir `/r/:slug`, buscar produto, montar pizza meio a meio, adicionar à sacola, preencher endereço, gerar pedido Pix e visualizar tela de acompanhamento sem erro de layout ou scroll horizontal.
2. **Fluxo Mesa QR Code:**
   - Acessar `/r/:slug?table=<qr_token>`, validar `daily_pin`, enviar pedido para cozinha e confirmar vínculo em `table_sessions`.
3. **Fluxo KDS (`/admin/kds`):**
   - Receber pedido criado no teste, avançar de `PENDING` até `COMPLETED` verificando atualização em tempo real.
