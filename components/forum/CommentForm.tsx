"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { addComment } from "@/lib/actions/forum";

export function CommentForm({ postId, path }: { postId: string; path: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addComment({ postId, body, path });
          if (!res.ok) return setError(res.error ?? "Neizdevās.");
          setBody("");
          setError(null);
          router.refresh();
        });
      }}
    >
      <label htmlFor="c-body" className="sr-only">
        Tava atbilde
      </label>
      <textarea
        id="c-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        maxLength={3000}
        placeholder="Tava atbilde"
        className="w-full rounded-[12px] bg-surface p-3 outline-none focus:ring-2 focus:ring-accent"
      />
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !body.trim()}>
        {pending ? "Sūtu" : "Atbildēt"}
      </Button>
    </form>
  );
}
