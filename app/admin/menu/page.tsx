"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { UtensilsCrossed, Plus, Home, PauseCircle, PlayCircle } from "lucide-react";
import type { MenuCategory } from "@/lib/types/domain";

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const loadMenu = useCallback(async () => {
    const res = await fetch("/api/admin/menu");
    if (!res.ok) return;
    const data = await res.json();
    const cats: MenuCategory[] = data.categories ?? [];
    setCategories(cats);
    if (!categoryId && cats[0]) setCategoryId(cats[0].id);
  }, [categoryId]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  async function toggleAvailability(itemId: string, nextValue: boolean) {
    await fetch(`/api/admin/menu/items/${itemId}/availability`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: nextValue }),
    });
    await loadMenu();
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !price) return;
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_id: categoryId,
        name,
        description,
        base_price: Number(price),
      }),
    });
    if (res.ok) {
      setName("");
      setDescription("");
      setPrice("");
      await loadMenu();
    }
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-2.5">
          <UtensilsCrossed className="h-6 w-6 text-rose-600" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Gestão de Cardápio &amp; Pausa Rápida</h1>
            <p className="text-xs text-slate-500">
              Pause itens esgotados em 1 clique — bloqueia o checkout imediatamente
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/kds" className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white">
            KDS
          </Link>
          <Link href="/admin/tables" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            Mesas
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Home className="h-3.5 w-3.5" /> Início
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 p-4 md:grid-cols-3">
        <form onSubmit={handleCreateItem} className="h-fit rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Novo Produto</h2>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do prato/bebida"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição curta"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Preço (R$)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Adicionar ao Cardápio
          </button>
        </form>

        <div className="space-y-4 md:col-span-2">
          {categories.map((cat) => (
            <section key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-base font-bold text-slate-900">{cat.name}</h2>
              <div className="divide-y divide-slate-100">
                {cat.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{item.name}</span>
                        {!item.is_available && (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                            ESGOTADO
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleAvailability(item.id, !item.is_available)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                        item.is_available
                          ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      {item.is_available ? (
                        <>
                          <PauseCircle className="h-4 w-4" /> Pausar
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-4 w-4" /> Reativar
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
