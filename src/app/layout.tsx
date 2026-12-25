import type { Metadata, Viewport } from "next";
import { Readex_Pro } from "next/font/google";
import type { ReactNode } from "react";
import { BOOT_SCRIPT } from "@/ui/boot";
import { Shell } from "@/ui/Shell";
import "./globals.css";

/** One variable font for Arabic and Latin, so mixed lines keep one weight and rhythm. */
const readex = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-readex", display: "swap" });

export const metadata: Metadata = {
  title: "مخطِّط AOU | خطتك الدراسية في الجامعة العربية المفتوحة",
  description: "رتّب موادك على الترمات، احسب معدلك، واعرف هتتخرّج إمتى. Study planner for Computer Science, AI, Data Science, Cyber Security and Web Development students at the Arab Open University.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${readex.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
