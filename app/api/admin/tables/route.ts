import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET() {
  const store = getDemoStore();
  const restaurant = store.restaurants[0];
  const tables = store.tables.filter((t) => t.restaurant_id === restaurant.id);

  const enriched = tables.map((t) => {
    const openOrders = store.orders.filter(
      (o) =>
        o.table_id === t.id &&
        o.status !== "CANCELLED" &&
        o.payment_status !== "PAID"
    );
    const tabTotal = openOrders.reduce((s, o) => s + o.total, 0);
    return {
      ...t,
      qr_url: `/r/${restaurant.slug}?table=${t.qr_token}`,
      open_orders_count: openOrders.length,
      open_tab_total: Math.round(tabTotal * 100) / 100,
    };
  });

  return NextResponse.json({ restaurant, tables: enriched });
}

const TableActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    table_number: z.string().min(1),
    label: z.string().min(1),
    allow_shared_tab: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("rotate_pin"),
    table_id: z.string().min(1),
  }),
  z.object({
    action: z.literal("close_tab"),
    table_id: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = TableActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Ação inválida." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const restaurant = store.restaurants[0];
  const input = parsed.data;

  if (input.action === "create") {
    const exists = store.tables.some(
      (t) =>
        t.restaurant_id === restaurant.id &&
        t.table_number === input.table_number
    );
    if (exists) {
      return NextResponse.json(
        { error: { code: "TABLE_EXISTS", message: "Número de mesa já cadastrado." } },
        { status: 409 }
      );
    }
    const table = {
      id: `table-${crypto.randomUUID().slice(0, 8)}`,
      restaurant_id: restaurant.id,
      table_number: input.table_number,
      label: input.label,
      qr_token: crypto.randomUUID(),
      daily_pin: String(Math.floor(1000 + Math.random() * 9000)),
      allow_shared_tab: input.allow_shared_tab,
      is_active: true,
    };
    store.tables.push(table);
    return NextResponse.json({ table }, { status: 201 });
  }

  const targetTableId = input.table_id;
  const table = store.tables.find((t) => t.id === targetTableId);
  if (!table) {
    return NextResponse.json(
      { error: { code: "TABLE_NOT_FOUND", message: "Mesa não encontrada." } },
      { status: 404 }
    );
  }

  if (parsed.data.action === "rotate_pin") {
    table.daily_pin = String(Math.floor(1000 + Math.random() * 9000));
    return NextResponse.json({ table });
  }

  // close_tab: marca pedidos PAY_AT_TABLE pendentes da mesa como PAID & COMPLETED
  for (const order of store.orders) {
    if (order.table_id === table.id && order.status !== "CANCELLED") {
      order.payment_status = "PAID";
      if (order.status !== "COMPLETED") {
        order.status = "COMPLETED";
      }
      order.updated_at = new Date().toISOString();
    }
  }
  return NextResponse.json({ ok: true, table_id: table.id });
}
