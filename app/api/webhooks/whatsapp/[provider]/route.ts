import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { processInboundWhatsAppMessage } from "@/lib/services/whatsapp-agent";
import { getDemoStore } from "@/lib/store/demo-store";

// Verificação de webhook da Meta Cloud API
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "meta") {
    return NextResponse.json({ ok: true });
  }
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const expected = process.env.META_WEBHOOK_SECRET;

  if (mode === "subscribe" && (!expected || token === expected)) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

const NormalizedWebhookSchema = z.object({
  external_event_id: z.string().min(1),
  restaurant_id: z.string().optional(),
  customer_phone: z.string().min(8),
  customer_name: z.string().optional(),
  message_type: z.enum(["TEXT", "AUDIO", "IMAGE", "INTERACTIVE"]).default("TEXT"),
  text: z.string().optional(),
  media_url: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "evolution" && provider !== "meta") {
    return NextResponse.json(
      { error: { code: "INVALID_PROVIDER", message: "Provedor não suportado." } },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  const metaSecret = process.env.META_WEBHOOK_SECRET;
  if (provider === "meta" && metaSecret) {
    const signature = req.headers.get("x-hub-signature-256") ?? "";
    const expected = `sha256=${crypto
      .createHmac("sha256", metaSecret)
      .update(rawBody)
      .digest("hex")}`;
    if (signature !== expected) {
      return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
    }
  }

  const json = JSON.parse(rawBody || "{}");
  const parsed = NormalizedWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Payload de webhook inválido." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const restaurantId = parsed.data.restaurant_id ?? store.restaurants[0].id;

  const result = processInboundWhatsAppMessage({
    provider,
    external_event_id: parsed.data.external_event_id,
    restaurant_id: restaurantId,
    customer_phone: parsed.data.customer_phone,
    customer_name: parsed.data.customer_name,
    message_type: parsed.data.message_type,
    text: parsed.data.text,
    media_url: parsed.data.media_url,
  });

  return NextResponse.json({
    ok: true,
    deduplicated: result.deduplicated,
    reply_text: result.replyText ?? null,
    mode: result.conversation?.mode ?? null,
  });
}
