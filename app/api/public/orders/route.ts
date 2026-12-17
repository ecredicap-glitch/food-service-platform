import { NextRequest, NextResponse } from "next/server";
import { createOrderAtomic, DomainError } from "@/lib/services/order-engine";
import { CreateOrderSchema } from "@/lib/types/domain";

export async function POST(req: NextRequest) {
  const idempotencyKey =
    req.headers.get("idempotency-key") || crypto.randomUUID();
  const body = await req.json().catch(() => null);
  const parsed = CreateOrderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Payload inválido.",
          details: parsed.error.flatten(),
        },
      },
      { status: 400 }
    );
  }

  try {
    const order = createOrderAtomic(parsed.data, idempotencyKey);
    return NextResponse.json(
      {
        order_id: order.id,
        display_code: order.display_code,
        customer_session_token: order.customer_session_token,
        total: order.total,
        status: order.status,
        payment_status: order.payment_status,
        pix_copy_paste: order.pix_copy_paste,
        delivery_code: order.delivery_code,
        pickup_pin: order.pickup_pin,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Erro ao criar pedido." } },
      { status: 500 }
    );
  }
}
