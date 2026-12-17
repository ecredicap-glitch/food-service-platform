"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, DollarSign, ExternalLink, Home, Lock, Unlock, Plus } from "lucide-react";
import type { Restaurant } from "@/lib/types/domain";

interface TenantRow extends Restaurant {
  orders_count: number;
}

export default function MasterSuperadminPage() {
  const [metrics, setMetrics] = useState({
    total_gmv: 0,
    platform_revenue: 0,
    active_tenants: 0,
    total_orders: 0,
  });
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [phone, setPhone] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/master/tenants");
    if (!res.ok) return;
    const data = await res.json();
    setMetrics(data.metrics);
    setTenants(data.tenants ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function postAction(payload: Record<string, unknown>) {
    const res = await fetch("/api/master/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error?.message ?? "Erro na operação.");
      return;
    }
    await load();
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-6 w-6 text-violet-600" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Painel Superadmin SaaS</h1>
            <p className="text-xs text-slate-500">
              Onboarding multi-tenant, GMV consolidado, receita de split e bloqueio emergencial
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
        >
          <Home className="h-3.5 w-3.5" /> Início
        </Link>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-500">GMV Consolidado</div>
            <div className="mt-1 flex items-center gap-1 text-2xl font-bold text-slate-900">
              <DollarSign className="h-5 w-5 text-emerald-600" />
              {metrics.total_gmv.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-500">Receita Split</div>
            <div className="mt-1 text-2xl font-bold text-violet-600">
              {metrics.platform_revenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-500">Tenants Ativos</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.active_tenants}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-500">Pedidos Totais</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.total_orders}</div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await postAction({
                action: "create",
                name,
                slug: slug.toLowerCase().trim(),
                contact_phone: phone,
              });
              setName("");
              setSlug("");
              setPhone("");
            }}
            className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <h2 className="text-sm font-bold text-slate-900">Novo Restaurante (Tenant)</h2>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome (ex: Burger Lab)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Slug URL (ex: burger-lab)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="WhatsApp (ex: 5511999997777)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2.5 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Provisionar Restaurante
            </button>
          </form>

          <div className="space-y-3 md:col-span-2">
            {tenants.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{t.name}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
                      /r/{t.slug}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        t.is_active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {t.is_active ? "Ativo" : "Bloqueado"}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Modelo: {t.financial_settlement_model} ({t.platform_fee_percent}%) • Pedidos: {t.orders_count}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/r/${t.slug}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cardápio <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      void postAction({
                        action: "toggle_active",
                        restaurant_id: t.id,
                        is_active: !t.is_active,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
                      t.is_active
                        ? "bg-red-100 text-red-700 hover:bg-red-200"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {t.is_active ? (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Bloquear
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" /> Reativar
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
