import { getDemoStore } from "@/lib/store/demo-store";
import type { WhatsAppConversation } from "@/lib/types/domain";

export interface InboundWhatsAppEvent {
  provider: "evolution" | "meta";
  external_event_id: string;
  restaurant_id: string;
  customer_phone: string;
  customer_name?: string;
  message_type: "TEXT" | "AUDIO" | "IMAGE" | "INTERACTIVE";
  text?: string;
  media_url?: string;
}

export function processInboundWhatsAppMessage(event: InboundWhatsAppEvent): {
  deduplicated: boolean;
  conversation?: WhatsAppConversation;
  replyText?: string;
} {
  const store = getDemoStore();

  if (store.webhookEventIds.has(`${event.provider}:${event.external_event_id}`)) {
    return { deduplicated: true };
  }
  store.webhookEventIds.add(`${event.provider}:${event.external_event_id}`);

  const restaurant = store.restaurants.find((r) => r.id === event.restaurant_id);
  if (!restaurant || !restaurant.is_active) {
    return { deduplicated: false };
  }

  let conv = store.conversations.find(
    (c) => c.restaurant_id === restaurant.id && c.customer_phone === event.customer_phone
  );

  const now = new Date().toISOString();
  if (!conv) {
    conv = {
      id: `conv-${crypto.randomUUID().slice(0, 8)}`,
      restaurant_id: restaurant.id,
      customer_phone: event.customer_phone,
      customer_name: event.customer_name ?? event.customer_phone,
      state: "GREETING",
      mode: "BOT",
      assigned_agent_id: null,
      cart_snapshot: [],
      messages: [],
      updated_at: now,
    };
    store.conversations.unshift(conv);
  }

  const content =
    event.message_type === "AUDIO"
      ? event.text ?? "[Áudio recebido — transcrição indisponível sem chave STT]"
      : event.message_type === "IMAGE"
      ? event.text ?? "[Imagem enviada pelo cliente]"
      : event.text ?? "";

  conv.messages.push({
    id: crypto.randomUUID(),
    conversation_id: conv.id,
    direction: "INBOUND",
    sender_type: "CUSTOMER",
    message_type: event.message_type,
    content,
    created_at: now,
  });
  conv.updated_at = now;

  // Se conversa já está com humano, não aciona bot
  if (conv.mode !== "BOT") {
    return { deduplicated: false, conversation: conv };
  }

  // Proteção contra comprovante de Pix falso por imagem
  if (event.message_type === "IMAGE") {
    const reply =
      "Recebi sua imagem! Por segurança, a confirmação do Pix é feita automaticamente pelo sistema bancário em poucos segundos após o pagamento. Se tiver alguma dúvida, digite *atendente* para falar com nossa equipe.";
    conv.messages.push({
      id: crypto.randomUUID(),
      conversation_id: conv.id,
      direction: "OUTBOUND",
      sender_type: "BOT",
      message_type: "TEXT",
      content: reply,
      created_at: now,
    });
    return { deduplicated: false, conversation: conv, replyText: reply };
  }

  const lower = content.toLowerCase();
  let replyText = "";

  if (
    lower.includes("atendente") ||
    lower.includes("humano") ||
    lower.includes("pessoa") ||
    lower.includes("reclama") ||
    lower.includes("errado")
  ) {
    conv.mode = "HUMAN_WAITING";
    conv.state = "HUMAN_HANDOFF";
    replyText =
      "Entendido! Já transferi sua conversa para nossa equipe humana. Um atendente vai responder aqui mesmo em instantes.";
  } else if (!restaurant.is_open) {
    replyText = `Olá! No momento a ${restaurant.name} está fechada. Assim que abrirmos, teremos prazer em te atender!`;
  } else if (lower.includes("cardapio") || lower.includes("cardápio") || lower.includes("menu")) {
    conv.state = "BROWSING";
    const cats = store.categories
      .filter((c) => c.restaurant_id === restaurant.id && c.is_active)
      .map((c) => `• ${c.name}`)
      .join("\n");
    replyText = `Confira nossas categorias na ${restaurant.name}:\n${cats}\n\nAcesse nosso cardápio digital interativo em /r/${restaurant.slug} ou me diga o que você gostaria de pedir!`;
  } else {
    replyText = `Olá! Bem-vindo à ${restaurant.name}. Você pode digitar *cardápio* para ver nossas opções, acessar /r/${restaurant.slug} ou digitar *atendente* para falar com nossa equipe.`;
  }

  conv.messages.push({
    id: crypto.randomUUID(),
    conversation_id: conv.id,
    direction: "OUTBOUND",
    sender_type: "BOT",
    message_type: "TEXT",
    content: replyText,
    created_at: now,
  });

  return { deduplicated: false, conversation: conv, replyText };
}
