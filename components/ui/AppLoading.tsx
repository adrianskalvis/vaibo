import { MascotSlot } from "@/components/ui/MascotSlot";

// Ielāde lietotnes lapās. Vaibiņš klausās mūziku un viegli šūpojas (izslēgts ar prefers-reduced-motion).
// Tikai lapām bez notFound(): ar loading.tsx atbilde sākas ar 200 pirms notFound, un 404 statuss pazūd.
export function AppLoading() {
  return (
    <div className="grid flex-1 place-items-center p-6" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <MascotSlot mood="muzika" size={112} sway />
        <p className="text-sm text-muted">Ielādē</p>
      </div>
    </div>
  );
}
