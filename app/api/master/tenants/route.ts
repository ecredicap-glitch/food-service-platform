import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET() {
  const store = getDemoStore();

  const totalGmv = store.orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.total, 0);

  const platformRevenue = store.orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => {
      const rest = store.restaurants.find((r) => r.id === o.restaurant_id);
      if (!rest || rest.financial_settlement_model !== "PLATFORM_SPLIT") return sum;
      return sum + o.total * (rest.platform_fee_percent / 100);
    }, 0);

  const tenants = store.restaurants.map((r) => {
    const ordersCount = store.orders.filter((o) => o.restaurant_id === r.id).length;
    return { ...r, orders_count: ordersCount };
  });

  return NextResponse.json({
    metrics: {
      total_gmv: Math.round(totalGmv * 100) / 100,
      platform_revenue: Math.round(platformRevenue * 100) / 100,
      active_tenants: store.restaurants.filter((r) => r.is_active).length,
      total_orders: store.orders.length,
    },
    tenants,
  });
}

const TenantActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    name: z.string().min(2),
    slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
    contact_phone: z.string().min(10),
    financial_settlement_model: z.enum(["DIRECT_ACCOUNT", "PLATFORM_SPLIT"]).default("PLATFORM_SPLIT"),
    platform_fee_percent: z.number().min(0).max(30).default(8),
  }),
  z.object({
    action: z.literal("toggle_active"),
    restaurant_id: z.string().min(1),
    is_active: z.boolean(),
  }),
  z.object({
    action: z.literal("toggle_open"),
    restaurant_id: z.string().min(1),
    is_open: z.boolean(),
  }),
]);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = TenantActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Dados inválidos para tenant." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const input = parsed.data;

  if (input.action === "create") {
    const targetSlug = input.slug;
    if (store.restaurants.some((r) => r.slug === targetSlug)) {
      return NextResponse.json(
        { error: { code: "SLUG_EXISTS", message: "Slug já está em uso." } },
        { status: 409 }
      );
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const newRest = {
      id,
      name: input.name,
      slug: input.slug,
      contact_phone: input.contact_phone,
      primary_color: "#E11D48",
      latitude: -23.5614,
      longitude: -46.6558,
      timezone: "America/Sao_Paulo",
      fraction_pricing_strategy: "HIGHEST_PRICE" as const,
      financial_settlement_model: input.financial_settlement_model,
      platform_fee_percent: input.platform_fee_percent,
      delivery_pricing_mode: "HYBRID" as const,
      max_delivery_radius_km: 10,
      min_order_amount: 20,
      free_delivery_above: 100,
      service_fee_percent: 10,
      auto_accept_orders: false,
      require_online_heartbeat: false,
      is_open: true,
      is_active: true,
      last_heartbeat_at: now,
    };
    store.restaurants.push(newRest);

    // Seed inicial mínimo para o novo tenant já abrir funcional em /r/:slug
    const catId = `cat-${id.slice(0, 8)}`;
    store.categories.push({
      id: catId,
      restaurant_id: id,
      name: "Destaques",
      sort_order: 1,
      is_active: true,
      items: [
        {
          id: `item-${id.slice(0, 8)}`,
          restaurant_id: id,
          category_id: catId,
          name: "Prato da Casa",
          description: "Item inicial criado no onboarding automático.",
          base_price: 39.9,
          is_available: true,
          is_combo: false,
          max_fractions: 1,
          preparation_minutes: 25,
          allergen_tags: [],
          sort_order: 1,
          option_groups: [],
        },
      ],
    });
    store.deliveryZones.push({
      id: `zone-${id.slice(0, 8)}`,
      restaurant_id: id,
      zone_type: "RADIUS_TIER",
      min_km: 0,
      max_km: 10,
      fee: 7.0,
      estimated_minutes: 35,
      is_active: true,
    });

    return NextResponse.json({ restaurant: newRest }, { status: 201 });
  }

  const targetRestId = input.restaurant_id;
  const rest = store.restaurants.find((r) => r.id === targetRestId);
  if (!rest) {
    return NextResponse.json(
      { error: { code: "RESTAURANT_NOT_FOUND", message: "Restaurante não encontrado." } },
      { status: 404 }
    );
  }

  if (input.action === "toggle_active") {
    rest.is_active = input.is_active;
  } else {
    rest.is_open = input.is_open;
  }

  return NextResponse.json({ restaurant: rest });
}
