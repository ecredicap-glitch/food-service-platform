# Módulo 5: Pagamentos, Split SaaS, Cupons e Contingência (`MODULE_05_PAYMENTS_CONTINGENCY.md`)

## 1. Métodos de Pagamento (`payment_method_enum`)

- **On-line (Pré-pago):**
  - `PIX_ONLINE`: Gera QR Code e Pix Copia e Cola com expiração padrão de **10 minutos**. O pedido permanece aguardando confirmação até o webhook `payment.paid`.
  - `CARD_ONLINE`: Checkout transparente/tokenizado via gateway.
- **No Recebimento / Local:**
  - `CASH_ON_DELIVERY`: Exige ou permite `change_for` (troco para R$ X, garantindo `change_for >= total`).
  - `CARD_ON_DELIVERY`: Maquininha levada pelo entregador.
  - `PAY_AT_TABLE`: Pagamento realizado no fechamento da `table_sessions`.

---

## 2. Modelos Financeiros Multi-Tenant (`financial_settlement_model`)

1. **`DIRECT_ACCOUNT` (SaaS Mensalidade):**
   - O restaurante conecta suas próprias credenciais de gateway.
   - `platform_fee_amount = 0.00`; `restaurant_net_amount = amount`.
2. **`PLATFORM_SPLIT` (Comissão por Transação):**
   - A plataforma recebe via conta principal e calcula automaticamente:
     - `platform_fee_amount = ROUND(amount * (restaurants.platform_fee_percent / 100), 2)`
     - `restaurant_net_amount = amount - platform_fee_amount`
   - Grava lançamentos imutáveis em `ledger_entries`: `GROSS_SALE` (`CREDIT`) e `PLATFORM_FEE` (`DEBIT`).

---

## 3. Cupons de Desconto (`coupons`)

- Tipos (`coupon_type_enum`): `PERCENT`, `FIXED`, `FREE_DELIVERY`.
- Validações atômicas no checkout (`FOR UPDATE` na linha do cupom):
  1. `is_active = true` e dentro de `[valid_from, valid_until]`.
  2. `max_uses IS NULL OR current_uses < max_uses`.
  3. `subtotal >= min_order_amount`.
- Incrementa `current_uses = current_uses + 1` dentro da mesma transação do pedido.

---

## 4. Estorno Automático e Contingência

- **Expiração de Pix:** Job agendado marca pagamentos `PENDING` com `expires_at < NOW()` como `EXPIRED` e cancela o pedido (`CANCELLED`, motivo `PIX_EXPIRED`).
- **Cancelamento Pós-Pagamento:** Se um pedido com `payment_status = 'PAID'` for cancelado no KDS:
  1. O backend aciona `paymentProvider.refund(external_payment_id, amount)`.
  2. Atualiza `payments.status = 'REFUNDED'`, `orders.payment_status = 'REFUNDED'` e registra `REFUND` (`DEBIT`) em `ledger_entries`.
  3. Notifica o cliente via WhatsApp.
- **Fila de Retentativa:** Se o gateway WhatsApp ou serviço de impressão falhar temporariamente, os eventos são reprocessados com backoff exponencial sem perder o pedido.
