import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

const ToggleSchema = z.object({
  is_available: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ToggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Informe is_available booleano." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  for (const cat of store.categories) {
    const item = cat.items.find((i) => i.id === id);
    if (item) {
      item.is_available = parsed.data.is_available;
      return NextResponse.json({ item });
    }
  }

  return NextResponse.json(
    { error: { code: "ITEM_NOT_FOUND", message: "Item não encontrado." } },
    { status: 404 }
  );
}
