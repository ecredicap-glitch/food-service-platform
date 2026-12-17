import { NextResponse } from "next/server";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET() {
  const store = getDemoStore();
  return NextResponse.json({
    orders: store.orders,
    drivers: store.drivers,
    restaurant: store.restaurants[0],
  });
}
