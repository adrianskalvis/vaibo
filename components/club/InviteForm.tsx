"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { joinByInvite } from "@/lib/actions/clubs";

export function InviteForm({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await joinByInvite(code);
          if (!res.ok) return setError(res.error ?? "Neizdevās.");
          router.push(`/g/${res.data?.slug}/cats`);
        });
      }}
    >
      <label htmlFor="invite" className="sr-only">
        Ielūguma kods
      </label>
      <input
        id="invite"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Ielūguma kods"
        className="min-h-11 min-w-0 flex-1 rounded-[12px] bg-raised px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-accent"
        autoComplete="off"
      />
      <Button type="submit" variant="secondary" disabled={pending || code.trim().length < 6}>
        Iekšā
      </Button>
      {error && (
        <p className="basis-full text-left text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
