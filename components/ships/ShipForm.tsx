"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RocketLaunch } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { submitShip } from "@/lib/actions/ships";

const field = "min-h-11 w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

export function ShipFormButton({ clubId }: { clubId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", repoUrl: "", demoUrl: "" });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <RocketLaunch weight="fill" size={16} aria-hidden />
        Iesniegt projektu
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Iesniegt projektu">
        {done ? (
          <div className="space-y-3 pb-4" role="status">
            <p className="font-display text-xl font-bold">Iesniegts.</p>
            <p className="text-muted">Kad administrators apstiprinās, saņemsi 50 XP un uzlīmi &quot;Ship it&quot;.</p>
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
            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending ? "Sūtu" : "Iesniegt"}
            </Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
