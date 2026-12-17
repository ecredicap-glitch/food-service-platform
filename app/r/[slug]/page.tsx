import { notFound } from "next/navigation";
import MenuClient from "@/components/pwa/MenuClient";
import { getDemoStore } from "@/lib/store/demo-store";

export default async function RestaurantMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  const { slug } = await params;
  const { table: tableToken } = await searchParams;
  const store = getDemoStore();

  const restaurant = store.restaurants.find((r) => r.slug === slug && r.is_active);
  if (!restaurant) {
    notFound();
  }

  const categories = store.categories
    .filter((c) => c.restaurant_id === restaurant.id && c.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const table = tableToken
    ? store.tables.find(
        (t) => t.restaurant_id === restaurant.id && t.qr_token === tableToken && t.is_active
      )
    : undefined;

  return (
    <MenuClient
      restaurant={restaurant}
      categories={categories}
      initialTable={
        table
          ? {
              qr_token: table.qr_token,
              table_number: table.table_number,
              label: table.label,
              requires_pin: Boolean(table.daily_pin),
            }
          : null
      }
    />
  );
}
