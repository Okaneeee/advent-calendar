import type { Metadata } from "next";
import "./globals.css";
import { Snowfall } from "@/components/Snowfall";

export const metadata: Metadata = {
  title: "Ado Advent Dle — Calendrier de l'Avent",
  description:
    "Calendrier de l'Avent ludique façon Gamedle / Heardle sur l'univers d'Ado et de Noël, du 1er au 24 décembre.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-[#050918] text-slate-100 antialiased selection:bg-blue-500/40 selection:text-white">
        {/* Ambient radial midnight & electric-blue glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.22)_0%,_rgba(5,9,24,0.92)_55%,_#030612_100%)]"
        />
        <Snowfall />
        <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
      </body>
    </html>
  );
}
