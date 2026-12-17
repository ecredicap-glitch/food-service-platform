# Modelo de Dados e Segurança RLS (`DATABASE.md`)

Banco de dados relacional em **PostgreSQL (Supabase)** com isolamento multi-tenant via **Row-Level Security (RLS)** e imutabilidade financeira via snapshots.

---

## 1. Diagrama Entidade-Relacionamento (Visão Central)

```mermaid
erDiagram
    restaurants ||--o{ user_profiles : "tem equipe"
    restaurants ||--o{ menu_categories : "possui"
    menu_categories ||--o{ menu_items : "contém"
    menu_items ||--o{ option_groups : "customiza"
    option_groups ||--o{ option_items : "oferece"
    restaurants ||--o{ delivery_zones : "define"
    restaurants ||--o{ restaurant_tables : "possui"
    restaurant_tables ||--o{ table_sessions : "abre"
    restaurants ||--o{ drivers : "cadastra"
    restaurants ||--o{ coupons : "emite"
    restaurants ||--o{ orders : "recebe"
    orders ||--o{ order_items : "contém"
    orders ||--o{ payments : "cobra"
    orders ||--o{ ledger_entries : "registra"
    orders ||--o{ print_jobs : "imprime"
    restaurants ||--o{ whatsapp_conversations : "atende"
    whatsapp_conversations ||--o{ whatsapp_messages : "histórico"
```

---

## 2. Enums de Domínio

```sql
CREATE TYPE user_role_enum AS ENUM (
    'SUPERADMIN', 'RESTAURANT_OWNER', 'RESTAURANT_STAFF', 'DRIVER', 'CUSTOMER'
);

CREATE TYPE fraction_pricing_enum AS ENUM (
    'HIGHEST_PRICE', 'AVERAGE_PRICE', 'PROPORTIONAL_SUM'
);

CREATE TYPE financial_model_enum AS ENUM (
    'DIRECT_ACCOUNT', 'PLATFORM_SPLIT'
);

CREATE TYPE delivery_pricing_mode_enum AS ENUM (
    'RADIUS', 'NEIGHBORHOOD', 'HYBRID'
);

CREATE TYPE delivery_zone_type_enum AS ENUM (
    'RADIUS_TIER', 'NEIGHBORHOOD'
);

CREATE TYPE table_session_status_enum AS ENUM (
    'OPEN', 'BILL_REQUESTED', 'CLOSED'
);

CREATE TYPE coupon_type_enum AS ENUM (
    'PERCENT', 'FIXED', 'FREE_DELIVERY'
);

CREATE TYPE fulfillment_type_enum AS ENUM (
    'DELIVERY', 'TAKEOUT', 'DINE_IN'
);

CREATE TYPE payment_method_enum AS ENUM (
    'PIX_ONLINE', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'PAY_AT_TABLE'
);

CREATE TYPE payment_status_enum AS ENUM (
    'PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'
);

CREATE TYPE order_status_enum AS ENUM (
    'PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'
);

CREATE TYPE order_source_enum AS ENUM (
    'PWA', 'WHATSAPP', 'POS'
);

CREATE TYPE ledger_entry_type_enum AS ENUM (
    'GROSS_SALE', 'PLATFORM_FEE', 'GATEWAY_FEE', 'REFUND', 'PAYOUT'
);

CREATE TYPE ledger_direction_enum AS ENUM (
    'CREDIT', 'DEBIT'
);

CREATE TYPE wa_conversation_state_enum AS ENUM (
    'GREETING', 'BROWSING', 'BUILDING_CART', 'COLLECTING_FULFILLMENT', 'COLLECTING_PAYMENT', 'HUMAN_HANDOFF', 'COMPLETED'
);

CREATE TYPE wa_conversation_mode_enum AS ENUM (
    'BOT', 'HUMAN_WAITING', 'HUMAN_ACTIVE'
);

CREATE TYPE wa_direction_enum AS ENUM ('INBOUND', 'OUTBOUND');
CREATE TYPE wa_sender_type_enum AS ENUM ('CUSTOMER', 'BOT', 'HUMAN_AGENT', 'SYSTEM');
CREATE TYPE wa_message_type_enum AS ENUM ('TEXT', 'AUDIO', 'IMAGE', 'INTERACTIVE', 'TEMPLATE');
CREATE TYPE webhook_status_enum AS ENUM ('PROCESSING', 'PROCESSED', 'FAILED');
CREATE TYPE print_target_enum AS ENUM ('KITCHEN', 'EXPEDITION', 'RECEIPT');
CREATE TYPE print_width_enum AS ENUM ('58MM', '80MM');
CREATE TYPE print_status_enum AS ENUM ('QUEUED', 'PRINTED', 'FAILED');
```

---

## 3. DDL Completo das 19 Tabelas

### 3.1. Núcleo Multi-Tenant e Usuários

```sql
CREATE TABLE restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    document_number VARCHAR(20),
    contact_phone VARCHAR(20) NOT NULL,
    whatsapp_provider VARCHAR(20) NOT NULL DEFAULT 'evolution', -- 'evolution' | 'meta'
    whatsapp_instance_id VARCHAR(120),
    logo_url TEXT,
    banner_url TEXT,
    primary_color VARCHAR(7) NOT NULL DEFAULT '#E11D48',

    -- Localização e Fuso
    street VARCHAR(150) NOT NULL,
    number VARCHAR(20) NOT NULL,
    neighborhood VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(2) NOT NULL,
    zip_code VARCHAR(10) NOT NULL,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    timezone VARCHAR(60) NOT NULL DEFAULT 'America/Sao_Paulo',

    -- Regras Operacionais e Financeiras
    fraction_pricing_strategy fraction_pricing_enum NOT NULL DEFAULT 'HIGHEST_PRICE',
    financial_settlement_model financial_model_enum NOT NULL DEFAULT 'DIRECT_ACCOUNT',
    platform_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    delivery_pricing_mode delivery_pricing_mode_enum NOT NULL DEFAULT 'RADIUS',
    max_delivery_radius_km NUMERIC(6, 2) NOT NULL DEFAULT 10.00,
    min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    free_delivery_above NUMERIC(10, 2),
    service_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    auto_accept_orders BOOLEAN NOT NULL DEFAULT false,
    require_online_heartbeat BOOLEAN NOT NULL DEFAULT true,
    operating_hours JSONB NOT NULL DEFAULT '{}'::jsonb,

    is_open BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_heartbeat_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(20),
    role user_role_enum NOT NULL DEFAULT 'RESTAURANT_STAFF',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 3.2. Catálogo Complexo

```sql
CREATE TABLE menu_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    available_days INT[] DEFAULT '{0,1,2,3,4,5,6}',
    available_hours JSONB DEFAULT NULL, -- {"start": "11:00", "end": "15:00"}
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (base_price >= 0),
    image_url TEXT,
    is_available BOOLEAN NOT NULL DEFAULT true,
    is_combo BOOLEAN NOT NULL DEFAULT false,
    max_fractions INT NOT NULL DEFAULT 1 CHECK (max_fractions BETWEEN 1 AND 4),
    preparation_minutes INT NOT NULL DEFAULT 25,
    allergen_tags TEXT[] DEFAULT '{}',
    available_days INT[] DEFAULT '{0,1,2,3,4,5,6}',
    available_hours JSONB DEFAULT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE option_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    min_quantity INT NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
    max_quantity INT NOT NULL DEFAULT 1 CHECK (max_quantity >= 1),
    free_quantity INT NOT NULL DEFAULT 0 CHECK (free_quantity >= 0),
    allow_repetition BOOLEAN NOT NULL DEFAULT false,
    is_fraction_selector BOOLEAN NOT NULL DEFAULT false,
    sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE option_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    option_group_id UUID NOT NULL REFERENCES option_groups(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    additional_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (additional_price >= 0),
    is_available BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0
);
```

### 3.3. Logística, Mesas, Entregadores e Cupons

```sql
CREATE TABLE delivery_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    zone_type delivery_zone_type_enum NOT NULL,
    neighborhood_name VARCHAR(120),
    min_km NUMERIC(6, 2),
    max_km NUMERIC(6, 2),
    fee NUMERIC(10, 2) NOT NULL CHECK (fee >= 0),
    estimated_minutes INT NOT NULL DEFAULT 40,
    is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE restaurant_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    table_number VARCHAR(20) NOT NULL,
    label VARCHAR(60),
    qr_token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    daily_pin VARCHAR(6),
    pin_updated_at TIMESTAMPTZ,
    allow_shared_tab BOOLEAN NOT NULL DEFAULT true,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (restaurant_id, table_number)
);

CREATE TABLE table_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    table_id UUID NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
    status table_session_status_enum NOT NULL DEFAULT 'OPEN',
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    user_profile_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    vehicle_type VARCHAR(40) NOT NULL DEFAULT 'MOTO',
    is_available BOOLEAN NOT NULL DEFAULT true,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE coupons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    discount_type coupon_type_enum NOT NULL,
    discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value >= 0),
    min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    max_uses INT,
    current_uses INT NOT NULL DEFAULT 0,
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    UNIQUE (restaurant_id, code)
);
```

### 3.4. Pedidos, Pagamentos, Ledger e Impressão

```sql
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    display_code VARCHAR(16) NOT NULL, -- Ex: "#1042"
    customer_name VARCHAR(120) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_session_token UUID NOT NULL DEFAULT gen_random_uuid(),

    fulfillment_type fulfillment_type_enum NOT NULL,
    table_id UUID REFERENCES restaurant_tables(id) ON DELETE SET NULL,
    table_session_id UUID REFERENCES table_sessions(id) ON DELETE SET NULL,
    driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
    delivery_code VARCHAR(4),
    pickup_pin VARCHAR(4),
    delivery_address JSONB,

    subtotal NUMERIC(10, 2) NOT NULL,
    delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    service_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL,

    payment_method payment_method_enum NOT NULL,
    payment_status payment_status_enum NOT NULL DEFAULT 'PENDING',
    change_for NUMERIC(10, 2),

    status order_status_enum NOT NULL DEFAULT 'PENDING',
    estimated_minutes INT NOT NULL DEFAULT 35,
    confirmed_at TIMESTAMPTZ,
    ready_at TIMESTAMPTZ,
    dispatched_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,

    source order_source_enum NOT NULL DEFAULT 'PWA',
    idempotency_key VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (restaurant_id, idempotency_key)
);

CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
    item_name_snapshot VARCHAR(150) NOT NULL,
    unit_price_snapshot NUMERIC(10, 2) NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    total_price NUMERIC(10, 2) NOT NULL,
    fractions_snapshot JSONB DEFAULT '[]'::jsonb,
    options_snapshot JSONB DEFAULT '[]'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL,
    external_payment_id VARCHAR(150) UNIQUE,
    method payment_method_enum NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    platform_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    restaurant_net_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING | PAID | EXPIRED | FAILED | REFUNDED
    pix_qr_code TEXT,
    pix_copy_paste TEXT,
    expires_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    raw_webhook_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
    entry_type ledger_entry_type_enum NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    direction ledger_direction_enum NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE print_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    target print_target_enum NOT NULL,
    paper_width print_width_enum NOT NULL DEFAULT '80MM',
    payload_escpos TEXT NOT NULL,
    status print_status_enum NOT NULL DEFAULT 'QUEUED',
    attempts INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 3.5. WhatsApp e Idempotência de Webhooks

```sql
CREATE TABLE whatsapp_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    customer_phone VARCHAR(20) NOT NULL,
    customer_name VARCHAR(120),
    state wa_conversation_state_enum NOT NULL DEFAULT 'GREETING',
    mode wa_conversation_mode_enum NOT NULL DEFAULT 'BOT',
    assigned_agent_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    cart_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    last_customer_message_at TIMESTAMPTZ,
    last_bot_message_at TIMESTAMPTZ,
    reminder_sent_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (restaurant_id, customer_phone)
);

CREATE TABLE whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
    external_message_id VARCHAR(150),
    direction wa_direction_enum NOT NULL,
    sender_type wa_sender_type_enum NOT NULL,
    message_type wa_message_type_enum NOT NULL DEFAULT 'TEXT',
    content TEXT,
    media_url TEXT,
    transcript TEXT,
    raw_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider VARCHAR(40) NOT NULL,
    external_event_id VARCHAR(180) NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE SET NULL,
    status webhook_status_enum NOT NULL DEFAULT 'PROCESSING',
    payload JSONB NOT NULL,
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, external_event_id)
);
```

---

## 4. Índices de Performance

```sql
CREATE INDEX idx_restaurants_slug ON restaurants(slug);
CREATE INDEX idx_profiles_restaurant ON user_profiles(restaurant_id);
CREATE INDEX idx_categories_restaurant_sort ON menu_categories(restaurant_id, sort_order);
CREATE INDEX idx_items_restaurant_cat ON menu_items(restaurant_id, category_id);
CREATE INDEX idx_option_groups_item ON option_groups(menu_item_id);
CREATE INDEX idx_option_items_group ON option_items(option_group_id);
CREATE INDEX idx_orders_restaurant_status ON orders(restaurant_id, status, created_at DESC);
CREATE INDEX idx_orders_session_token ON orders(customer_session_token);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_ledger_restaurant_date ON ledger_entries(restaurant_id, created_at DESC);
CREATE INDEX idx_wa_conv_mode ON whatsapp_conversations(restaurant_id, mode, updated_at DESC);
CREATE INDEX idx_wa_msg_conv ON whatsapp_messages(conversation_id, created_at ASC);
CREATE INDEX idx_print_jobs_queue ON print_jobs(restaurant_id, status, created_at ASC);
```

---

## 5. Políticas de Row-Level Security (RLS)

```sql
-- Funções auxiliares (SECURITY DEFINER com search_path travado)
CREATE OR REPLACE FUNCTION public.get_user_restaurant_id()
RETURNS UUID AS $$
    SELECT restaurant_id FROM public.user_profiles WHERE user_id = auth.uid() AND is_active = true;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_profiles
        WHERE user_id = auth.uid() AND role = 'SUPERADMIN' AND is_active = true
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Habilitar RLS em todas as 19 tabelas
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE option_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Padrão de isolamento por tenant para equipe do restaurante e Superadmin
CREATE POLICY tenant_isolation_restaurants ON restaurants
    FOR ALL USING (is_superadmin() OR id = get_user_restaurant_id());

CREATE POLICY public_read_active_restaurants ON restaurants
    FOR SELECT USING (is_active = true);

CREATE POLICY public_read_active_categories ON menu_categories
    FOR SELECT USING (is_active = true);

CREATE POLICY public_read_available_items ON menu_items
    FOR SELECT USING (is_available = true);

CREATE POLICY public_read_option_groups ON option_groups
    FOR SELECT USING (true);

CREATE POLICY public_read_option_items ON option_items
    FOR SELECT USING (is_available = true);

-- Políticas estritas para tabelas operacionais (somente tenant dono ou Superadmin)
CREATE POLICY tenant_orders ON orders
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_order_items ON order_items
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_payments ON payments
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_ledger ON ledger_entries
    FOR SELECT USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_wa_conversations ON whatsapp_conversations
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_wa_messages ON whatsapp_messages
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY tenant_print_jobs ON print_jobs
    FOR ALL USING (is_superadmin() OR restaurant_id = get_user_restaurant_id());

CREATE POLICY superadmin_only_webhook_events ON webhook_events
    FOR ALL USING (is_superadmin());
```

> [!NOTE]
> O acompanhamento público de pedido pelo cliente (`CUSTOMER` sem login) deve ser feito via Route Handler `/api/public/orders/[id]?token=<customer_session_token>`, que valida o `customer_session_token` no servidor e retorna apenas os campos seguros do pedido (sem expor PII de outros clientes).
