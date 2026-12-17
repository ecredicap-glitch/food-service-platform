import Link from "next/link";
import {
  ChefHat,
  MessageSquare,
  ShoppingBag,
  ShieldCheck,
  UtensilsCrossed,
  QrCode,
  Building2,
  ArrowRight,
} from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <div className="mb-10 flex flex-col gap-3">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
            Plataforma Multi-Restaurante • MVP Funcional Completo
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Ecossistema Food Service
          </h1>
          <p className="max-w-2xl text-slate-600">
            Cardápio Digital PWA estilo iFood, Gestor de Pedidos KDS, Gestão de Cardápio/Mesas, Central WhatsApp (IA + Transbordo) e Painel Superadmin SaaS.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              Loja modelo <strong>Pizzaria do Chef</strong> (meio a meio, adicionais, frete e Pix).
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
              Kanban em tempo real, alerta sonoro, despacho de motoboy e impressão.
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
              Central WhatsApp
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Atendimento IA, simulador de webhook e transbordo humano com lock otimista.
            </p>
          </Link>

          <Link
            href="/admin/menu"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-rose-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <UtensilsCrossed className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Gestão de Cardápio
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pausa rápida em 1 clique e cadastro de novos produtos.
            </p>
          </Link>

          <Link
            href="/admin/tables"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-amber-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <QrCode className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Mesas &amp; QR Codes
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Geração de QR tokens, PIN diário antifraude e fechamento de comandas.
            </p>
          </Link>

          <Link
            href="/master"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-violet-300 hover:shadow-md"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Building2 className="h-6 w-6" />
            </div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Superadmin SaaS
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              GMV consolidado, receita de split e onboarding de novos restaurantes.
            </p>
          </Link>

          <Link
            href="/r/pizzaria-do-chef?table=11111111-1111-4111-8111-111111111104"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-amber-300 hover:shadow-md sm:col-span-2 lg:col-span-3"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  Testar Pedido na Mesa 04 (QR Code + PIN 1234)
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </h2>
                <p className="text-sm text-slate-600">
                  Simule a leitura do QR Code na mesa com taxa de serviço de 10% e pagamento na comanda.
                </p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </main>
  );
}
