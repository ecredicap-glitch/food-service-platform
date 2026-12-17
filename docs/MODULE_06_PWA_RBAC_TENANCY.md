# Módulo 6: Cardápio PWA, RBAC e Painel Superadmin (`MODULE_06_PWA_RBAC_TENANCY.md`)

## 1. Arquitetura do Cardápio Digital PWA (`/r/:slug`)

- **Roteamento:** `https://app.dominio.com.br/r/:slug` (com suporte futuro a domínio customizado por tenant via middleware Next.js).
- **Zero Fricção no Checkout:**
  - Não exige criação de conta/senha pelo cliente final.
  - Solicita apenas `customer_name` e `customer_phone` (DDD + número).
  - Salva nome, telefone e último endereço no `localStorage` para recompra rápida.
  - Ao finalizar o pedido, redireciona para `/r/:slug/pedido/:orderId?token=<customer_session_token>`, com atualização de status em tempo real.

---

## 2. Matriz de Controle de Acesso (RBAC)

| Papel (`user_role_enum`) | Escopo | Permissões |
| :--- | :--- | :--- |
| `SUPERADMIN` | Global | Gestão de tenants, bloqueio/ativação (`restaurants.is_active`), configuração de split/planos, métricas globais (GMV). |
| `RESTAURANT_OWNER` | Tenant | Acesso total ao restaurante: configurações financeiras, equipe, cardápio, zonas de entrega, mesas, KDS, WhatsApp e relatórios. |
| `RESTAURANT_STAFF` | Tenant | Acesso operacional: KDS, mudança de status de pedidos, abertura/fechamento de mesas e atendimento humano no WhatsApp. |
| `DRIVER` | Tenant | Visualização de entregas atribuídas a si e confirmação de entrega mediante `delivery_code`. |
| `CUSTOMER` | Público | Leitura de cardápio ativo, criação de pedido e acompanhamento do próprio pedido via `customer_session_token`. |

---

## 3. Painel Superadmin (`/master`)

1. **Gestão de Restaurantes (Tenants):**
   - Onboarding de novo restaurante (cria `restaurants`, `user_profiles` do `RESTAURANT_OWNER`, slug e configurações iniciais).
   - Chave de bloqueio emergencial (`is_active = false`): suspende imediatamente o cardápio público e acesso ao painel em caso de inadimplência.
2. **Dashboard Executivo SaaS:**
   - GMV consolidado (soma de `orders.total` onde `status = 'COMPLETED'`).
   - Receita da plataforma (soma de `ledger_entries` com `entry_type = 'PLATFORM_FEE'`).
   - Saúde operacional (restaurantes online vs. offline, taxa de erro de webhooks).

---

## 4. Isolamento Multi-Tenant na Prática

- Todas as queries autenticadas no painel `/admin` passam pelo cliente Supabase com JWT do usuário logado, aplicando automaticamente as políticas RLS definidas em `docs/DATABASE.md`.
- As rotas `/api/master/*` verificam explicitamente `is_superadmin()` antes de qualquer operação.
- Rotas públicas (`/api/public/*`) nunca utilizam queries abertas em `orders`: o endpoint de acompanhamento valida obrigatoriamente a correspondência exata `(id, customer_session_token)`.
