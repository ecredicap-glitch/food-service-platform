import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, transitionOrderStatus } from "@/lib/services/order-engine";

const StatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PREPARING",
    "READY",
    "OUT_FOR_DELIVERY",
    "COMPLETED",
    "CANCELLED",
  ]),
  driver_id: z.string().optional(),
  cancellation_reason: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = StatusSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Status inválido." } },
      { status: 400 }
    );
  }

  try {
    const order = transitionOrderStatus(id, parsed.data.status, {
      driver_id: parsed.data.driver_id,
      cancellation_reason: parsed.data.cancellation_reason,
    });
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Erro ao atualizar pedido." } },
      { status: 500 }
    );
  }
}
