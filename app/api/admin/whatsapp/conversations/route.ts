import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDemoStore } from "@/lib/store/demo-store";

export async function GET() {
  const store = getDemoStore();
  return NextResponse.json({ conversations: store.conversations });
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("takeover"),
    conversation_id: z.string(),
    agent_id: z.string().default("agent-admin-1"),
  }),
  z.object({
    action: z.literal("release"),
    conversation_id: z.string(),
  }),
  z.object({
    action: z.literal("send_agent_message"),
    conversation_id: z.string(),
    content: z.string().min(1),
  }),
  z.object({
    action: z.literal("simulate_customer_message"),
    conversation_id: z.string(),
    content: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Ação inválida." } },
      { status: 400 }
    );
  }

  const store = getDemoStore();
  const conv = store.conversations.find((c) => c.id === parsed.data.conversation_id);
  if (!conv) {
    return NextResponse.json(
      { error: { code: "CONVERSATION_NOT_FOUND", message: "Conversa não encontrada." } },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();

  if (parsed.data.action === "takeover") {
    if (conv.mode === "HUMAN_ACTIVE" && conv.assigned_agent_id) {
      return NextResponse.json(
        { error: { code: "ALREADY_ASSIGNED", message: "Conversa já assumida por outro operador." } },
        { status: 409 }
      );
    }
    conv.mode = "HUMAN_ACTIVE";
    conv.assigned_agent_id = parsed.data.agent_id;
    conv.state = "HUMAN_HANDOFF";
    conv.updated_at = now;
    return NextResponse.json({ conversation: conv });
  }

  if (parsed.data.action === "release") {
    conv.mode = "BOT";
    conv.assigned_agent_id = null;
    conv.state = "GREETING";
    conv.updated_at = now;
    return NextResponse.json({ conversation: conv });
  }

  if (parsed.data.action === "send_agent_message") {
    conv.messages.push({
      id: crypto.randomUUID(),
      conversation_id: conv.id,
      direction: "OUTBOUND",
      sender_type: "HUMAN_AGENT",
      message_type: "TEXT",
      content: parsed.data.content,
      created_at: now,
    });
    conv.updated_at = now;
    return NextResponse.json({ conversation: conv });
  }

  // simulate_customer_message
  const text = parsed.data.content;
  conv.messages.push({
    id: crypto.randomUUID(),
    conversation_id: conv.id,
    direction: "INBOUND",
    sender_type: "CUSTOMER",
    message_type: "TEXT",
    content: text,
    created_at: now,
  });

  if (conv.mode === "BOT") {
    const lower = text.toLowerCase();
    if (lower.includes("atendente") || lower.includes("humano") || lower.includes("pessoa") || lower.includes("reclama")) {
      conv.mode = "HUMAN_WAITING";
      conv.state = "HUMAN_HANDOFF";
      conv.messages.push({
        id: crypto.randomUUID(),
        conversation_id: conv.id,
        direction: "OUTBOUND",
        sender_type: "BOT",
        message_type: "TEXT",
        content: "Certo! Já chamei nossa equipe para te atender aqui mesmo. Aguarde um instante.",
        created_at: now,
      });
    } else if (lower.includes("cardápio") || lower.includes("cardapio") || lower.includes("pizza")) {
      conv.state = "BROWSING";
      conv.messages.push({
        id: crypto.randomUUID(),
        conversation_id: conv.id,
        direction: "OUTBOUND",
        sender_type: "BOT",
        message_type: "TEXT",
        content:
          "Temos Pizzas Artesanais (a partir de R$ 54,90), Smash Burgers (R$ 34,90) e Bebidas! Você pode montar seu pedido visualmente em /r/pizzaria-do-chef ou me dizer o que deseja por aqui.",
        created_at: now,
      });
    } else {
      conv.messages.push({
        id: crypto.randomUUID(),
        conversation_id: conv.id,
        direction: "OUTBOUND",
        sender_type: "BOT",
        message_type: "TEXT",
        content:
          "Olá! Sou o assistente da Pizzaria do Chef. Quer ver o cardápio ou falar com um atendente?",
        created_at: now,
      });
    }
  }

  conv.updated_at = now;
  return NextResponse.json({ conversation: conv });
}
