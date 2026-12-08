"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, UploadSimple } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { FilePick } from "@/components/assignments/FilePick";
import { submitAssignment, unsubmitAssignment } from "@/lib/actions/assignments";
import type { AssignmentView } from "@/lib/data/assignments";
import type { Attachment } from "@/lib/files/attachment";

const field = "min-h-11 w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

// Skolēna pogas uzdevuma kartītē: "Atzīmēt kā izdarītu" uzreiz vai "Iesniegt darbu" ar tekstu, saiti un failu.
// Iesniegto var atsaukt, kamēr skolotājs nav novērtējis.
export function StudentActions({ clubId, slug, assignment }: { clubId: string; slug: string; assignment: AssignmentView }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [file, setFile] = useState<Attachment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const idp = `s-${assignment.id.slice(0, 8)}`;
  const submitted = assignment.status === "submitted";

  const send = (input: { body?: string; linkUrl?: string; attachmentId?: string | null }, closeAfter: boolean) => {
    setError(null);
    start(async () => {
      const res = await submitAssignment(assignment.id, slug, input);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      if (closeAfter) setOpen(false);
      router.refresh();
    });
  };

  const unsubmit = () => {
    setError(null);
    start(async () => {
      const res = await unsubmitAssignment(assignment.id, slug);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      router.refresh();
    });
  };

  if (assignment.status === "graded") return null;

  return (
    <div className="contents">
      {submitted ? (
        <Button variant="secondary" size="sm" onClick={unsubmit} disabled={pending}>
          Atsaukt iesniegumu
        </Button>
      ) : (
        <>
          <Button size="sm" onClick={() => send({}, false)} disabled={pending}>
            <CheckCircle weight="fill" size={16} aria-hidden />
            Atzīmēt kā izdarītu
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
          >
            <UploadSimple weight="bold" size={16} aria-hidden />
            Iesniegt darbu
          </Button>
        </>
      )}
      {error && !open && (
        <p className="w-full text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={`Iesniegt: ${assignment.title}`}>
        <form
          className="space-y-3 pb-3"
          onSubmit={(e) => {
            e.preventDefault();
            send({ body, linkUrl, attachmentId: file?.id ?? null }, true);
          }}
        >
          <p className="text-sm text-muted">Darbu redzēs tikai skolotājs. Klasesbiedri to neredz.</p>
          <label className="block text-sm font-medium" htmlFor={`${idp}-body`}>
            Komentārs skolotājam (nav obligāts)
          </label>
          <textarea id={`${idp}-body`} value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} className={`${field} py-2`} />
          <label className="block text-sm font-medium" htmlFor={`${idp}-link`}>
            Saite uz darbu (nav obligāta)
          </label>
          <input id={`${idp}-link`} value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className={field} placeholder="https://github.com/..." inputMode="url" />
          <p className="text-sm font-medium">Fails</p>
          <FilePick clubId={clubId} value={file} onChange={setFile} inputId={`${idp}-file`} />
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Sūta" : "Iesniegt"}
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
