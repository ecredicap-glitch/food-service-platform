"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  X,
  MapPin,
  Clock,
  Utensils,
  Store,
  Bike,
  CheckCircle2,
} from "lucide-react";
import type {
  FulfillmentType,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Restaurant,
} from "@/lib/types/domain";

interface CartItem {
  cartId: string;
  menuItem: MenuItem;
  quantity: number;
  unitPrice: number;
  notes: string;
  fractions: Array<{ option_item_id: string; name: string; ratio: number; price: number }>;
  options: Array<{ option_item_id: string; name: string; quantity: number; unit_price: number }>;
}

interface InitialTable {
  qr_token: string;
  table_number: string;
  label: string;
  requires_pin: boolean;
}

function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MenuClient({
  restaurant,
  categories,
  initialTable,
}: {
  restaurant: Restaurant;
  categories: MenuCategory[];
  initialTable: InitialTable | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>(categories[0]?.id ?? "");
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Estado do modal de item
  const [itemQty, setItemQty] = useState(1);
  const [itemNotes, setItemNotes] = useState("");
  const [selectedFractions, setSelectedFractions] = useState<string[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});

  // Estado do checkout
  const [fulfillment, setFulfillment] = useState<FulfillmentType>(
    initialTable ? "DINE_IN" : "DELIVERY"
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tablePin, setTablePin] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("Bela Vista");
  const [zipCode, setZipCode] = useState("01310-100");
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [couponCode, setCouponCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialTable ? "PAY_AT_TABLE" : "PIX_ONLINE"
  );
  const [changeFor, setChangeFor] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("foodservice_customer");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name) setCustomerName(parsed.name);
        if (parsed.phone) setCustomerPhone(parsed.phone);
        if (parsed.street) setStreet(parsed.street);
        if (parsed.number) setNumber(parsed.number);
        if (parsed.neighborhood) setNeighborhood(parsed.neighborhood);
        if (parsed.zipCode) setZipCode(parsed.zipCode);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q)
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, search]);

  function openItemModal(item: MenuItem) {
    setSelectedItem(item);
    setItemQty(1);
    setItemNotes("");
    setSelectedFractions([]);
    setSelectedOptions({});
    setErrorMsg(null);
  }

  function computeSelectedItemUnitPrice(): number {
    if (!selectedItem) return 0;
    let base = selectedItem.base_price;

    if (selectedItem.max_fractions > 1) {
      const fg = selectedItem.option_groups.find((g) => g.is_fraction_selector);
      if (fg && selectedFractions.length > 0) {
        const prices = selectedFractions
          .map((id) => fg.items.find((i) => i.id === id)?.additional_price ?? 0);
        if (restaurant.fraction_pricing_strategy === "HIGHEST_PRICE") {
          base = Math.max(...prices);
        } else if (restaurant.fraction_pricing_strategy === "AVERAGE_PRICE") {
          base = prices.reduce((a, b) => a + b, 0) / prices.length;
        } else {
          const ratio = 1 / prices.length;
          base = prices.reduce((a, b) => a + b * ratio, 0);
        }
      }
    }

    let optsPrice = 0;
    for (const group of selectedItem.option_groups) {
      if (group.is_fraction_selector) continue;
      const expanded: number[] = [];
      for (const opt of group.items) {
        const q = selectedOptions[opt.id] ?? 0;
        for (let k = 0; k < q; k++) expanded.push(opt.additional_price);
      }
      expanded.sort((a, b) => a - b);
      optsPrice += expanded.slice(group.free_quantity).reduce((a, b) => a + b, 0);
    }

    return Math.round((base + optsPrice) * 100) / 100;
  }

  function canAddSelectedItem(): boolean {
    if (!selectedItem) return false;
    if (selectedItem.max_fractions > 1 && selectedFractions.length === 0) return false;
    for (const group of selectedItem.option_groups) {
      if (group.is_fraction_selector) continue;
      const total = group.items.reduce((s, o) => s + (selectedOptions[o.id] ?? 0), 0);
      if (total < group.min_quantity || total > group.max_quantity) return false;
    }
    return true;
  }

  function handleAddToCart() {
    if (!selectedItem || !canAddSelectedItem()) return;
    const fg = selectedItem.option_groups.find((g) => g.is_fraction_selector);
    const fractions =
      fg && selectedFractions.length > 0
        ? selectedFractions.map((id) => {
            const opt = fg.items.find((i) => i.id === id)!;
            return {
              option_item_id: opt.id,
              name: opt.name,
              ratio: Number((1 / selectedFractions.length).toFixed(4)),
              price: opt.additional_price,
            };
          })
        : [];

    const options: CartItem["options"] = [];
    for (const group of selectedItem.option_groups) {
      if (group.is_fraction_selector) continue;
      for (const opt of group.items) {
        const qty = selectedOptions[opt.id] ?? 0;
        if (qty > 0) {
          options.push({
            option_item_id: opt.id,
            name: opt.name,
            quantity: qty,
            unit_price: opt.additional_price,
          });
        }
      }
    }

    setCart((prev) => [
      ...prev,
      {
        cartId: crypto.randomUUID(),
        menuItem: selectedItem,
        quantity: itemQty,
        unitPrice: computeSelectedItemUnitPrice(),
        notes: itemNotes,
        fractions,
        options,
      },
    ]);
    setSelectedItem(null);
  }

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0),
    [cart]
  );

  const totalItemsCount = useMemo(
    () => cart.reduce((sum, c) => sum + c.quantity, 0),
    [cart]
  );

  async function fetchDeliveryQuote() {
    if (fulfillment !== "DELIVERY") {
      setDeliveryFee(0);
      return;
    }
    const res = await fetch("/api/public/delivery-quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurant_id: restaurant.id,
        neighborhood,
        subtotal: cartSubtotal,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setDeliveryFee(data.fee);
      setErrorMsg(null);
    } else {
      setDeliveryFee(0);
      setErrorMsg(data.error?.message ?? "Endereço fora da área de entrega.");
    }
  }

  useEffect(() => {
    if (isCheckoutOpen && fulfillment === "DELIVERY") {
      void fetchDeliveryQuote();
    } else if (fulfillment !== "DELIVERY") {
      setDeliveryFee(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCheckoutOpen, fulfillment, neighborhood, cartSubtotal]);

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      localStorage.setItem(
        "foodservice_customer",
        JSON.stringify({
          name: customerName,
          phone: customerPhone,
          street,
          number,
          neighborhood,
          zipCode,
        })
      );

      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          restaurant_id: restaurant.id,
          fulfillment_type: fulfillment,
          customer: { name: customerName, phone: customerPhone },
          table_qr_token: fulfillment === "DINE_IN" ? initialTable?.qr_token : undefined,
          table_pin: fulfillment === "DINE_IN" ? tablePin : undefined,
          delivery_address:
            fulfillment === "DELIVERY"
              ? { street, number, complement, neighborhood, zip_code: zipCode }
              : undefined,
          coupon_code: couponCode.trim() || undefined,
          payment_method: paymentMethod,
          change_for:
            paymentMethod === "CASH_ON_DELIVERY" && changeFor
              ? Number(changeFor)
              : undefined,
          source: "PWA",
          items: cart.map((c) => ({
            menu_item_id: c.menuItem.id,
            quantity: c.quantity,
            notes: c.notes || undefined,
            fractions: c.fractions.map((f) => ({
              option_item_id: f.option_item_id,
              ratio: f.ratio,
            })),
            options: c.options.map((o) => ({
              option_item_id: o.option_item_id,
              quantity: o.quantity,
            })),
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Não foi possível finalizar o pedido.");
        setSubmitting(false);
        return;
      }

      setCart([]);
      setIsCheckoutOpen(false);
      router.push(
        `/r/${restaurant.slug}/pedido/${data.order_id}?token=${data.customer_session_token}`
      );
    } catch {
      setErrorMsg("Erro de rede ao enviar pedido.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-24">
      <div className="mx-auto min-h-screen max-w-md bg-white shadow-sm">
        {/* Banner + Logo */}
        <div className="relative h-36 w-full bg-slate-800">
          {restaurant.banner_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={restaurant.banner_url}
              alt={restaurant.name}
              className="h-full w-full object-cover opacity-80"
            />
          )}
          <div className="absolute -bottom-7 left-4 flex items-end gap-3">
            {restaurant.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={restaurant.logo_url}
                alt={restaurant.name}
                className="h-16 w-16 rounded-2xl border-2 border-white object-cover shadow"
              />
            )}
          </div>
        </div>

        {/* Info da loja */}
        <div className="px-4 pt-9 pb-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-slate-900">{restaurant.name}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                restaurant.is_open
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {restaurant.is_open ? "Aberto agora" : "Fechado"}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> 35-50 min
            </span>
            <span>Pedido mín. {formatBRL(restaurant.min_order_amount)}</span>
            {initialTable && (
              <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                <Utensils className="h-3 w-3" /> {initialTable.label}
              </span>
            )}
          </div>

          {/* Busca */}
          <div className="relative mt-4">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pizza, burger, bebida..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-rose-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Carrossel Sticky de Categorias */}
        <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-slate-100 bg-white px-4 py-2.5">
          {categories.map((cat) => (
            <a
              key={cat.id}
              href={`#${cat.id}`}
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeCategory === cat.id
                  ? "bg-rose-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {cat.name}
            </a>
          ))}
        </div>

        {/* Lista de Produtos */}
        <div className="divide-y divide-slate-100 px-4">
          {filteredCategories.map((cat) => (
            <section key={cat.id} id={cat.id} className="py-4">
              <h2 className="mb-3 text-base font-bold text-slate-900">{cat.name}</h2>
              <div className="space-y-3">
                {cat.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.is_available}
                    onClick={() => openItemModal(item)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-rose-300 disabled:opacity-50"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-slate-900">{item.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {item.description}
                      </p>
                      <p className="mt-2 text-sm font-bold text-rose-600">
                        {item.max_fractions > 1
                          ? `A partir de ${formatBRL(
                              Math.min(
                                ...(item.option_groups
                                  .find((g) => g.is_fraction_selector)
                                  ?.items.map((o) => o.additional_price) ?? [0])
                              )
                            )}`
                          : formatBRL(item.base_price)}
                      </p>
                    </div>
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {item.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow">
                        <Plus className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Bottom Bar da Sacola */}
      {totalItemsCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 mx-auto max-w-md border-t border-slate-200 bg-white p-3 shadow-lg">
          <button
            type="button"
            onClick={() => setIsCheckoutOpen(true)}
            className="flex w-full items-center justify-between rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow transition hover:bg-rose-700"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Ver Sacola ({totalItemsCount})
            </span>
            <span>{formatBRL(cartSubtotal)}</span>
          </button>
        </div>
      )}

      {/* Modal de Customização do Item */}
      {selectedItem && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedItem.name}</h3>
                <p className="text-xs text-slate-500">{selectedItem.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {selectedItem.option_groups.map((group) => (
                <div key={group.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{group.title}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        group.min_quantity > 0 || group.is_fraction_selector
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {group.is_fraction_selector
                        ? `Até ${selectedItem.max_fractions} sabores`
                        : group.min_quantity > 0
                        ? "Obrigatório"
                        : "Opcional"}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {group.items.map((opt) => {
                      if (group.is_fraction_selector) {
                        const checked = selectedFractions.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedFractions((prev) =>
                                prev.includes(opt.id)
                                  ? prev.filter((x) => x !== opt.id)
                                  : prev.length < selectedItem.max_fractions
                                  ? [...prev, opt.id]
                                  : prev
                              );
                            }}
                            className={`flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-sm ${
                              checked
                                ? "border-rose-500 bg-rose-50"
                                : "border-slate-200"
                            }`}
                          >
                            <div>
                              <div className="font-medium">{opt.name}</div>
                              {opt.description && (
                                <div className="text-xs text-slate-500">{opt.description}</div>
                              )}
                            </div>
                            <span className="font-semibold text-slate-700">
                              {formatBRL(opt.additional_price)}
                            </span>
                          </button>
                        );
                      }

                      const qty = selectedOptions[opt.id] ?? 0;
                      const groupTotal = group.items.reduce(
                        (s, o) => s + (selectedOptions[o.id] ?? 0),
                        0
                      );

                      return (
                        <div
                          key={opt.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-sm"
                        >
                          <div>
                            <div className="font-medium">{opt.name}</div>
                            <div className="text-xs text-slate-500">
                              {opt.additional_price > 0
                                ? `+ ${formatBRL(opt.additional_price)}`
                                : "Grátis"}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOptions((prev) => ({
                                  ...prev,
                                  [opt.id]: Math.max(0, (prev[opt.id] ?? 0) - 1),
                                }))
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-4 text-center font-semibold">{qty}</span>
                            <button
                              type="button"
                              disabled={
                                groupTotal >= group.max_quantity ||
                                (!group.allow_repetition && qty >= 1)
                              }
                              onClick={() =>
                                setSelectedOptions((prev) => ({
                                  ...prev,
                                  [opt.id]: (prev[opt.id] ?? 0) + 1,
                                }))
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Observações
                </label>
                <input
                  type="text"
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  placeholder="Ex: Sem cebola, bem passada..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                  className="p-1"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-5 text-center text-sm font-bold">{itemQty}</span>
                <button
                  type="button"
                  onClick={() => setItemQty((q) => q + 1)}
                  className="p-1"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={!canAddSelectedItem()}
                onClick={handleAddToCart}
                className="flex-1 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white disabled:bg-slate-300"
              >
                Adicionar • {formatBRL(computeSelectedItemUnitPrice() * itemQty)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Checkout */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center">
          <form
            onSubmit={handleCheckoutSubmit}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold">Finalizar Pedido</h3>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Modalidade */}
            <div className="mb-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setFulfillment("DELIVERY")}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                  fulfillment === "DELIVERY"
                    ? "border-rose-600 bg-rose-50 text-rose-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Bike className="h-4 w-4" /> Delivery
              </button>
              <button
                type="button"
                onClick={() => setFulfillment("TAKEOUT")}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                  fulfillment === "TAKEOUT"
                    ? "border-rose-600 bg-rose-50 text-rose-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Store className="h-4 w-4" /> Retirada
              </button>
              <button
                type="button"
                disabled={!initialTable}
                onClick={() => setFulfillment("DINE_IN")}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold disabled:opacity-40 ${
                  fulfillment === "DINE_IN"
                    ? "border-rose-600 bg-rose-50 text-rose-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Utensils className="h-4 w-4" /> Mesa
              </button>
            </div>

            {/* Dados do Cliente */}
            <div className="space-y-2.5">
              <input
                required
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Seu nome completo"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="WhatsApp com DDD (ex: 11999998888)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              {fulfillment === "DINE_IN" && initialTable && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="font-semibold">{initialTable.label}</div>
                  {initialTable.requires_pin && (
                    <input
                      required
                      type="text"
                      value={tablePin}
                      onChange={(e) => setTablePin(e.target.value)}
                      placeholder="PIN da mesa (demo: 1234)"
                      className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm"
                    />
                  )}
                </div>
              )}

              {fulfillment === "DELIVERY" && (
                <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-rose-600" /> Endereço de Entrega
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      required
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Rua / Av."
                      className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                    <input
                      required
                      type="text"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      placeholder="Nº"
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="text"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Bairro (ex: Bela Vista)"
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                    <input
                      required
                      type="text"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      placeholder="CEP"
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                    placeholder="Complemento (Apto, bloco)"
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                </div>
              )}

              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Cupom de desconto (ex: PRIMEIRA10)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="PIX_ONLINE">Pix On-line (Confirmação automática)</option>
                  <option value="CARD_ONLINE">Cartão de Crédito On-line</option>
                  <option value="CASH_ON_DELIVERY">Dinheiro na Entrega/Retirada</option>
                  <option value="CARD_ON_DELIVERY">Cartão na Maquininha</option>
                  {fulfillment === "DINE_IN" && (
                    <option value="PAY_AT_TABLE">Pagar na Comanda da Mesa</option>
                  )}
                </select>
              </div>

              {paymentMethod === "CASH_ON_DELIVERY" && (
                <input
                  type="number"
                  step="0.01"
                  value={changeFor}
                  onChange={(e) => setChangeFor(e.target.value)}
                  placeholder="Troco para quanto? (ex: 100.00)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              )}
            </div>

            {/* Resumo */}
            <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatBRL(cartSubtotal)}</span>
              </div>
              {fulfillment === "DELIVERY" && (
                <div className="flex justify-between text-slate-600">
                  <span>Taxa de entrega</span>
                  <span>{formatBRL(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>Total estimado</span>
                <span>{formatBRL(cartSubtotal + deliveryFee)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Enviando pedido..." : "Confirmar Pedido"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
