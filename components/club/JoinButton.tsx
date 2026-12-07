"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { joinClub } from "@/lib/actions/clubs";

interface JoinButtonProps {
  clubId: string;
  isPrivate: boolean;
  hasRequested?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

// "Iekšā" publiskai grupai. Privātai: pieteikums kapteiņiem.
export function JoinButton({ clubId, isPrivate, hasRequested, size = "md", className }: JoinButtonProps) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "requested" | "member">(hasRequested ? "requested" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (state === "requested") {
    return <p className="text-sm font-medium text-muted">Pieteikums aizsūtīts. Kapteinis to redzēs.</p>;
  }

  return (
    <div className={className}>
      <Button
        size={size}
        disabled={pending || state === "member"}
        onClick={() =>
          start(async () => {
            const res = await joinClub(clubId);
            if (!res.ok) return setError(res.error ?? "Neizdevās.");
            setState(res.data?.status === "member" ? "member" : "requested");
            router.refresh();
          })
        }
      >
        {pending ? "Mirklīti" : isPrivate ? "Pieteikties" : "Iekšā"}
      </Button>
      {error && (
        <p className="mt-2 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
