import { NextRequest, NextResponse } from "next/server";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const token = req.nextUrl.searchParams.get("token");
  const store = getDemoStore();

  const order = store.orders.find((o) => o.id === id);
  if (!order || !token || order.customer_session_token !== token) {
    return NextResponse.json(
      { error: { code: "ORDER_NOT_FOUND", message: "Pedido não encontrado." } },
      { status: 404 }
    );
  }

  return NextResponse.json({
    id: order.id,
    display_code: order.display_code,
    status: order.status,
    payment_status: order.payment_status,
    payment_method: order.payment_method,
    fulfillment_type: order.fulfillment_type,
    estimated_minutes: order.estimated_minutes,
    total: order.total,
    pix_copy_paste: order.pix_copy_paste,
    delivery_code: order.delivery_code,
    pickup_pin: order.pickup_pin,
    driver_name: order.driver_name,
    items: order.items,
    created_at: order.created_at,
  });
}
