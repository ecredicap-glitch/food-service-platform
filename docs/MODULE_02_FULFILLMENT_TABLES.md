# Módulo 2: Modalidades de Recebimento, Logística e Mesas (`MODULE_02_FULFILLMENT_TABLES.md`)

## 1. Visão Geral das Modalidades (`fulfillment_type_enum`)

O mesmo motor de pedidos atende três modalidades com regras distintas de validação, taxas e identificação:

| Modalidade | Frete | Taxa de Serviço | Código de Entrega/Retirada |
| :--- | :--- | :--- | :--- |
| `DELIVERY` | Calculado por `delivery_zones` | `0.00` | `delivery_code` (4 dígitos) |
| `TAKEOUT` | `0.00` | `0.00` | `pickup_pin` (4 dígitos) |
| `DINE_IN` | `0.00` | `service_fee_percent` opcional | Vinculado a `table_id` + `table_session_id` |

---

## 2. Delivery (`DELIVERY`)

### 2.1. Cálculo de Taxa (`delivery_pricing_mode`)
1. `RADIUS`: Calcula distância em linha reta (Haversine) entre `(restaurants.latitude, restaurants.longitude)` e coordenadas do endereço do cliente; busca faixa ativa em `delivery_zones` (`zone_type = 'RADIUS_TIER'`, `distance_km BETWEEN min_km AND max_km`). Se `distance_km > restaurants.max_delivery_radius_km`, retorna `HTTP 422 (OUT_OF_DELIVERY_AREA)`.
2. `NEIGHBORHOOD`: Faz match normalizado (sem acentos/case-insensitive) do bairro informado contra `delivery_zones` (`zone_type = 'NEIGHBORHOOD'`).
3. `HYBRID`: Tenta match por bairro primeiro; se não encontrar, aplica cálculo por raio.
- **Frete Grátis Condicional:** Se `restaurants.free_delivery_above IS NOT NULL` e `subtotal >= free_delivery_above`, `delivery_fee = 0.00`.

### 2.2. Validação de Endereço e Pedido Mínimo
- Obrigatório: `street`, `number`, `neighborhood`, `zip_code`.
- Se `subtotal < restaurants.min_order_amount`, bloqueia checkout com `HTTP 422 (MIN_ORDER_NOT_MET)`.
- O sistema gera `delivery_code` (4 dígitos numéricos); o cliente informa esse código ao entregador para concluir a entrega.

---

## 3. Retirada no Balcão (`TAKEOUT`)

- Isento de frete e sem exigência de endereço.
- Exige apenas `customer_name` e `customer_phone`.
- Ao entrar no sistema, gera `pickup_pin` (4 dígitos). Quando o pedido muda para `READY`, o cliente recebe notificação no WhatsApp com o `pickup_pin` para conferência rápida no balcão.

---

## 4. Consumo na Mesa via QR Code (`DINE_IN`)

### 4.1. Fluxo de Abertura e Comanda
- Cada mesa física possui um registro em `restaurant_tables` com `qr_token` (UUID) impresso no QR Code (`/r/:slug?table=<qr_token>`).
- **Comanda Individual vs. Compartilhada (`allow_shared_tab`):**
  - Se `allow_shared_tab = true`: ao fazer o primeiro pedido na mesa, o backend cria (ou reutiliza) uma `table_sessions` com `status = 'OPEN'`, soma os pedidos na comanda e permite pagamento por item na hora (`PIX_ONLINE`/`CARD_ONLINE`) ou no fechamento (`PAY_AT_TABLE`).
  - Se `allow_shared_tab = false`: cada cliente paga seu pedido individualmente na hora da confirmação.

### 4.2. Prevenção de Fraude em QR Code de Mesa
Para impedir que alguém fotografe o QR Code da mesa e envie pedidos falsos de fora do restaurante:
1. **PIN Rotativo Diário (`daily_pin`):** Quando configurado na mesa/restaurante, o cliente deve digitar o código de 4–6 dígitos exibido no display da mesa ou informado pelo garçom.
2. **Validação de Proximidade (Opcional via Browser Geolocation):** Se o navegador enviar coordenadas, o servidor valida raio máximo de `150m` do restaurante; caso contrário, exige `daily_pin`.
3. **Fechamento da Comanda:** O garçom ou caixa muda `table_sessions.status` para `CLOSED` após conferir os pagamentos pendentes (`PAY_AT_TABLE`).
