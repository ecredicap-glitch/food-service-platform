import { describe, expect, it } from "vitest";
import {
  calculateCouponDiscount,
  calculateDeliveryQuote,
  calculateFractionBasePrice,
  calculateOptionGroupPrice,
  isValidOrderTransition,
} from "@/lib/domain/pricing";
import { createOrderAtomic, DomainError, transitionOrderStatus } from "@/lib/services/order-engine";
import { getDemoStore } from "@/lib/store/demo-store";
import type { OptionGroup } from "@/lib/types/domain";

describe("Módulo 1: Precificação de Catálogo", () => {
  it("calcula pizza meio a meio nas 3 estratégias", () => {
    const fractions = [
      { price: 54.9, ratio: 0.5 },
      { price: 64.9, ratio: 0.5 },
    ];
    expect(calculateFractionBasePrice("HIGHEST_PRICE", fractions)).toBe(64.9);
    expect(calculateFractionBasePrice("AVERAGE_PRICE", fractions)).toBe(59.9);
    expect(calculateFractionBasePrice("PROPORTIONAL_SUM", fractions)).toBe(59.9);
  });

  it("rejeita frações cuja soma não fecha 1.0", () => {
    expect(() =>
      calculateFractionBasePrice("HIGHEST_PRICE", [{ price: 50, ratio: 0.5 }])
    ).toThrow();
  });

  it("aplica free_quantity isentando os opcionais mais baratos", () => {
    const group: OptionGroup = {
      id: "og-1",
      menu_item_id: "item-1",
      title: "Molhos",
      min_quantity: 0,
      max_quantity: 3,
      free_quantity: 2,
      allow_repetition: false,
      is_fraction_selector: false,
      sort_order: 1,
      items: [
        { id: "m1", option_group_id: "og-1", name: "Aioli", additional_price: 3, is_available: true, sort_order: 1 },
        { id: "m2", option_group_id: "og-1", name: "BBQ", additional_price: 3, is_available: true, sort_order: 2 },
        { id: "m3", option_group_id: "og-1", name: "Trufado", additional_price: 5, is_available: true, sort_order: 3 },
      ],
    };

    expect(
      calculateOptionGroupPrice(group, [
        { option_item_id: "m1", quantity: 1 },
        { option_item_id: "m2", quantity: 1 },
        { option_item_id: "m3", quantity: 1 },
      ])
    ).toBe(5);
  });
});

describe("Módulo 2 & 5: Frete, Cupons e Motor de Pedidos", () => {
  it("calcula frete por bairro e aplica frete grátis acima do mínimo", () => {
    const store = getDemoStore();
    const rest = store.restaurants[0];

    const q1 = calculateDeliveryQuote(rest, store.deliveryZones, {
      neighborhood: "Bela Vista",
      subtotal: 60,
    });
    expect(q1.deliverable).toBe(true);
    expect(q1.fee).toBe(7.9);

    const q2 = calculateDeliveryQuote(rest, store.deliveryZones, {
      neighborhood: "Bela Vista",
      subtotal: 130,
    });
    expect(q2.fee).toBe(0);
  });

  it("aplica cupom percentual respeitando valor mínimo", () => {
    const store = getDemoStore();
    const coupon = store.coupons[0];
    expect(calculateCouponDiscount(coupon, 100, 10)).toBe(10);
  });

  it("cria pedido atomicamente com idempotência e valida PIN de mesa", () => {
    const key = `test-idem-${Date.now()}`;
    const order1 = createOrderAtomic(
      {
        restaurant_id: "00000000-0000-4000-8000-000000000001",
        fulfillment_type: "DELIVERY",
        customer: { name: "Ana Paula", phone: "11999991111" },
        delivery_address: {
          street: "Rua Augusta",
          number: "500",
          neighborhood: "Bela Vista",
          zip_code: "01305-000",
        },
        payment_method: "PIX_ONLINE",
        source: "PWA",
        items: [
          {
            menu_item_id: "item-pizza-grande",
            quantity: 1,
            fractions: [
              { option_item_id: "opt-calabresa", ratio: 0.5 },
              { option_item_id: "opt-4queijos", ratio: 0.5 },
            ],
            options: [{ option_item_id: "opt-borda-catupiry", quantity: 1 }],
          },
        ],
      },
      key
    );

    const order2 = createOrderAtomic(
      {
        restaurant_id: "00000000-0000-4000-8000-000000000001",
        fulfillment_type: "DELIVERY",
        customer: { name: "Ana Paula", phone: "11999991111" },
        delivery_address: {
          street: "Rua Augusta",
          number: "500",
          neighborhood: "Bela Vista",
          zip_code: "01305-000",
        },
        payment_method: "PIX_ONLINE",
        source: "PWA",
        items: [
          {
            menu_item_id: "item-pizza-grande",
            quantity: 1,
            fractions: [
              { option_item_id: "opt-calabresa", ratio: 0.5 },
              { option_item_id: "opt-4queijos", ratio: 0.5 },
            ],
            options: [{ option_item_id: "opt-borda-catupiry", quantity: 1 }],
          },
        ],
      },
      key
    );

    expect(order1.id).toBe(order2.id);
    expect(order1.total).toBe(84.8); // 64.9 + 12.0 + 7.9

    expect(() =>
      createOrderAtomic(
        {
          restaurant_id: "00000000-0000-4000-8000-000000000001",
          fulfillment_type: "DINE_IN",
          table_qr_token: "11111111-1111-4111-8111-111111111104",
          table_pin: "9999",
          customer: { name: "Mesa Errada", phone: "11999992222" },
          payment_method: "PAY_AT_TABLE",
          source: "PWA",
          items: [{ menu_item_id: "item-coca-lata", quantity: 1, fractions: [], options: [] }],
        },
        `bad-pin-${Date.now()}`
      )
    ).toThrowError(DomainError);
  });
});

describe("Módulo 4: Máquina de Estados do KDS", () => {
  it("valida transições de status e bloqueia atalhos inválidos", () => {
    expect(isValidOrderTransition("PENDING", "CONFIRMED", "DELIVERY")).toBe(true);
    expect(isValidOrderTransition("PENDING", "COMPLETED", "DELIVERY")).toBe(false);
    expect(isValidOrderTransition("READY", "OUT_FOR_DELIVERY", "TAKEOUT")).toBe(false);

    const updated = transitionOrderStatus("ord-demo-1001", "READY");
    expect(updated.status).toBe("READY");
  });
});
