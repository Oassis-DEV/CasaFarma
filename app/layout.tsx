import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CasaFarma Angola - Marketplace de Medicamentos e Saúde",
  description: "Marketplace regulado de saúde e farmácias em Angola em conformidade com o MINSA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
