import Link from "next/link";
import { ChefHat, MessageSquare, ShoppingBag, ShieldCheck, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <div className="mb-10 flex flex-col gap-3">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
            Plataforma Multi-Restaurante • MVP Funcional
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Ecossistema Food Service
          </h1>
          <p className="max-w-2xl text-slate-600">
            Cardápio Digital PWA estilo iFood, Gestor de Pedidos KDS em tempo real e Central de Atendimento WhatsApp (IA + Transbordo Humano) conectados ao mesmo motor de pedidos.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/r/pizzaria-do-chef"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-rose-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Cardápio Digital PWA
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Acesse a loja modelo <strong>Pizzaria do Chef</strong> (Delivery, Retirada e Mesa QR Code, pizza meio a meio, adicionais e Pix).
            </p>
          </Link>

          <Link
            href="/admin/kds"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ChefHat className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Painel KDS &amp; Cozinha
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Kanban em tempo real, alerta de SLA, pausa rápida de itens, impressão térmica e gestão de pedidos.
            </p>
          </Link>

          <Link
            href="/admin/whatsapp"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Central WhatsApp (IA + Humano)
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Simulador de webhook/conversa com o bot, fila de transbordo humano com lock otimista e devolução ao robô.
            </p>
          </Link>

          <Link
            href="/r/pizzaria-do-chef?table=11111111-1111-4111-8111-111111111104"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-amber-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Consumo na Mesa (QR Code)
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Teste o fluxo de QR Code da <strong>Mesa 04</strong> com validação de PIN diário e comanda compartilhada.
            </p>
          </Link>
        </div>
      </div>
    </main>
  );
}
