import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FoodService SaaS — Cardápio Digital, KDS & WhatsApp IA",
  description: "Plataforma multi-restaurante com cardápio PWA, KDS em tempo real e atendimento inteligente via WhatsApp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
