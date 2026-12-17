import { z } from "zod";

export type FractionPricingStrategy = "HIGHEST_PRICE" | "AVERAGE_PRICE" | "PROPORTIONAL_SUM";
export type DeliveryPricingMode = "RADIUS" | "NEIGHBORHOOD" | "HYBRID";
export type FulfillmentType = "DELIVERY" | "TAKEOUT" | "DINE_IN";
export type PaymentMethod =
  | "PIX_ONLINE"
  | "CARD_ONLINE"
  | "CASH_ON_DELIVERY"
  | "CARD_ON_DELIVERY"
  | "PAY_AT_TABLE";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";
export type OrderSource = "PWA" | "WHATSAPP" | "POS";
export type WaConversationMode = "BOT" | "HUMAN_WAITING" | "HUMAN_ACTIVE";
export type WaConversationState =
  | "GREETING"
  | "BROWSING"
  | "BUILDING_CART"
  | "COLLECTING_FULFILLMENT"
  | "COLLECTING_PAYMENT"
  | "HUMAN_HANDOFF"
  | "COMPLETED";

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  contact_phone: string;
  primary_color: string;
  logo_url?: string;
  banner_url?: string;
  latitude: number;
  longitude: number;
  timezone: string;
  fraction_pricing_strategy: FractionPricingStrategy;
  financial_settlement_model: "DIRECT_ACCOUNT" | "PLATFORM_SPLIT";
  platform_fee_percent: number;
  delivery_pricing_mode: DeliveryPricingMode;
  max_delivery_radius_km: number;
  min_order_amount: number;
  free_delivery_above: number | null;
  service_fee_percent: number;
  auto_accept_orders: boolean;
  require_online_heartbeat: boolean;
  is_open: boolean;
  is_active: boolean;
  last_heartbeat_at: string;
}

export interface OptionItem {
  id: string;
  option_group_id: string;
  name: string;
  description?: string;
  additional_price: number;
  is_available: boolean;
  sort_order: number;
}

export interface OptionGroup {
  id: string;
  menu_item_id: string;
  title: string;
  min_quantity: number;
  max_quantity: number;
  free_quantity: number;
  allow_repetition: boolean;
  is_fraction_selector: boolean;
  sort_order: number;
  items: OptionItem[];
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description: string;
  base_price: number;
  image_url?: string;
  is_available: boolean;
  is_combo: boolean;
  max_fractions: number;
  preparation_minutes: number;
  allergen_tags: string[];
  sort_order: number;
  option_groups: OptionGroup[];
}

export interface MenuCategory {
  id: string;
  restaurant_id: string;
  name: string;
  description?: string;
  sort_order: number;
  is_active: boolean;
  items: MenuItem[];
}

export interface DeliveryZone {
  id: string;
  restaurant_id: string;
  zone_type: "RADIUS_TIER" | "NEIGHBORHOOD";
  neighborhood_name?: string;
  min_km?: number;
  max_km?: number;
  fee: number;
  estimated_minutes: number;
  is_active: boolean;
}

export interface RestaurantTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  label: string;
  qr_token: string;
  daily_pin: string | null;
  allow_shared_tab: boolean;
  is_active: boolean;
}

export interface Driver {
  id: string;
  restaurant_id: string;
  name: string;
  phone: string;
  vehicle_type: string;
  is_available: boolean;
}

export interface Coupon {
  id: string;
  restaurant_id: string;
  code: string;
  discount_type: "PERCENT" | "FIXED" | "FREE_DELIVERY";
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  current_uses: number;
  is_active: boolean;
}

export interface OrderItemSnapshot {
  id: string;
  menu_item_id: string;
  item_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  total_price: number;
  fractions_snapshot: Array<{
    option_item_id: string;
    name: string;
    ratio: number;
    price: number;
    notes?: string;
  }>;
  options_snapshot: Array<{
    option_item_id: string;
    name: string;
    quantity: number;
    unit_price: number;
  }>;
  notes?: string;
}

export interface Order {
  id: string;
  restaurant_id: string;
  display_code: string;
  customer_name: string;
  customer_phone: string;
  customer_session_token: string;
  fulfillment_type: FulfillmentType;
  table_id?: string;
  table_number?: string;
  driver_id?: string;
  driver_name?: string;
  delivery_code?: string;
  pickup_pin?: string;
  delivery_address?: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    zip_code: string;
    latitude?: number;
    longitude?: number;
  };
  subtotal: number;
  delivery_fee: number;
  service_fee: number;
  discount_amount: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  change_for?: number;
  status: OrderStatus;
  estimated_minutes: number;
  pix_qr_code?: string;
  pix_copy_paste?: string;
  source: OrderSource;
  idempotency_key: string;
  items: OrderItemSnapshot[];
  created_at: string;
  updated_at: string;
  confirmed_at?: string;
  cancellation_reason?: string;
}

export interface WhatsAppMessage {
  id: string;
  conversation_id: string;
  direction: "INBOUND" | "OUTBOUND";
  sender_type: "CUSTOMER" | "BOT" | "HUMAN_AGENT" | "SYSTEM";
  message_type: "TEXT" | "AUDIO" | "IMAGE" | "INTERACTIVE" | "TEMPLATE";
  content: string;
  transcript?: string;
  created_at: string;
}

export interface WhatsAppConversation {
  id: string;
  restaurant_id: string;
  customer_phone: string;
  customer_name: string;
  state: WaConversationState;
  mode: WaConversationMode;
  assigned_agent_id: string | null;
  cart_snapshot: unknown[];
  messages: WhatsAppMessage[];
  updated_at: string;
}

export const CreateOrderSchema = z.object({
  restaurant_id: z.string().min(1),
  fulfillment_type: z.enum(["DELIVERY", "TAKEOUT", "DINE_IN"]),
  customer: z.object({
    name: z.string().min(2, "Informe seu nome"),
    phone: z.string().min(10, "Informe WhatsApp com DDD"),
  }),
  table_qr_token: z.string().optional(),
  table_pin: z.string().optional(),
  delivery_address: z
    .object({
      street: z.string().min(2),
      number: z.string().min(1),
      complement: z.string().optional(),
      neighborhood: z.string().min(2),
      zip_code: z.string().min(5),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
    })
    .optional(),
  coupon_code: z.string().optional(),
  payment_method: z.enum([
    "PIX_ONLINE",
    "CARD_ONLINE",
    "CASH_ON_DELIVERY",
    "CARD_ON_DELIVERY",
    "PAY_AT_TABLE",
  ]),
  change_for: z.number().positive().optional(),
  source: z.enum(["PWA", "WHATSAPP", "POS"]).default("PWA"),
  items: z
    .array(
      z.object({
        menu_item_id: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().max(300).optional(),
        fractions: z
          .array(
            z.object({
              option_item_id: z.string().min(1),
              ratio: z.number().positive().max(1),
              notes: z.string().max(150).optional(),
            })
          )
          .default([]),
        options: z
          .array(
            z.object({
              option_item_id: z.string().min(1),
              quantity: z.number().int().min(1).max(20),
            })
          )
          .default([]),
      })
    )
    .min(1, "Adicione ao menos 1 item"),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
