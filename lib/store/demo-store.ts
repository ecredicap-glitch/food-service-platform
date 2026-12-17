import type {
  Coupon,
  DeliveryZone,
  Driver,
  MenuCategory,
  Order,
  Restaurant,
  RestaurantTable,
  WhatsAppConversation,
} from "@/lib/types/domain";

export interface DemoStoreState {
  restaurants: Restaurant[];
  categories: MenuCategory[];
  deliveryZones: DeliveryZone[];
  tables: RestaurantTable[];
  drivers: Driver[];
  coupons: Coupon[];
  orders: Order[];
  conversations: WhatsAppConversation[];
  webhookEventIds: Set<string>;
  nextOrderSeq: number;
}

const RESTAURANT_ID = "00000000-0000-4000-8000-000000000001";

function createInitialStore(): DemoStoreState {
  const now = new Date().toISOString();

  const restaurants: Restaurant[] = [
    {
      id: RESTAURANT_ID,
      name: "Pizzaria do Chef",
      slug: "pizzaria-do-chef",
      contact_phone: "5511999990001",
      primary_color: "#E11D48",
      banner_url:
        "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=80",
      logo_url:
        "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=300&q=80",
      latitude: -23.5614,
      longitude: -46.6558,
      timezone: "America/Sao_Paulo",
      fraction_pricing_strategy: "HIGHEST_PRICE",
      financial_settlement_model: "PLATFORM_SPLIT",
      platform_fee_percent: 8,
      delivery_pricing_mode: "HYBRID",
      max_delivery_radius_km: 10,
      min_order_amount: 25,
      free_delivery_above: 120,
      service_fee_percent: 10,
      auto_accept_orders: false,
      require_online_heartbeat: false,
      is_open: true,
      is_active: true,
      last_heartbeat_at: now,
    },
  ];

  const categories: MenuCategory[] = [
    {
      id: "cat-pizzas",
      restaurant_id: RESTAURANT_ID,
      name: "Pizzas Artesanais",
      description: "Massa de fermentação natural 48h",
      sort_order: 1,
      is_active: true,
      items: [
        {
          id: "item-pizza-grande",
          restaurant_id: RESTAURANT_ID,
          category_id: "cat-pizzas",
          name: "Pizza Grande (Até 2 Sabores)",
          description: "8 fatias generosas. Monte meio a meio com nossos sabores artesanais.",
          base_price: 0,
          image_url:
            "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=500&q=80",
          is_available: true,
          is_combo: false,
          max_fractions: 2,
          preparation_minutes: 35,
          allergen_tags: ["GLUTEN", "LACTOSE"],
          sort_order: 1,
          option_groups: [
            {
              id: "og-sabores",
              menu_item_id: "item-pizza-grande",
              title: "Escolha até 2 sabores",
              min_quantity: 1,
              max_quantity: 2,
              free_quantity: 0,
              allow_repetition: false,
              is_fraction_selector: true,
              sort_order: 1,
              items: [
                {
                  id: "opt-calabresa",
                  option_group_id: "og-sabores",
                  name: "Calabresa Especial",
                  description: "Calabresa artesanal, cebola roxa e orégano",
                  additional_price: 54.9,
                  is_available: true,
                  sort_order: 1,
                },
                {
                  id: "opt-margherita",
                  option_group_id: "og-sabores",
                  name: "Margherita DOP",
                  description: "Mozzarella fior di latte, tomate pelado e manjericão",
                  additional_price: 59.9,
                  is_available: true,
                  sort_order: 2,
                },
                {
                  id: "opt-4queijos",
                  option_group_id: "og-sabores",
                  name: "Quatro Queijos",
                  description: "Mozzarella, gorgonzola, parmesão e catupiry",
                  additional_price: 64.9,
                  is_available: true,
                  sort_order: 3,
                },
              ],
            },
            {
              id: "og-borda",
              menu_item_id: "item-pizza-grande",
              title: "Borda Recheada",
              min_quantity: 0,
              max_quantity: 1,
              free_quantity: 0,
              allow_repetition: false,
              is_fraction_selector: false,
              sort_order: 2,
              items: [
                {
                  id: "opt-borda-catupiry",
                  option_group_id: "og-borda",
                  name: "Borda de Catupiry Original",
                  additional_price: 12,
                  is_available: true,
                  sort_order: 1,
                },
                {
                  id: "opt-borda-cheddar",
                  option_group_id: "og-borda",
                  name: "Borda de Cheddar",
                  additional_price: 10,
                  is_available: true,
                  sort_order: 2,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "cat-burgers",
      restaurant_id: RESTAURANT_ID,
      name: "Smash Burgers",
      description: "Blend bovino 180g na brasa",
      sort_order: 2,
      is_active: true,
      items: [
        {
          id: "item-xbacon",
          restaurant_id: RESTAURANT_ID,
          category_id: "cat-burgers",
          name: "X-Bacon Smash Duplo",
          description: "Dois smashs de 90g, cheddar inglês, bacon crocante e pão brioche.",
          base_price: 34.9,
          image_url:
            "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=80",
          is_available: true,
          is_combo: false,
          max_fractions: 1,
          preparation_minutes: 20,
          allergen_tags: ["GLUTEN", "LACTOSE"],
          sort_order: 1,
          option_groups: [
            {
              id: "og-ponto",
              menu_item_id: "item-xbacon",
              title: "Ponto da Carne",
              min_quantity: 1,
              max_quantity: 1,
              free_quantity: 0,
              allow_repetition: false,
              is_fraction_selector: false,
              sort_order: 1,
              items: [
                {
                  id: "opt-ponto-mal",
                  option_group_id: "og-ponto",
                  name: "Mal Passado",
                  additional_price: 0,
                  is_available: true,
                  sort_order: 1,
                },
                {
                  id: "opt-ponto-ao",
                  option_group_id: "og-ponto",
                  name: "Ao Ponto",
                  additional_price: 0,
                  is_available: true,
                  sort_order: 2,
                },
              ],
            },
            {
              id: "og-molhos",
              menu_item_id: "item-xbacon",
              title: "Molhos (2 primeiros grátis)",
              min_quantity: 0,
              max_quantity: 3,
              free_quantity: 2,
              allow_repetition: false,
              is_fraction_selector: false,
              sort_order: 2,
              items: [
                {
                  id: "opt-molho-aioli",
                  option_group_id: "og-molhos",
                  name: "Aioli da Casa",
                  additional_price: 3,
                  is_available: true,
                  sort_order: 1,
                },
                {
                  id: "opt-molho-bbq",
                  option_group_id: "og-molhos",
                  name: "Barbecue Defumado",
                  additional_price: 3,
                  is_available: true,
                  sort_order: 2,
                },
                {
                  id: "opt-molho-trufado",
                  option_group_id: "og-molhos",
                  name: "Maionese Trufada",
                  additional_price: 5,
                  is_available: true,
                  sort_order: 3,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "cat-bebidas",
      restaurant_id: RESTAURANT_ID,
      name: "Bebidas",
      sort_order: 3,
      is_active: true,
      items: [
        {
          id: "item-coca-lata",
          restaurant_id: RESTAURANT_ID,
          category_id: "cat-bebidas",
          name: "Coca-Cola Lata 350ml",
          description: "Bem gelada",
          base_price: 7.5,
          image_url:
            "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=500&q=80",
          is_available: true,
          is_combo: false,
          max_fractions: 1,
          preparation_minutes: 5,
          allergen_tags: [],
          sort_order: 1,
          option_groups: [],
        },
      ],
    },
  ];

  const deliveryZones: DeliveryZone[] = [
    {
      id: "zone-bela-vista",
      restaurant_id: RESTAURANT_ID,
      zone_type: "NEIGHBORHOOD",
      neighborhood_name: "Bela Vista",
      fee: 7.9,
      estimated_minutes: 35,
      is_active: true,
    },
    {
      id: "zone-radius-1",
      restaurant_id: RESTAURANT_ID,
      zone_type: "RADIUS_TIER",
      min_km: 0,
      max_km: 5,
      fee: 8.5,
      estimated_minutes: 35,
      is_active: true,
    },
    {
      id: "zone-radius-2",
      restaurant_id: RESTAURANT_ID,
      zone_type: "RADIUS_TIER",
      min_km: 5.01,
      max_km: 10,
      fee: 14.9,
      estimated_minutes: 50,
      is_active: true,
    },
  ];

  const tables: RestaurantTable[] = [
    {
      id: "table-04",
      restaurant_id: RESTAURANT_ID,
      table_number: "04",
      label: "Mesa 04 - Salão",
      qr_token: "11111111-1111-4111-8111-111111111104",
      daily_pin: "1234",
      allow_shared_tab: true,
      is_active: true,
    },
  ];

  const drivers: Driver[] = [
    {
      id: "driver-carlos",
      restaurant_id: RESTAURANT_ID,
      name: "Carlos Motoboy",
      phone: "5511988887777",
      vehicle_type: "MOTO",
      is_available: true,
    },
  ];

  const coupons: Coupon[] = [
    {
      id: "coupon-primeira10",
      restaurant_id: RESTAURANT_ID,
      code: "PRIMEIRA10",
      discount_type: "PERCENT",
      discount_value: 10,
      min_order_amount: 30,
      max_uses: 100,
      current_uses: 0,
      is_active: true,
    },
  ];

  const orders: Order[] = [
    {
      id: "ord-demo-1001",
      restaurant_id: RESTAURANT_ID,
      display_code: "#1001",
      customer_name: "Maria Oliveira",
      customer_phone: "5511977776666",
      customer_session_token: "22222222-2222-4222-8222-222222222201",
      fulfillment_type: "DELIVERY",
      delivery_code: "4821",
      delivery_address: {
        street: "Av. Paulista",
        number: "1578",
        neighborhood: "Bela Vista",
        zip_code: "01310-200",
      },
      subtotal: 64.9,
      delivery_fee: 7.9,
      service_fee: 0,
      discount_amount: 0,
      total: 72.8,
      payment_method: "PIX_ONLINE",
      payment_status: "PAID",
      status: "PREPARING",
      estimated_minutes: 35,
      source: "PWA",
      idempotency_key: "demo-seed-1001",
      items: [
        {
          id: "oi-demo-1",
          menu_item_id: "item-pizza-grande",
          item_name_snapshot: "Pizza Grande (Até 2 Sabores)",
          unit_price_snapshot: 64.9,
          quantity: 1,
          total_price: 64.9,
          fractions_snapshot: [
            { option_item_id: "opt-calabresa", name: "Calabresa Especial", ratio: 0.5, price: 54.9 },
            { option_item_id: "opt-4queijos", name: "Quatro Queijos", ratio: 0.5, price: 64.9 },
          ],
          options_snapshot: [],
          notes: "Bem assada",
        },
      ],
      created_at: now,
      updated_at: now,
      confirmed_at: now,
    },
  ];

  const conversations: WhatsAppConversation[] = [
    {
      id: "conv-demo-1",
      restaurant_id: RESTAURANT_ID,
      customer_phone: "5511966665555",
      customer_name: "Lucas Ferreira",
      state: "HUMAN_HANDOFF",
      mode: "HUMAN_WAITING",
      assigned_agent_id: null,
      cart_snapshot: [],
      updated_at: now,
      messages: [
        {
          id: "msg-1",
          conversation_id: "conv-demo-1",
          direction: "INBOUND",
          sender_type: "CUSTOMER",
          message_type: "TEXT",
          content: "Olá, preciso falar com um atendente sobre alergia alimentar.",
          created_at: now,
        },
        {
          id: "msg-2",
          conversation_id: "conv-demo-1",
          direction: "OUTBOUND",
          sender_type: "BOT",
          message_type: "TEXT",
          content: "Entendido! Estou transferindo sua conversa para nossa equipe humana agora mesmo.",
          created_at: now,
        },
      ],
    },
  ];

  return {
    restaurants,
    categories,
    deliveryZones,
    tables,
    drivers,
    coupons,
    orders,
    conversations,
    webhookEventIds: new Set<string>(),
    nextOrderSeq: 1002,
  };
}

const globalForStore = globalThis as unknown as {
  __foodServiceStore?: DemoStoreState;
};

export function getDemoStore(): DemoStoreState {
  if (!globalForStore.__foodServiceStore) {
    globalForStore.__foodServiceStore = createInitialStore();
  }
  return globalForStore.__foodServiceStore;
}
