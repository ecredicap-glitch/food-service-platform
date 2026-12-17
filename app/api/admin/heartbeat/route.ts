import { NextRequest, NextResponse } from "next/server";
import { getDemoStore } from "@/lib/store/demo-store";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const store = getDemoStore();
  const restaurant = store.restaurants.find(
    (r) => r.id === (body?.restaurant_id ?? store.restaurants[0].id)
  );
  if (!restaurant) {
    return NextResponse.json({ error: { code: "RESTAURANT_NOT_FOUND", message: "Restaurante não encontrado." } }, { status: 404 });
  }
  restaurant.last_heartbeat_at = new Date().toISOString();
  return NextResponse.json({ ok: true, last_heartbeat_at: restaurant.last_heartbeat_at });
}
