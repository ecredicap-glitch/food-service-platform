# Diretrizes para Agentes Construtores (`AGENTS.md`)

Este documento define as regras invioláveis de arquitetura, segurança, banco de dados e UI que qualquer agente de IA ou desenvolvedor humano deve seguir ao construir ou alterar este repositório.

---

## 1. Regras de Ouro (Invariantes do Sistema)

1. **Isolamento Multi-Tenant Estrito:**
   - Toda tabela de negócio possui `restaurant_id` e Row-Level Security (RLS) habilitado no PostgreSQL.
   - Nunca execute queries administrativas ou de restaurante sem escopo de `restaurant_id` e validação de sessão/role.
   - O `SUPABASE_SERVICE_ROLE_KEY` só pode ser usado em Route Handlers de servidor para webhooks autenticados (`whatsapp`, `payments`) ou rotinas de sistema — **jamais** no client-side.

2. **Motor Único de Pedidos e Imutabilidade Financeira:**
   - Pedidos vindos do PWA (`/r/:slug`), do WhatsApp Bot ou do PDV/Garçom devem convergir para o **mesmo serviço de criação atômica de pedidos**.
   - Preços, fretes, descontos e totais **sempre** são recalculados no servidor a partir do banco de dados. Nunca confie em valores enviados pelo frontend ou pela LLM.
   - `order_items` deve gravar snapshots (`item_name_snapshot`, `unit_price_snapshot`, `options_snapshot`, `fractions_snapshot`) para que alterações futuras no cardápio não alterem o histórico financeiro.

3. **Zero Alucinação da IA no WhatsApp:**
   - O agente de WhatsApp **nunca** pode inventar itens, preços, taxas de entrega ou confirmar pagamento manualmente.
   - Toda consulta de cardápio, cálculo de frete e fechamento de pedido deve ocorrer exclusivamente via *Function Calling* conectado ao banco.
   - Imagens de comprovante Pix enviadas no chat **nunca** marcam pedido como `PAID`. Apenas o webhook oficial do gateway de pagamento altera `payment_status` para `PAID`.

4. **Idempotência Obrigatória em Webhooks e Checkout:**
   - Todo `POST /api/orders` deve exigir `idempotency_key`.
   - Todo webhook de WhatsApp e de pagamento deve registrar `external_event_id` em `webhook_events` antes de processar, descartando duplicatas com HTTP 200.

5. **Validação Concorrente de Estoque e Loja Online:**
   - Antes de criar o pedido ou gerar cobrança Pix, o servidor deve validar em transação atômica (`FOR UPDATE` ou `SERIALIZABLE`) se:
     1. O restaurante está ativo (`is_active = true`), aberto (`is_open = true`) e com heartbeat recente (`last_heartbeat_at` <= 5 min, quando exigido).
     2. Todos os `menu_items` e `option_items` estão `is_available = true` e dentro da janela de horário.

6. **Mobile-First Estrito no Cardápio Digital:**
   - O cardápio (`/r/:slug`) deve funcionar perfeitamente entre `360px` e `430px` de largura, sem overflow horizontal (`overflow-x`), com targets táteis mínimos de `44x44px`.
   - Não exigir cadastro/login com senha do cliente final para concluir um pedido.

7. **Legibilidade e Resiliência no KDS:**
   - A tela de KDS (`/admin/kds`) deve ser legível a ~2 metros de distância, com contraste alto para pedidos atrasados e alerta sonoro desbloqueado após primeira interação do operador.

---

## 2. Convenções de Código e Stack

- **Linguagem:** TypeScript estrito (`strict: true`). Proibido `any` implícito ou explícito sem justificativa documentada.
- **Framework:** Next.js App Router (Server Components por padrão; `'use client'` apenas onde houver interatividade/Realtime).
- **Validação:** Todos os payloads de API e formulários devem ser validados com **Zod**.
- **UI:** Utilizar exclusivamente **Tailwind CSS** e **Shadcn/UI** + **Lucide Icons**. Não instalar bibliotecas de UI concorrentes (MUI, AntD, Chakra).
- **Nomenclatura:**
  - Tabelas e colunas SQL: `snake_case`.
  - Enums de domínio: `UPPER_SNAKE_CASE` (ex.: `PIX_ONLINE`, `OUT_FOR_DELIVERY`).
  - Arquivos Next.js: `kebab-case` (exceto componentes React em `PascalCase.tsx`).

---

## 3. Fluxo de Trabalho para Agentes

1. **Antes de codificar qualquer módulo**, leia:
   - `SPEC.md`
   - `docs/DATABASE.md`
   - `docs/API_CONTRACTS.md`
   - O documento específico `docs/MODULE_0X_*.md` da feature.
2. **Alterações de Banco:** Toda mudança estrutural deve ser feita via migration SQL em `supabase/migrations/` e refletida em `docs/DATABASE.md`.
3. **Verificação Obrigatória (no Windows PowerShell, use `npm.cmd` / `npx.cmd` se ExecutionPolicy estiver restrita):**
   - `npm run lint`
   - `npm run typecheck`
   - `npm test`
   - `npm run build`

---

## 4. Proibições Explícitas

- **NÃO** expor tokens de Evolution API, Meta Cloud API, OpenAI ou gateway de pagamento em variáveis `NEXT_PUBLIC_*`.
- **NÃO** retornar PII desnecessária (CPF completo, histórico de outros clientes) em endpoints públicos (`/api/public/*`).
- **NÃO** alterar `orders.status` pulando etapas inválidas sem passar pela máquina de estados documentada em `SPEC.md`.
- **NÃO** confirmar pedido de mesa sem validar `qr_token` (e `daily_pin` ou geolocalização quando configurados).
