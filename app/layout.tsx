import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { MotionProvider } from "@/components/MotionProvider";
import { NavProgress } from "@/components/shell/NavProgress";
import { Bricolage_Grotesque, Lexend } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
});

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: { default: "Vaibo", template: "%s | Vaibo" },
  description: "Grupas jauniešiem, kas programmē. Par projektiem dabū uzlīmes un balvas.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#15172B",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  return (
    <html lang="lv" className={`${bricolage.variable} ${lexend.variable} ${theme} h-full`}>
      <head>
        {/* Čata attēli, avatāri un Realtime nāk no Supabase: savienojums sākas jau ar HTML (punkts 34). */}
        {process.env.NEXT_PUBLIC_SUPABASE_URL && <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} />}
      </head>
      <body className="min-h-full">
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
