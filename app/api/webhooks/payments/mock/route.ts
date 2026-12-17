import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

const MockWebhookSchema = z.object({
  event_id: z.string().min(1),
  order_id: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = MockWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Payload inválido." } }, { status: 400 });
  }

  const store = getDemoStore();
  if (store.webhookEventIds.has(parsed.data.event_id)) {
    return NextResponse.json({ ok: true, deduplicated: true });
  }

  const order = store.orders.find((o) => o.id === parsed.data.order_id);
  if (!order) {
    return NextResponse.json({ error: { code: "ORDER_NOT_FOUND", message: "Pedido não encontrado." } }, { status: 404 });
  }

  store.webhookEventIds.add(parsed.data.event_id);
  order.payment_status = "PAID";
  order.updated_at = new Date().toISOString();

  return NextResponse.json({ ok: true, order_id: order.id, payment_status: order.payment_status });
}
