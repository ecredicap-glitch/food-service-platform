"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, UserCheck, Bot, Send, Home } from "lucide-react";
import type { WhatsAppConversation } from "@/lib/types/domain";

export default function WhatsAppCenterPage() {
  const [conversations, setConversations] = useState<WhatsAppConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [agentMsg, setAgentMsg] = useState("");
  const [simCustomerMsg, setSimCustomerMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/whatsapp/conversations");
    if (!res.ok) return;
    const data = await res.json();
    const list: WhatsAppConversation[] = data.conversations ?? [];
    setConversations(list);
    if (!selectedId && list[0]) setSelectedId(list[0].id);
  }, [selectedId]);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 3000);
    return () => clearInterval(id);
  }, [load]);

  const active = conversations.find((c) => c.id === selectedId) ?? conversations[0];

  async function callAction(payload: Record<string, unknown>) {
    await fetch("/api/admin/whatsapp/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await load();
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-6 w-6 text-emerald-600" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Central de Atendimento WhatsApp (IA + Transbordo)
            </h1>
            <p className="text-xs text-slate-500">
              Assuma conversas com lock otimista ou devolva para o bot a qualquer momento
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/kds"
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white"
          >
            Ir para KDS
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <Home className="h-3.5 w-3.5" /> Início
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 p-4 md:grid-cols-3">
        <aside className="rounded-2xl border border-slate-200 bg-white p-3">
          <h2 className="mb-2 px-1 text-xs font-bold uppercase text-slate-500">
            Conversas ({conversations.length})
          </h2>
          <div className="space-y-2">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  active?.id === conv.id
                    ? "border-emerald-500 bg-emerald-50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{conv.customer_name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      conv.mode === "HUMAN_WAITING"
                        ? "bg-amber-100 text-amber-800"
                        : conv.mode === "HUMAN_ACTIVE"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {conv.mode}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{conv.customer_phone}</div>
              </button>
            ))}
          </div>
        </aside>

        {active && (
          <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-slate-900">{active.customer_name}</h2>
                <span className="text-xs text-slate-500">
                  Estado: {active.state} • Modo: {active.mode}
                </span>
              </div>
              <div className="flex gap-2">
                {active.mode !== "HUMAN_ACTIVE" ? (
                  <button
                    type="button"
                    onClick={() =>
                      void callAction({ action: "takeover", conversation_id: active.id })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    <UserCheck className="h-4 w-4" /> Assumir Conversa
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void callAction({ action: "release", conversation_id: active.id })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    <Bot className="h-4 w-4" /> Devolver para Robô
                  </button>
                )}
              </div>
            </div>

            <div className="my-4 max-h-96 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {active.messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${
                    m.direction === "INBOUND"
                      ? "bg-slate-100 text-slate-900"
                      : "ml-auto bg-emerald-600 text-white"
                  }`}
                >
                  <div className="mb-0.5 text-[10px] font-bold uppercase opacity-75">
                    {m.sender_type}
                  </div>
                  {m.content}
                </div>
              ))}
            </div>

            {active.mode === "HUMAN_ACTIVE" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!agentMsg.trim()) return;
                  void callAction({
                    action: "send_agent_message",
                    conversation_id: active.id,
                    content: agentMsg,
                  });
                  setAgentMsg("");
                }}
                className="mb-3 flex gap-2"
              >
                <input
                  type="text"
                  value={agentMsg}
                  onChange={(e) => setAgentMsg(e.target.value)}
                  placeholder="Responder como atendente humano..."
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
                >
                  <Send className="h-4 w-4" /> Enviar
                </button>
              </form>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!simCustomerMsg.trim()) return;
                void callAction({
                  action: "simulate_customer_message",
                  conversation_id: active.id,
                  content: simCustomerMsg,
                });
                setSimCustomerMsg("");
              }}
              className="flex gap-2 rounded-xl bg-slate-50 p-2.5"
            >
              <input
                type="text"
                value={simCustomerMsg}
                onChange={(e) => setSimCustomerMsg(e.target.value)}
                placeholder='Simular cliente (ex: "Quero ver o cardápio" ou "Falar com atendente")'
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
              >
                Simular Cliente
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
