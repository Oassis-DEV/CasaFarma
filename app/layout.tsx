import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/lib/cart/CartContext";

// Inter é uma fonte variável: um único ficheiro cobre todos os pesos usados
// na aplicação (400 a 900), evitando síntese de negrito nas páginas antigas.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  display: "swap",
  weight: ["500"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://casafarma.ao";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CasaFarma Angola - Marketplace de Medicamentos e Saúde",
    template: "%s | CasaFarma Angola",
  },
  description:
    "Marketplace regulado de saúde e farmácias em Angola em conformidade com o MINSA",
  applicationName: "CasaFarma Angola",
  openGraph: {
    type: "website",
    locale: "pt_AO",
    url: "/",
    siteName: "CasaFarma Angola",
    title: "CasaFarma Angola - Marketplace de Medicamentos e Saúde",
    description:
      "Marketplace regulado de saúde e farmácias em Angola em conformidade com o MINSA",
  },
  twitter: {
    card: "summary_large_image",
    title: "CasaFarma Angola - Marketplace de Medicamentos e Saúde",
    description:
      "Marketplace regulado de saúde e farmácias em Angola em conformidade com o MINSA",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B6B63",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" className={`${inter.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-surface text-ink font-sans">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
