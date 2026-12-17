import type {
  Coupon,
  DeliveryZone,
  FractionPricingStrategy,
  FulfillmentType,
  OptionGroup,
  OrderStatus,
  Restaurant,
} from "@/lib/types/domain";

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateFractionBasePrice(
  strategy: FractionPricingStrategy,
  fractions: Array<{ price: number; ratio: number }>
): number {
  if (fractions.length === 0) {
    throw new Error("Nenhuma fração informada para cálculo.");
  }
  const ratioSum = fractions.reduce((acc, f) => acc + f.ratio, 0);
  if (Math.abs(ratioSum - 1) > 0.02) {
    throw new Error("A soma das frações deve ser igual a 1.0.");
  }

  switch (strategy) {
    case "HIGHEST_PRICE":
      return roundMoney(Math.max(...fractions.map((f) => f.price)));
    case "AVERAGE_PRICE":
      return roundMoney(fractions.reduce((acc, f) => acc + f.price, 0) / fractions.length);
    case "PROPORTIONAL_SUM":
      return roundMoney(fractions.reduce((acc, f) => acc + f.price * f.ratio, 0));
  }
}

export function calculateOptionGroupPrice(
  group: OptionGroup,
  selections: Array<{ option_item_id: string; quantity: number }>
): number {
  const totalSelected = selections.reduce((sum, s) => sum + s.quantity, 0);
  if (totalSelected < group.min_quantity) {
    throw new Error(`Selecione ao menos ${group.min_quantity} opção(ões) em "${group.title}".`);
  }
  if (totalSelected > group.max_quantity) {
    throw new Error(`Limite máximo de ${group.max_quantity} opção(ões) em "${group.title}".`);
  }

  if (!group.allow_repetition && selections.some((s) => s.quantity > 1)) {
    throw new Error(`Repetição não permitida no grupo "${group.title}".`);
  }

  const expandedPrices: number[] = [];
  for (const sel of selections) {
    const opt = group.items.find((i) => i.id === sel.option_item_id);
    if (!opt || !opt.is_available) {
      throw new Error(`Opcional indisponível no grupo "${group.title}".`);
    }
    for (let i = 0; i < sel.quantity; i++) {
      expandedPrices.push(opt.additional_price);
    }
  }

  // Os `free_quantity` itens mais baratos são isentos; o restante é cobrado integralmente.
  expandedPrices.sort((a, b) => a - b);
  const chargeable = expandedPrices.slice(group.free_quantity);
  return roundMoney(chargeable.reduce((sum, p) => sum + p, 0));
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return roundMoney(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function calculateDeliveryQuote(
  restaurant: Restaurant,
  zones: DeliveryZone[],
  input: {
    neighborhood?: string;
    latitude?: number;
    longitude?: number;
    subtotal?: number;
  }
): { deliverable: boolean; fee: number; estimated_minutes: number; distance_km?: number; reason?: string } {
  const activeZones = zones.filter((z) => z.restaurant_id === restaurant.id && z.is_active);
  const freeDelivery =
    restaurant.free_delivery_above !== null &&
    (input.subtotal ?? 0) >= restaurant.free_delivery_above;

  if (
    (restaurant.delivery_pricing_mode === "NEIGHBORHOOD" ||
      restaurant.delivery_pricing_mode === "HYBRID") &&
    input.neighborhood
  ) {
    const target = normalizeText(input.neighborhood);
    const match = activeZones.find(
      (z) =>
        z.zone_type === "NEIGHBORHOOD" &&
        z.neighborhood_name &&
        normalizeText(z.neighborhood_name) === target
    );
    if (match) {
      return {
        deliverable: true,
        fee: freeDelivery ? 0 : match.fee,
        estimated_minutes: match.estimated_minutes,
      };
    }
    if (restaurant.delivery_pricing_mode === "NEIGHBORHOOD") {
      return {
        deliverable: false,
        fee: 0,
        estimated_minutes: 0,
        reason: "Bairro fora da área de entrega.",
      };
    }
  }

  if (input.latitude !== undefined && input.longitude !== undefined) {
    const distance = haversineDistanceKm(
      restaurant.latitude,
      restaurant.longitude,
      input.latitude,
      input.longitude
    );
    if (distance > restaurant.max_delivery_radius_km) {
      return {
        deliverable: false,
        fee: 0,
        estimated_minutes: 0,
        distance_km: distance,
        reason: "Endereço fora do raio máximo de entrega.",
      };
    }
    const tier = activeZones.find(
      (z) =>
        z.zone_type === "RADIUS_TIER" &&
        distance >= (z.min_km ?? 0) &&
        distance <= (z.max_km ?? restaurant.max_delivery_radius_km)
    );
    if (tier) {
      return {
        deliverable: true,
        fee: freeDelivery ? 0 : tier.fee,
        estimated_minutes: tier.estimated_minutes,
        distance_km: distance,
      };
    }
  }

  // Fallback para primeira faixa ativa quando geolocalização não for informada em modo híbrido/demo
  const fallback = activeZones[0];
  if (fallback) {
    return {
      deliverable: true,
      fee: freeDelivery ? 0 : fallback.fee,
      estimated_minutes: fallback.estimated_minutes,
    };
  }

  return {
    deliverable: false,
    fee: 0,
    estimated_minutes: 0,
    reason: "Nenhuma zona de entrega configurada.",
  };
}

export function calculateCouponDiscount(
  coupon: Coupon,
  subtotal: number,
  deliveryFee: number
): number {
  if (!coupon.is_active) {
    throw new Error("Cupom inativo.");
  }
  if (coupon.max_uses !== null && coupon.current_uses >= coupon.max_uses) {
    throw new Error("Limite de uso do cupom atingido.");
  }
  if (subtotal < coupon.min_order_amount) {
    throw new Error(`Cupom válido apenas para pedidos a partir de R$ ${coupon.min_order_amount.toFixed(2)}.`);
  }

  switch (coupon.discount_type) {
    case "PERCENT":
      return roundMoney(Math.min(subtotal, subtotal * (coupon.discount_value / 100)));
    case "FIXED":
      return roundMoney(Math.min(subtotal, coupon.discount_value));
    case "FREE_DELIVERY":
      return roundMoney(deliveryFee);
  }
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED"],
  OUT_FOR_DELIVERY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function isValidOrderTransition(
  current: OrderStatus,
  next: OrderStatus,
  fulfillmentType: FulfillmentType
): boolean {
  if (!VALID_TRANSITIONS[current].includes(next)) {
    return false;
  }
  if (next === "OUT_FOR_DELIVERY" && fulfillmentType !== "DELIVERY") {
    return false;
  }
  if (current === "READY" && next === "COMPLETED" && fulfillmentType === "DELIVERY") {
    return false;
  }
  return true;
}
