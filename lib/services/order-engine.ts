import crypto from "crypto";
import {
  calculateCouponDiscount,
  calculateDeliveryQuote,
  calculateFractionBasePrice,
  calculateOptionGroupPrice,
  isValidOrderTransition,
  roundMoney,
} from "@/lib/domain/pricing";
import { getDemoStore } from "@/lib/store/demo-store";
import type {
  CreateOrderInput,
  MenuItem,
  Order,
  OrderItemSnapshot,
  OrderStatus,
} from "@/lib/types/domain";

export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
  }
}

export function findMenuItemById(restaurantId: string, menuItemId: string): MenuItem | undefined {
  const store = getDemoStore();
  for (const cat of store.categories) {
    if (cat.restaurant_id !== restaurantId || !cat.is_active) continue;
    const item = cat.items.find((i) => i.id === menuItemId);
    if (item) return item;
  }
  return undefined;
}

export function createOrderAtomic(
  rawInput: CreateOrderInput,
  idempotencyKey: string
): Order {
  const store = getDemoStore();
  const restaurant = store.restaurants.find((r) => r.id === rawInput.restaurant_id);
  if (!restaurant || !restaurant.is_active) {
    throw new DomainError("RESTAURANT_NOT_FOUND", "Restaurante não encontrado ou inativo.", 404);
  }
  if (!restaurant.is_open) {
    throw new DomainError("STORE_CLOSED", "O restaurante está fechado no momento.", 409);
  }
  if (restaurant.require_online_heartbeat) {
    const diffMs = Date.now() - new Date(restaurant.last_heartbeat_at).getTime();
    if (diffMs > 5 * 60 * 1000) {
      throw new DomainError("STORE_OFFLINE", "Cozinha temporariamente sem conexão.", 409);
    }
  }

  // Idempotência
  const existing = store.orders.find(
    (o) => o.restaurant_id === restaurant.id && o.idempotency_key === idempotencyKey
  );
  if (existing) return existing;

  // Validação de Mesa
  let tableId: string | undefined;
  let tableNumber: string | undefined;
  if (rawInput.fulfillment_type === "DINE_IN") {
    const table = store.tables.find(
      (t) =>
        t.restaurant_id === restaurant.id &&
        t.qr_token === rawInput.table_qr_token &&
        t.is_active
    );
    if (!table) {
      throw new DomainError("INVALID_TABLE_QR", "QR Code da mesa inválido.", 422);
    }
    if (table.daily_pin && rawInput.table_pin !== table.daily_pin) {
      throw new DomainError("INVALID_TABLE_PIN", "PIN da mesa incorreto.", 422);
    }
    tableId = table.id;
    tableNumber = table.table_number;
  }

  // Montagem e recálculo estrito dos itens
  let subtotal = 0;
  let maxPrep = 20;
  const itemSnapshots: OrderItemSnapshot[] = [];

  for (const reqItem of rawInput.items) {
    const menuItem = findMenuItemById(restaurant.id, reqItem.menu_item_id);
    if (!menuItem || !menuItem.is_available) {
      throw new DomainError(
        "ITEM_UNAVAILABLE",
        `O item "${menuItem?.name ?? reqItem.menu_item_id}" está indisponível.`,
        409
      );
    }
    maxPrep = Math.max(maxPrep, menuItem.preparation_minutes);

    let baseUnitPrice = menuItem.base_price;
    const fractionsSnapshot: OrderItemSnapshot["fractions_snapshot"] = [];

    if (menuItem.max_fractions > 1) {
      const fractionGroup = menuItem.option_groups.find((g) => g.is_fraction_selector);
      if (!fractionGroup || reqItem.fractions.length === 0) {
        throw new DomainError("FRACTION_REQUIRED", `Escolha os sabores de "${menuItem.name}".`, 422);
      }
      if (reqItem.fractions.length > menuItem.max_fractions) {
        throw new DomainError("TOO_MANY_FRACTIONS", "Quantidade de sabores excede o permitido.", 422);
      }
      const fractionCalcInput = reqItem.fractions.map((f) => {
        const opt = fractionGroup.items.find((i) => i.id === f.option_item_id);
        if (!opt || !opt.is_available) {
          throw new DomainError("OPTION_UNAVAILABLE", "Sabor escolhido indisponível.", 409);
        }
        fractionsSnapshot.push({
          option_item_id: opt.id,
          name: opt.name,
          ratio: f.ratio,
          price: opt.additional_price,
          notes: f.notes,
        });
        return { price: opt.additional_price, ratio: f.ratio };
      });
      baseUnitPrice = calculateFractionBasePrice(
        restaurant.fraction_pricing_strategy,
        fractionCalcInput
      );
    }

    let optionsPrice = 0;
    const optionsSnapshot: OrderItemSnapshot["options_snapshot"] = [];
    for (const group of menuItem.option_groups) {
      if (group.is_fraction_selector) continue;
      const groupSelections = reqItem.options.filter((sel) =>
        group.items.some((gi) => gi.id === sel.option_item_id)
      );
      optionsPrice += calculateOptionGroupPrice(group, groupSelections);
      for (const sel of groupSelections) {
        const opt = group.items.find((gi) => gi.id === sel.option_item_id)!;
        optionsSnapshot.push({
          option_item_id: opt.id,
          name: opt.name,
          quantity: sel.quantity,
          unit_price: opt.additional_price,
        });
      }
    }

    const unitTotal = roundMoney(baseUnitPrice + optionsPrice);
    const lineTotal = roundMoney(unitTotal * reqItem.quantity);
    subtotal = roundMoney(subtotal + lineTotal);

    itemSnapshots.push({
      id: crypto.randomUUID(),
      menu_item_id: menuItem.id,
      item_name_snapshot: menuItem.name,
      unit_price_snapshot: unitTotal,
      quantity: reqItem.quantity,
      total_price: lineTotal,
      fractions_snapshot: fractionsSnapshot,
      options_snapshot: optionsSnapshot,
      notes: reqItem.notes,
    });
  }

  if (subtotal < restaurant.min_order_amount) {
    throw new DomainError(
      "MIN_ORDER_NOT_MET",
      `Pedido mínimo de R$ ${restaurant.min_order_amount.toFixed(2)}.`,
      422
    );
  }

  // Frete
  let deliveryFee = 0;
  let estimatedMinutes = maxPrep;
  if (rawInput.fulfillment_type === "DELIVERY") {
    if (!rawInput.delivery_address) {
      throw new DomainError("ADDRESS_REQUIRED", "Endereço obrigatório para delivery.", 422);
    }
    const quote = calculateDeliveryQuote(restaurant, store.deliveryZones, {
      neighborhood: rawInput.delivery_address.neighborhood,
      latitude: rawInput.delivery_address.latitude,
      longitude: rawInput.delivery_address.longitude,
      subtotal,
    });
    if (!quote.deliverable) {
      throw new DomainError("OUT_OF_DELIVERY_AREA", quote.reason ?? "Fora da área.", 422);
    }
    deliveryFee = quote.fee;
    estimatedMinutes = Math.max(estimatedMinutes, quote.estimated_minutes);
  }

  // Taxa de serviço na mesa
  const serviceFee =
    rawInput.fulfillment_type === "DINE_IN"
      ? roundMoney(subtotal * (restaurant.service_fee_percent / 100))
      : 0;

  // Cupom
  let discountAmount = 0;
  if (rawInput.coupon_code) {
    const coupon = store.coupons.find(
      (c) =>
        c.restaurant_id === restaurant.id &&
        c.code.toUpperCase() === rawInput.coupon_code!.trim().toUpperCase()
    );
    if (!coupon) {
      throw new DomainError("INVALID_COUPON", "Cupom não encontrado.", 422);
    }
    discountAmount = calculateCouponDiscount(coupon, subtotal, deliveryFee);
    coupon.current_uses += 1;
  }

  const total = roundMoney(Math.max(0, subtotal + deliveryFee + serviceFee - discountAmount));
  if (
    rawInput.payment_method === "CASH_ON_DELIVERY" &&
    rawInput.change_for !== undefined &&
    rawInput.change_for < total
  ) {
    throw new DomainError("INVALID_CHANGE", "Valor de troco menor que o total do pedido.", 422);
  }

  const seq = store.nextOrderSeq++;
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();

  const pixCopyPaste =
    rawInput.payment_method === "PIX_ONLINE"
      ? `00020126580014BR.GOV.BCB.PIX0136${orderId}5204000053039865406${total.toFixed(2)}5802BR5915PIZZARIA DO CHEF6009SAO PAULO6304ABCD`
      : undefined;

  const order: Order = {
    id: orderId,
    restaurant_id: restaurant.id,
    display_code: `#${seq}`,
    customer_name: rawInput.customer.name,
    customer_phone: rawInput.customer.phone,
    customer_session_token: crypto.randomUUID(),
    fulfillment_type: rawInput.fulfillment_type,
    table_id: tableId,
    table_number: tableNumber,
    delivery_code:
      rawInput.fulfillment_type === "DELIVERY"
        ? String(Math.floor(1000 + Math.random() * 9000))
        : undefined,
    pickup_pin:
      rawInput.fulfillment_type === "TAKEOUT"
        ? String(Math.floor(1000 + Math.random() * 9000))
        : undefined,
    delivery_address: rawInput.delivery_address,
    subtotal,
    delivery_fee: deliveryFee,
    service_fee: serviceFee,
    discount_amount: discountAmount,
    total,
    payment_method: rawInput.payment_method,
    payment_status: "PENDING",
    change_for: rawInput.change_for,
    status: restaurant.auto_accept_orders ? "CONFIRMED" : "PENDING",
    estimated_minutes: estimatedMinutes,
    pix_copy_paste: pixCopyPaste,
    pix_qr_code: pixCopyPaste,
    source: rawInput.source,
    idempotency_key: idempotencyKey,
    items: itemSnapshots,
    created_at: now,
    updated_at: now,
    confirmed_at: restaurant.auto_accept_orders ? now : undefined,
  };

  store.orders.unshift(order);
  return order;
}

export function transitionOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  options?: { driver_id?: string; cancellation_reason?: string }
): Order {
  const store = getDemoStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    throw new DomainError("ORDER_NOT_FOUND", "Pedido não encontrado.", 404);
  }

  if (!isValidOrderTransition(order.status, nextStatus, order.fulfillment_type)) {
    throw new DomainError(
      "INVALID_STATUS_TRANSITION",
      `Transição inválida de ${order.status} para ${nextStatus}.`,
      422
    );
  }

  if (nextStatus === "OUT_FOR_DELIVERY") {
    if (!options?.driver_id) {
      throw new DomainError("DRIVER_REQUIRED", "Selecione um entregador.", 422);
    }
    const driver = store.drivers.find((d) => d.id === options.driver_id);
    if (!driver) {
      throw new DomainError("DRIVER_NOT_FOUND", "Entregador não encontrado.", 404);
    }
    order.driver_id = driver.id;
    order.driver_name = driver.name;
  }

  if (nextStatus === "CANCELLED") {
    if (!options?.cancellation_reason?.trim()) {
      throw new DomainError("REASON_REQUIRED", "Informe o motivo do cancelamento.", 422);
    }
    order.cancellation_reason = options.cancellation_reason.trim();
    if (order.payment_status === "PAID") {
      order.payment_status = "REFUNDED";
    }
  }

  const now = new Date().toISOString();
  order.status = nextStatus;
  order.updated_at = now;
  if (nextStatus === "CONFIRMED" && !order.confirmed_at) {
    order.confirmed_at = now;
  }
  return order;
}
