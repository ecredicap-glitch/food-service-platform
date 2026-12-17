# Módulo 4: KDS em Tempo Real, Expedição e Impressão Térmica (`MODULE_04_KDS_PRINTING.md`)

## 1. Kanban / KDS em Tempo Real (`/admin/kds`)

- Conectado via **Supabase Realtime** (assinatura filtrada por `restaurant_id`).
- Colunas principais:
  1. **Novos (`PENDING`)**: Toca alerta sonoro contínuo ou chime repetido até ser aceito. Se `restaurants.auto_accept_orders = true`, entra direto em `CONFIRMED`.
  2. **Confirmados / Em Preparo (`CONFIRMED`, `PREPARING`)**: Cronômetro regressivo/decorrido baseado em `estimated_minutes`. Ao estourar o SLA, o card recebe destaque vermelho (`SLA_OVERDUE`).
  3. **Prontos / Em Rota (`READY`, `OUT_FOR_DELIVERY`)**:
     - `DINE_IN`: Chama garçom para levar à mesa.
     - `TAKEOUT`: Notifica cliente com `pickup_pin`.
     - `DELIVERY`: Permite selecionar `driver_id` da tabela `drivers` e despachar (`OUT_FOR_DELIVERY`), disparando WhatsApp para o cliente.
  4. **Concluídos (`COMPLETED`)**: Arquivados no histórico diário.

---

## 2. Regras de Transição de Status (Servidor)

O endpoint `PATCH /api/admin/orders/:id/status` valida estritamente as transições permitidas:
- `PENDING` -> `CONFIRMED` | `CANCELLED`
- `CONFIRMED` -> `PREPARING` | `CANCELLED`
- `PREPARING` -> `READY` | `CANCELLED`
- `READY` -> `OUT_FOR_DELIVERY` (somente `DELIVERY`, exige `driver_id`) | `COMPLETED` (somente `TAKEOUT` ou `DINE_IN`)
- `OUT_FOR_DELIVERY` -> `COMPLETED` (com validação opcional de `delivery_code` pelo app do entregador)

---

## 3. Impressão Térmica ESC/POS (58mm e 80mm)

Navegadores web não acessam portas USB/Serial diretamente de forma silenciosa para impressão automática. Por isso, a plataforma adota arquitetura híbrida:

1. **Fila `print_jobs`:** Ao confirmar um pedido (`CONFIRMED`), o servidor insere jobs em `print_jobs` (`KITCHEN` e, se Delivery, `EXPEDITION`).
2. **Bridge Local (QZ Tray / Print Agent):** Um agente leve instalado no computador do caixa consulta/assina `print_jobs` com `status = 'QUEUED'` e envia os comandos ESC/POS diretamente para a impressora térmica configurada (58mm = 32 colunas; 80mm = 48 colunas).
3. **Fallback CSS (`@media print`):** Caso o restaurante não tenha bridge local, o botão "Imprimir" no KDS abre o layout térmico formatado via navegador.

### Separação de Vias
- **Via da Cozinha (`KITCHEN`):** Sem valores monetários; fonte ampliada no código do pedido, mesa/modalidade, frações e observações (`notes`).
- **Via da Expedição (`EXPEDITION`):** Endereço completo, telefone do cliente, forma de pagamento, troco (`change_for`) e código de entrega (`delivery_code`).

---

## 4. Heartbeat de Loja Online

- O painel `/admin/kds` aberto envia `POST /api/admin/heartbeat` a cada **60 segundos**, atualizando `restaurants.last_heartbeat_at`.
- Se `restaurants.require_online_heartbeat = true` e `NOW() - last_heartbeat_at > INTERVAL '5 minutes'`, o cardápio público exibe aviso de indisponibilidade temporária e `POST /api/public/orders` bloqueia novos pedidos com `HTTP 409 (STORE_OFFLINE)`, evitando pedidos perdidos quando o restaurante cai da internet.
