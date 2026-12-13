// Vaibo Compilo smilškastes lapa (BACKLOG 31). Atveras tikai iframe ar sandbox="allow-scripts" lapā /compilo.
// Savas drošības galvenes: next.config.ts šo ceļu izslēdz no kopējām galvenēm.
import { runnerCsp, runnerHtml } from "@/lib/compilo/runner-html";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const vendorBase = `${new URL(request.url).origin}/compilo-vendor/`;
  return new Response(runnerHtml(vendorBase), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": runnerCsp(vendorBase),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    },
  });
}
