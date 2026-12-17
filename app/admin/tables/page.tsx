"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, RefreshCw, Plus, CheckCircle2, ExternalLink, Home } from "lucide-react";

interface TableRow {
  id: string;
  table_number: string;
  label: string;
  qr_token: string;
  daily_pin: string | null;
  qr_url: string;
  open_orders_count: number;
  open_tab_total: number;
}

export default function AdminTablesPage() {
  const [tables, setTables] = useState<TableRow[]>([]);
  const [tableNumber, setTableNumber] = useState("");
  const [label, setLabel] = useState("");

  const loadTables = useCallback(async () => {
    const res = await fetch("/api/admin/tables");
    if (!res.ok) return;
    const data = await res.json();
    setTables(data.tables ?? []);
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  async function postAction(payload: Record<string, unknown>) {
    await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await loadTables();
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-2.5">
          <QrCode className="h-6 w-6 text-amber-600" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Mesas, QR Codes &amp; Comandas</h1>
            <p className="text-xs text-slate-500">
              PIN diário antifraude, link de QR Code por mesa e fechamento de comanda
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/kds" className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white">
            KDS
          </Link>
          <Link href="/admin/menu" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            Cardápio
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Home className="h-3.5 w-3.5" /> Início
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 p-4 md:grid-cols-3">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tableNumber.trim() || !label.trim()) return;
            await postAction({ action: "create", table_number: tableNumber, label });
            setTableNumber("");
            setLabel("");
          }}
          className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <h2 className="text-sm font-bold text-slate-900">Cadastrar Nova Mesa</h2>
          <input
            required
            type="text"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="Número (ex: 05)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            required
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Identificação (ex: Mesa 05 - Varanda)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Gerar Mesa &amp; QR Token
          </button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 md:col-span-2">
          {tables.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">{t.label}</h3>
                  <p className="text-xs text-slate-500">PIN Diário: <strong>{t.daily_pin ?? "Desativado"}</strong></p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                  {t.open_orders_count} abertos
                </span>
              </div>

              <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                <div>Comanda pendente: <strong>{t.open_tab_total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong></div>
                <Link
                  href={t.qr_url}
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline"
                >
                  Abrir cardápio desta mesa <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void postAction({ action: "rotate_pin", table_id: t.id })}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Novo PIN
                </button>
                <button
                  type="button"
                  disabled={t.open_orders_count === 0}
                  onClick={() => void postAction({ action: "close_tab", table_id: t.id })}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Fechar Comanda
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
