"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, Printer, ArrowRight, XCircle, ChefHat, Home } from "lucide-react";
import type { Driver, Order, OrderStatus } from "@/lib/types/domain";

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore audio errors
  }
}

export default function KdsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [selectedDrivers, setSelectedDrivers] = useState<Record<string, string>>({});
  const knownPendingRef = useRef<Set<string>>(new Set());

  const fetchOrders = useCallback(async () => {
    const res = await fetch("/api/admin/orders");
    if (!res.ok) return;
    const data = await res.json();
    const nextOrders: Order[] = data.orders ?? [];
    setOrders(nextOrders);
    setDrivers(data.drivers ?? []);

    const pendingIds = nextOrders.filter((o) => o.status === "PENDING").map((o) => o.id);
    const hasNew = pendingIds.some((id) => !knownPendingRef.current.has(id));
    if (hasNew && soundEnabled) {
      playChime();
    }
    knownPendingRef.current = new Set(pendingIds);
  }, [soundEnabled]);

  useEffect(() => {
    void fetchOrders();
    const id = setInterval(() => void fetchOrders(), 3000);
    return () => clearInterval(id);
  }, [fetchOrders]);

  async function updateStatus(
    orderId: string,
    status: OrderStatus,
    extra?: { driver_id?: string; cancellation_reason?: string }
  ) {
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...extra }),
    });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error?.message ?? "Erro ao atualizar pedido.");
      return;
    }
    await fetchOrders();
  }

  const columns: Array<{ title: string; statuses: OrderStatus[]; badge: string }> = [
    { title: "Novos", statuses: ["PENDING"], badge: "bg-amber-500" },
    { title: "Em Preparo", statuses: ["CONFIRMED", "PREPARING"], badge: "bg-blue-600" },
    { title: "Prontos / Em Rota", statuses: ["READY", "OUT_FOR_DELIVERY"], badge: "bg-emerald-600" },
    { title: "Concluídos", statuses: ["COMPLETED"], badge: "bg-slate-600" },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-6 py-4">
        <div className="flex items-center gap-3">
          <ChefHat className="h-6 w-6 text-rose-500" />
          <div>
            <h1 className="text-lg font-bold">KDS — Cozinha &amp; Expedição</h1>
            <p className="text-xs text-slate-400">Atualização automática a cada 3s</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSoundEnabled((v) => !v);
              if (!soundEnabled) playChime();
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              soundEnabled
                ? "bg-emerald-600 text-white"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {soundEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            {soundEnabled ? "Alerta Sonoro Ativo" : "Ativar Som"}
          </button>
          <Link
            href="/admin/whatsapp"
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Central WhatsApp
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Home className="h-3.5 w-3.5" /> Início
          </Link>
        </div>
      </header>

      <main className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((col) => {
          const colOrders = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section
              key={col.title}
              className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-3"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-bold uppercase tracking-wide">{col.title}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${col.badge}`}>
                  {colOrders.length}
                </span>
              </div>

              <div className="space-y-3">
                {colOrders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-xl border border-slate-700 bg-slate-900 p-3.5 shadow"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xl font-extrabold text-white">
                          {order.display_code}
                        </span>
                        <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                          {order.fulfillment_type}
                          {order.table_number ? ` • MESA ${order.table_number}` : ""}
                        </span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          order.payment_status === "PAID"
                            ? "bg-emerald-900/70 text-emerald-300"
                            : "bg-amber-900/70 text-amber-300"
                        }`}
                      >
                        {order.payment_method} ({order.payment_status})
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-slate-400">
                      {order.customer_name} • {order.customer_phone}
                    </div>

                    <div className="mt-3 space-y-1.5 border-y border-slate-800 py-2.5 text-sm">
                      {order.items.map((item) => (
                        <div key={item.id}>
                          <div className="font-semibold text-slate-100">
                            {item.quantity}x {item.item_name_snapshot}
                          </div>
                          {item.fractions_snapshot.length > 0 && (
                            <div className="text-xs text-slate-400">
                              {item.fractions_snapshot.map((f) => f.name).join(" / ")}
                            </div>
                          )}
                          {item.options_snapshot.length > 0 && (
                            <div className="text-xs text-slate-400">
                              + {item.options_snapshot.map((o) => `${o.quantity}x ${o.name}`).join(", ")}
                            </div>
                          )}
                          {item.notes && (
                            <div className="mt-1 rounded bg-yellow-300 px-2 py-0.5 text-xs font-bold text-slate-950">
                              OBS: {item.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {order.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(order.id, "CONFIRMED")}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500"
                        >
                          Aceitar <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {order.status === "CONFIRMED" && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(order.id, "PREPARING")}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500"
                        >
                          Iniciar Preparo <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {order.status === "PREPARING" && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(order.id, "READY")}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          Marcar Pronto <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {order.status === "READY" && order.fulfillment_type === "DELIVERY" && (
                        <div className="flex w-full gap-2">
                          <select
                            value={selectedDrivers[order.id] ?? drivers[0]?.id ?? ""}
                            onChange={(e) =>
                              setSelectedDrivers((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs"
                          >
                            {drivers.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              void updateStatus(order.id, "OUT_FOR_DELIVERY", {
                                driver_id: selectedDrivers[order.id] ?? drivers[0]?.id,
                              })
                            }
                            className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Despachar
                          </button>
                        </div>
                      )}
                      {((order.status === "READY" && order.fulfillment_type !== "DELIVERY") ||
                        order.status === "OUT_FOR_DELIVERY") && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(order.id, "COMPLETED")}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                        >
                          Concluir Pedido
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700"
                        title="Imprimir comanda"
                      >
                        <Printer className="h-4 w-4" />
                      </button>

                      {["PENDING", "CONFIRMED", "PREPARING"].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateStatus(order.id, "CANCELLED", {
                              cancellation_reason: "Cancelado pelo operador KDS",
                            })
                          }
                          className="rounded-lg bg-red-900/60 p-2 text-red-300 hover:bg-red-800"
                          title="Cancelar pedido"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
