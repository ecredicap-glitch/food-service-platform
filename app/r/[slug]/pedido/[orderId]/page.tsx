"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Copy, ArrowLeft, Sparkles } from "lucide-react";

interface TrackedOrder {
  id: string;
  display_code: string;
  status: string;
  payment_status: string;
  payment_method: string;
  fulfillment_type: string;
  estimated_minutes: number;
  total: number;
  pix_copy_paste?: string;
  delivery_code?: string;
  pickup_pin?: string;
  driver_name?: string;
  items: Array<{
    id: string;
    item_name_snapshot: string;
    quantity: number;
    total_price: number;
  }>;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Aguardando confirmação",
  CONFIRMED: "Pedido confirmado",
  PREPARING: "Em preparo na cozinha",
  READY: "Pronto!",
  OUT_FOR_DELIVERY: "Saiu para entrega",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
};

export default function OrderTrackingPage() {
  const params = useParams<{ slug: string; orderId: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [copied, setCopied] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!token) return;
    const res = await fetch(`/api/public/orders/${params.orderId}?token=${token}`);
    if (res.ok) {
      setOrder(await res.json());
    }
  }, [params.orderId, token]);

  useEffect(() => {
    void loadOrder();
    const id = setInterval(() => void loadOrder(), 4000);
    return () => clearInterval(id);
  }, [loadOrder]);

  async function simulatePixPayment() {
    if (!order) return;
    await fetch("/api/webhooks/payments/mock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_id: `mock-pix-${order.id}`,
        order_id: order.id,
      }),
    });
    await loadOrder();
  }

  if (!order) {
    return (
      <main className="mx-auto max-w-md p-6 text-center text-sm text-slate-600">
        Carregando acompanhamento do pedido...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 py-6 px-4">
      <div className="mx-auto max-w-md rounded-2xl bg-white p-5 shadow-sm">
        <Link
          href={`/r/${params.slug}`}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao cardápio
        </Link>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500">Pedido</span>
            <h1 className="text-2xl font-bold text-slate-900">{order.display_code}</h1>
          </div>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">
            {STATUS_LABEL[order.status] ?? order.status}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          <Clock className="h-4 w-4 text-rose-600" />
          Previsão estimada: <strong>{order.estimated_minutes} min</strong>
          {order.delivery_code && (
            <span className="ml-auto rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
              Cód. entrega: {order.delivery_code}
            </span>
          )}
          {order.pickup_pin && (
            <span className="ml-auto rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
              PIN retirada: {order.pickup_pin}
            </span>
          )}
        </div>

        {order.payment_method === "PIX_ONLINE" && order.payment_status === "PENDING" && order.pix_copy_paste && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <div className="text-xs font-bold text-amber-900">Aguardando pagamento Pix</div>
            <p className="mt-1 break-all rounded bg-white p-2 text-[11px] font-mono text-slate-600">
              {order.pix_copy_paste}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(order.pix_copy_paste!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copiado!" : "Copiar Pix"}
              </button>
              <button
                type="button"
                onClick={simulatePixPayment}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" /> Simular Pix Pago
              </button>
            </div>
          </div>
        )}

        {order.payment_status === "PAID" && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Pagamento confirmado!
          </div>
        )}

        <div className="mt-5 border-t border-slate-100 pt-4">
          <h2 className="mb-2 text-xs font-bold uppercase text-slate-500">Itens do pedido</h2>
          <div className="space-y-2 text-sm">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between">
                <span>
                  {item.quantity}x {item.item_name_snapshot}
                </span>
                <span className="font-semibold">
                  {item.total_price.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-100 pt-2 font-bold">
              <span>Total</span>
              <span>
                {order.total.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
