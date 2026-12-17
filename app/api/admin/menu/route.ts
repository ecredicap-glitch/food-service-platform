import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET() {
  const store = getDemoStore();
  const restaurant = store.restaurants[0];
  const categories = store.categories.filter((c) => c.restaurant_id === restaurant.id);
  return NextResponse.json({ restaurant, categories });
}

const CreateItemSchema = z.object({
  category_id: z.string().min(1),
  name: z.string().min(2),
  description: z.string().default(""),
  base_price: z.number().nonnegative(),
  preparation_minutes: z.number().int().min(1).default(20),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = CreateItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Dados inválidos do produto." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const category = store.categories.find((c) => c.id === parsed.data.category_id);
  if (!category) {
    return NextResponse.json(
      { error: { code: "CATEGORY_NOT_FOUND", message: "Categoria não encontrada." } },
      { status: 404 }
    );
  }

  const newItem = {
    id: `item-${crypto.randomUUID().slice(0, 8)}`,
    restaurant_id: category.restaurant_id,
    category_id: category.id,
    name: parsed.data.name,
    description: parsed.data.description,
    base_price: parsed.data.base_price,
    is_available: true,
    is_combo: false,
    max_fractions: 1,
    preparation_minutes: parsed.data.preparation_minutes,
    allergen_tags: [],
    sort_order: category.items.length + 1,
    option_groups: [],
  };

  category.items.push(newItem);
  return NextResponse.json({ item: newItem }, { status: 201 });
}
