import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { calculateDeliveryQuote } from "@/lib/domain/pricing";
import { getDemoStore } from "@/lib/store/demo-store";

const QuoteSchema = z.object({
  restaurant_id: z.string().min(1),
  neighborhood: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  subtotal: z.number().nonnegative().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = QuoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Dados inválidos para cotação." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const restaurant = store.restaurants.find((r) => r.id === parsed.data.restaurant_id);
  if (!restaurant) {
    return NextResponse.json(
      { error: { code: "RESTAURANT_NOT_FOUND", message: "Restaurante não encontrado." } },
      { status: 404 }
    );
  }

  const quote = calculateDeliveryQuote(restaurant, store.deliveryZones, parsed.data);
  if (!quote.deliverable) {
    return NextResponse.json(
      { error: { code: "OUT_OF_DELIVERY_AREA", message: quote.reason ?? "Fora da área." } },
      { status: 422 }
    );
  }

  return NextResponse.json(quote);
}
