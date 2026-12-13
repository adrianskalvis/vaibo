"use client";

import { useEffect, useRef, useState } from "react";

const MAX_BODY = 2000;

// Savas ziņas labošana turpat rindā. Enter saglabā, Shift+Enter jauna rinda, Esc atceļ.
export function EditBox({ initial, onSave, onCancel }: { initial: string; onSave: (body: string) => Promise<string | null>; onCancel: () => void }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const save = async () => {
    if (busy) return;
    if (value.trim() === initial.trim()) return onCancel();
    setBusy(true);
    const err = await onSave(value);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="mt-1">
      <label htmlFor="labot-zinu" className="sr-only">
        Labot ziņu
      </label>
      <textarea
        id="labot-zinu"
        ref={ref}
        value={value}
        maxLength={MAX_BODY}
        rows={Math.min(8, value.split("\n").length + 1)}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void save();
          }
        }}
        className="w-full resize-none rounded-[12px] bg-raised p-3 text-[15px] outline-none focus:ring-2 focus:ring-accent"
      />
      <p className="mt-1 text-xs text-muted">
        Enter saglabā, Esc atceļ.{" "}
        <button type="button" onClick={() => void save()} disabled={busy} className="font-semibold text-accent-ink hover:underline">
          Saglabāt
        </button>{" "}
        <button type="button" onClick={onCancel} className="font-semibold hover:underline">
          Atcelt
        </button>
      </p>
      {error && (
        <p className="mt-1 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
