"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { devLogin } from "@/lib/actions/auth";

export function DevLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(devLogin, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="dev-user" className="block text-sm font-medium">
        Segvārds
      </label>
      <input
        id="dev-user"
        name="username"
        defaultValue="testa-kapteinis"
        className="min-h-12 w-full rounded-[12px] bg-raised px-4 font-mono outline-none focus:ring-2 focus:ring-accent"
        autoComplete="off"
      />
      {state?.error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Ienāku" : "Ienākt"}
      </Button>
    </form>
  );
}
