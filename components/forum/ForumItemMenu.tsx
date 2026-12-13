"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowBendUpLeft, ArrowBendUpRight, BookmarkSimple, Copy, Flag, LinkSimple, PencilSimple, Trash } from "@phosphor-icons/react";
import { MessageMenu, type MenuItem } from "@/components/messages/MessageMenu";
import { ForwardSheet } from "@/components/messages/ForwardSheet";
import { ReportSheet } from "@/components/ReportButton";
import { DeleteForumSheet } from "@/components/forum/DeleteForumItem";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { editForumItem, forwardForumItem, toggleSaved } from "@/lib/actions/messages";
import { forumLink } from "@/lib/messages/menu";

interface ForumItemMenuProps {
  kind: "post" | "comment";
  id: string;
  postId: string;
  body: string;
  path: string;
  club: { id: string; slug: string; isPrivate: boolean };
  mine: boolean;
  canDelete: boolean;
  canWrite: boolean;
  saved: boolean;
}

const MAX_BODY = { post: 5000, comment: 3000 } as const;

// Tēmas un atbildes izvēlne ar trim punktiem (punkts 26). Tās pašas darbības kā čatā, bez atzīmēšanas un piespraušanas.
export function ForumItemMenu({ kind, id, postId, body, path, club, mine, canDelete, canWrite, saved: initialSaved }: ForumItemMenuProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [sheet, setSheet] = useState<"forward" | "report" | "delete" | "edit" | null>(null);
  const [draft, setDraft] = useState(body);
  const [notice, setNotice] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const flash = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 3000);
  };
  const copy = (text: string, done: string) =>
    navigator.clipboard.writeText(text).then(
      () => flash(done),
      () => flash("Pārlūks neļāva kopēt. Iezīmē tekstu un spied Ctrl+C."),
    );

  const items: (MenuItem | false)[] = [
    canWrite && {
      key: "reply",
      label: "Atbildēt",
      icon: <ArrowBendUpLeft size={18} />,
      onSelect: () => {
        const field = document.getElementById("c-body") as HTMLTextAreaElement | null;
        field?.scrollIntoView({ block: "center" });
        field?.focus();
      },
    },
    { key: "forward", label: "Pārsūtīt", icon: <ArrowBendUpRight size={18} />, onSelect: () => setSheet("forward") },
    { key: "copy", label: "Kopēt tekstu", icon: <Copy size={18} />, onSelect: () => void copy(body, "Teksts nokopēts.") },
    {
      key: "link",
      label: "Kopēt saiti",
      icon: <LinkSimple size={18} />,
      onSelect: () => void copy(forumLink(window.location.origin, club.slug, postId, kind === "comment" ? id : undefined), "Saite nokopēta."),
    },
    {
      key: "save",
      label: saved ? "Noņemt no saglabātajām" : "Saglabāt sev",
      icon: <BookmarkSimple size={18} weight={saved ? "fill" : "regular"} />,
      onSelect: () => {
        setSaved(!saved);
        void toggleSaved({ kind, id }).then((res) => {
          if (res.ok) return flash(res.data?.saved ? "Saglabāts sadaļā \"Saglabātās\"." : "Noņemts no saglabātajām.");
          setSaved(saved);
          flash(res.error ?? "Neizdevās saglabāt.");
        });
      },
    },
    mine && { key: "edit", label: "Labot", icon: <PencilSimple size={18} />, onSelect: () => setSheet("edit") },
    !mine && { key: "report", label: "Ziņot", icon: <Flag size={18} />, onSelect: () => setSheet("report"), danger: true },
    canDelete && { key: "delete", label: mine ? "Dzēst" : kind === "post" ? "Noņemt tēmu" : "Noņemt atbildi", icon: <Trash size={18} />, onSelect: () => setSheet("delete"), danger: true },
  ];

  const save = () =>
    start(async () => {
      setEditError(null);
      const res = await editForumItem({ kind, id, body: draft, path });
      if (!res.ok) return setEditError(res.error ?? "Neizdevās saglabāt.");
      setSheet(null);
      router.refresh();
    });

  return (
    <span className="relative inline-flex items-center">
      {notice && (
        <span role="status" className="mr-1 max-w-40 text-xs font-medium">
          {notice}
        </span>
      )}
      <MessageMenu items={items.filter((x): x is MenuItem => Boolean(x))} title={kind === "post" ? "Tēmas darbības" : "Atbildes darbības"} />
      <ForwardSheet
        open={sheet === "forward"}
        onClose={() => setSheet(null)}
        source={{ clubId: club.id, isPrivate: club.isPrivate }}
        count={1}
        onForward={(t) => forwardForumItem({ postId, commentId: kind === "comment" ? id : undefined, channelId: t.channelId })}
      />
      {!mine && <ReportSheet targetType={kind} targetId={id} open={sheet === "report"} onClose={() => setSheet(null)} />}
      {canDelete && <DeleteForumSheet kind={kind} id={id} path={path} moderator={!mine} open={sheet === "delete"} onClose={() => setSheet(null)} />}
      {mine && (
        <Sheet open={sheet === "edit"} onClose={() => setSheet(null)} title={kind === "post" ? "Labot tēmu" : "Labot atbildi"}>
          <div className="space-y-3 pb-2">
            <label htmlFor={`labot-${id}`} className="sr-only">
              Teksts
            </label>
            <textarea
              id={`labot-${id}`}
              value={draft}
              maxLength={MAX_BODY[kind]}
              rows={8}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full rounded-[12px] bg-raised p-3 outline-none focus:ring-2 focus:ring-accent"
            />
            {editError && (
              <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
                {editError}
              </p>
            )}
            <div className="flex gap-2">
              <Button onClick={save} disabled={pending}>
                {pending ? "Saglabā" : "Saglabāt"}
              </Button>
              <Button variant="ghost" onClick={() => setSheet(null)}>
                Atcelt
              </Button>
            </div>
          </div>
        </Sheet>
      )}
    </span>
  );
}
