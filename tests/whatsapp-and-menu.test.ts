import { describe, expect, it } from "vitest";
import { createOrderAtomic, DomainError } from "@/lib/services/order-engine";
import { processInboundWhatsAppMessage } from "@/lib/services/whatsapp-agent";
import { getDemoStore } from "@/lib/store/demo-store";

describe("Módulo 3: Webhook WhatsApp & Proteção Anti-Fraude", () => {
  it("deduplica eventos repetidos e rejeita comprovante de Pix por imagem", () => {
    const restId = getDemoStore().restaurants[0].id;
    const evId = `wa-evt-${Date.now()}`;

    const r1 = processInboundWhatsAppMessage({
      provider: "evolution",
      external_event_id: evId,
      restaurant_id: restId,
      customer_phone: "5511955554444",
      customer_name: "Carlos",
      message_type: "IMAGE",
    });

    expect(r1.deduplicated).toBe(false);
    expect(r1.replyText).toContain("sistema bancário");

    const r2 = processInboundWhatsAppMessage({
      provider: "evolution",
      external_event_id: evId,
      restaurant_id: restId,
      customer_phone: "5511955554444",
      customer_name: "Carlos",
      message_type: "IMAGE",
    });
    expect(r2.deduplicated).toBe(true);
  });

  it("dispara transbordo humano quando cliente solicita atendente", () => {
    const restId = getDemoStore().restaurants[0].id;
    const r = processInboundWhatsAppMessage({
      provider: "meta",
      external_event_id: `wa-handoff-${Date.now()}`,
      restaurant_id: restId,
      customer_phone: "5511944443333",
      customer_name: "Fernanda",
      message_type: "TEXT",
      text: "Quero falar com um atendente humano por favor",
    });

    expect(r.conversation?.mode).toBe("HUMAN_WAITING");
    expect(r.conversation?.state).toBe("HUMAN_HANDOFF");
  });
});

describe("Módulo 1: Pausa Rápida e Conflito 409", () => {
  it("bloqueia checkout com erro 409 quando item está pausado", () => {
    const store = getDemoStore();
    const coca = store.categories
      .flatMap((c) => c.items)
      .find((i) => i.id === "item-coca-lata")!;

    coca.is_available = false;
    try {
      expect(() =>
        createOrderAtomic(
          {
            restaurant_id: store.restaurants[0].id,
            fulfillment_type: "TAKEOUT",
            customer: { name: "Teste", phone: "11999990000" },
            payment_method: "PIX_ONLINE",
            source: "PWA",
            items: [{ menu_item_id: "item-coca-lata", quantity: 1, fractions: [], options: [] }],
          },
          `paused-test-${Date.now()}`
        )
      ).toThrowError(DomainError);
    } finally {
      coca.is_available = true;
    }
  });
});
