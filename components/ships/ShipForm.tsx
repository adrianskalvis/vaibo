"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RocketLaunch } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { submitShip } from "@/lib/actions/ships";
import { shipsLeftText } from "@/lib/ships/limits";

const field = "min-h-11 w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";
const EMPTY_FORM = { title: "", description: "", repoUrl: "", demoUrl: "" };

// leftToday: cik projektu šodien vēl var iesniegt (null, ja nav zināms). Datubāze to pārbauda vēlreiz.
export function ShipFormButton({ clubId, leftToday }: { clubId?: string; leftToday: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState<number | null>(leftToday);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const limitReached = left !== null && left <= 0;
  const sheetTitle = done ? "Projekts iesniegts" : limitReached ? "Šodien vairs nevar iesniegt" : "Iesniegt projektu";

  // Agrāk pēc pirmās iesniegšanas logs palika stāvoklī "Iesniegts" un otru projektu iesniegt nevarēja līdz pārlādei.
  const startNew = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setDone(false);
  };
  const openForm = () => {
    startNew();
    setLeft(leftToday);
    setOpen(true);
  };

  return (
    <>
      <Button size="sm" onClick={openForm}>
        <RocketLaunch weight="fill" size={16} aria-hidden />
        Iesniegt projektu
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={sheetTitle}>
        {done ? (
          <div className="space-y-3 pb-4" role="status">
            <p className="text-muted">Kad administrators apstiprinās, saņemsi 50 XP un uzlīmi &quot;Ship it&quot;.</p>
            {left !== null && <p className="text-sm text-muted">{shipsLeftText(left)}</p>}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button onClick={() => setOpen(false)}>Aizvērt</Button>
              {!limitReached && (
                <Button variant="secondary" onClick={startNew}>
                  Iesniegt vēl vienu
                </Button>
              )}
            </div>
          </div>
        ) : limitReached ? (
          <div className="space-y-3 pb-4">
            <p className="text-text" data-testid="ships-left">
              {shipsLeftText(0)}
            </p>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Aizvērt
            </Button>
          </div>
        ) : (
          <form
            className="space-y-3 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await submitShip({ ...form, clubId });
                if (!res.ok) return setError(res.error ?? "Neizdevās.");
                setLeft(res.data?.leftToday ?? null);
                setDone(true);
                router.refresh();
              });
            }}
          >
            <label className="block text-sm font-medium" htmlFor="s-title">
              Nosaukums
            </label>
            <input id="s-title" value={form.title} onChange={set("title")} maxLength={80} className={field} placeholder="Laikapstākļu bots Discord serverim" />
            <label className="block text-sm font-medium" htmlFor="s-repo">
              GitHub saite
            </label>
            <input id="s-repo" value={form.repoUrl} onChange={set("repoUrl")} className={field} placeholder="https://github.com/tavs-vards/projekts" inputMode="url" />
            <label className="block text-sm font-medium" htmlFor="s-demo">
              Kur pamēģināt (nav obligāti)
            </label>
            <input id="s-demo" value={form.demoUrl} onChange={set("demoUrl")} className={field} placeholder="https://..." inputMode="url" />
            <label className="block text-sm font-medium" htmlFor="s-desc">
              Ko tas dara? Viens vai divi teikumi.
            </label>
            <textarea id="s-desc" value={form.description} onChange={set("description")} rows={3} maxLength={500} className={`${field} py-2`} />
            {error && (
              <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
                {error}
              </p>
            )}
            {left !== null && (
              <p className="pt-1 text-sm text-muted" data-testid="ships-left">
                {shipsLeftText(left)}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending ? "Sūtu" : "Iesniegt"}
            </Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
