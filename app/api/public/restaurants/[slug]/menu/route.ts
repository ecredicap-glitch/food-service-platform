import { NextRequest, NextResponse } from "next/server";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const tableToken = req.nextUrl.searchParams.get("table");
  const store = getDemoStore();

  const restaurant = store.restaurants.find((r) => r.slug === slug && r.is_active);
  if (!restaurant) {
    return NextResponse.json(
      { error: { code: "RESTAURANT_NOT_FOUND", message: "Restaurante não encontrado." } },
      { status: 404 }
    );
  }

  const categories = store.categories
    .filter((c) => c.restaurant_id === restaurant.id && c.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const table = tableToken
    ? store.tables.find(
        (t) => t.restaurant_id === restaurant.id && t.qr_token === tableToken && t.is_active
      )
    : undefined;

  return NextResponse.json({
    restaurant,
    table: table
      ? {
          id: table.id,
          table_number: table.table_number,
          label: table.label,
          requires_pin: Boolean(table.daily_pin),
        }
      : null,
    categories,
  });
}
