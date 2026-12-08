"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilSimple, Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { FilePick } from "@/components/assignments/FilePick";
import { createAssignment, updateAssignment } from "@/lib/actions/assignments";
import { utcToRigaLocal } from "@/lib/assignments/time";
import type { AssignmentView } from "@/lib/data/assignments";
import type { Attachment } from "@/lib/files/attachment";

const field = "min-h-11 w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

function initialForm(a?: AssignmentView) {
  return {
    title: a?.title ?? "",
    description: a?.description ?? "",
    due: a?.due_at ? utcToRigaLocal(a.due_at) : "",
    linkUrl: a?.link_url ?? "",
  };
}

// Skolotāja logs: jauns uzdevums vai esošā labošana. Termiņš Rīgas laikā, serveris to pārvērš uz UTC.
export function AssignmentForm({ clubId, slug, assignment }: { clubId: string; slug: string; assignment?: AssignmentView }) {
  const router = useRouter();
  const editing = Boolean(assignment);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => initialForm(assignment));
  const [file, setFile] = useState<Attachment | null>(assignment?.attachment ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const idp = assignment ? `a-${assignment.id.slice(0, 8)}` : "a-new";

  const openForm = () => {
    setForm(initialForm(assignment));
    setFile(assignment?.attachment ?? null);
    setError(null);
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const input = { ...form, attachmentId: file?.id ?? null };
      const res = assignment ? await updateAssignment(assignment.id, slug, input) : await createAssignment(clubId, slug, input);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      {editing ? (
        <Button variant="ghost" size="sm" onClick={openForm}>
          <PencilSimple weight="bold" size={16} aria-hidden />
          Labot
        </Button>
      ) : (
        <Button size="sm" onClick={openForm}>
          <Plus weight="bold" size={16} aria-hidden />
          Jauns uzdevums
        </Button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={editing ? "Labot uzdevumu" : "Jauns uzdevums"}>
        <form className="space-y-3 pb-3" onSubmit={submit}>
          <label className="block text-sm font-medium" htmlFor={`${idp}-title`}>
            Nosaukums
          </label>
          <input id={`${idp}-title`} value={form.title} onChange={set("title")} maxLength={140} className={field} placeholder="Kalkulators ar Python funkcijām" required />
          <label className="block text-sm font-medium" htmlFor={`${idp}-desc`}>
            Kas jāizdara
          </label>
          <textarea id={`${idp}-desc`} value={form.description} onChange={set("description")} rows={5} maxLength={4000} className={`${field} py-2`} />
          <label className="block text-sm font-medium" htmlFor={`${idp}-due`}>
            Termiņš (nav obligāts)
          </label>
          <input id={`${idp}-due`} type="datetime-local" value={form.due} onChange={set("due")} className={field} />
          <label className="block text-sm font-medium" htmlFor={`${idp}-link`}>
            Saite (nav obligāta)
          </label>
          <input id={`${idp}-link`} value={form.linkUrl} onChange={set("linkUrl")} className={field} placeholder="https://..." inputMode="url" />
          <p className="text-sm font-medium">Pielikums</p>
          <FilePick clubId={clubId} value={file} onChange={setFile} inputId={`${idp}-file`} />
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saglabā" : editing ? "Saglabāt" : "Publicēt uzdevumu"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}
