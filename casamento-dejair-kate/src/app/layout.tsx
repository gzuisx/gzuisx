import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/figtree";
import "@fontsource/mrs-saint-delafield";
import "./globals.css";
import { coupleNames, wedding } from "@/config/wedding";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const description = `${wedding.occasion} de ${coupleNames} — ${wedding.anniversaryYears} anos de casamento. ${wedding.date.weekday}, ${wedding.date.long}, às ${wedding.date.time}, na ${wedding.venue.name} (${wedding.venue.city} – ${wedding.venue.state}).`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${coupleNames} · ${wedding.occasion}`,
  description,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    title: `${coupleNames} · ${wedding.date.short}`,
    description,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: `${coupleNames} à beira-mar` }],
  },
  twitter: { card: "summary_large_image" },
  // Lista fechada: não precisamos aparecer em buscadores.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#fbf3e4",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
