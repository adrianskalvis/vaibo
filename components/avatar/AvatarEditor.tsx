"use client";

import { useRef, useState, useTransition, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImageSquare, Trash } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { AvatarCropper, CROP_VIEW } from "@/components/avatar/AvatarCropper";
import { closeImage, encodeAvatar, openImage, type OpenResult, type OpenedImage } from "@/lib/avatar/encode";
import { centerCrop, type Crop } from "@/lib/avatar/rules";
import { setAvatarOverride, useAvatarOverride } from "@/lib/avatar/store";
import { removeAvatar, setStickerAvatar } from "@/lib/actions/avatar";
import { stickerSrc, type StickerArt } from "@/lib/stickers";
import { cx } from "@/lib/cx";

export type OwnedSticker = StickerArt & { id: string };

interface AvatarEditorProps {
  userId: string;
  name: string;
  src: string | null;
  stickers: OwnedSticker[];
}

const firstImage = (e: DragEvent) => Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/")) ?? null;

// Savs avatārs profilā: poga atver logu, uz avatāra var arī uzreiz ievilkt bildi.
export function AvatarEditor({ userId, name, src: serverSrc, stickers }: AvatarEditorProps) {
  const [open, setOpen] = useState(false);
  const [dropped, setDropped] = useState<OpenResult | null>(null);
  // Katrs ievilkums sāk logu no jauna, arī ja tas jau bija atvērts.
  const [dropCount, setDropCount] = useState(0);
  const override = useAvatarOverride(userId);
  const src = override ? override.src : serverSrc;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={async (e) => {
          e.preventDefault();
          const file = firstImage(e);
          setDropped(file ? await openImage(file) : null);
          setDropCount((n) => n + 1);
          setOpen(true);
        }}
        aria-label="Mainīt profila bildi"
        className="group relative shrink-0 rounded-full focus-visible:rounded-full!"
      >
        <Avatar name={name} src={serverSrc} userId={userId} size={64} />
        <span aria-hidden className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-bg bg-raised text-text group-hover:bg-line">
          <Camera weight="fill" size={14} />
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Profila bilde">
        {open && <EditorBody key={dropCount} userId={userId} hasImage={Boolean(src)} stickers={stickers} initial={dropped} onDone={() => { setOpen(false); setDropped(null); }} />}
      </Sheet>
    </>
  );
}

interface EditorBodyProps {
  userId: string;
  hasImage: boolean;
  stickers: OwnedSticker[];
  initial: OpenResult | null;
  onDone: () => void;
}

function EditorBody({ userId, hasImage, stickers, initial, onDone }: EditorBodyProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  // Uz avatāra ievilktā bilde jau ir atvērta.
  const [image, setImage] = useState<OpenedImage | null>(initial?.ok ? initial.image : null);
  const [crop, setCrop] = useState<Crop>(() => (initial?.ok ? centerCrop(initial.image.width, initial.image.height, CROP_VIEW) : { zoom: 1, x: 0, y: 0 }));
  const [error, setError] = useState<string | null>(initial && !initial.ok ? initial.error : null);
  const [dragOver, setDragOver] = useState(false);
  const [pending, start] = useTransition();

  const load = async (file: File | null) => {
    if (!file) return;
    setError(null);
    const res = await openImage(file);
    if (!res.ok) return setError(res.error);
    if (image) closeImage(image);
    setImage(res.image);
    setCrop(centerCrop(res.image.width, res.image.height, CROP_VIEW));
  };


  const finish = (url: string | null) => {
    if (image) closeImage(image);
    setAvatarOverride(userId, url);
    router.refresh();
    onDone();
  };

  const save = () =>
    start(async () => {
      if (!image) return;
      const blob = await encodeAvatar(image, crop, CROP_VIEW);
      if (!blob) return setError("Bildi neizdevās sagatavot. Pamēģini citu bildi.");
      const res = await fetch("/api/avatar", { method: "POST", body: blob, headers: { "Content-Type": blob.type } }).catch(() => null);
      const json = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string; data?: { url: string } } | null;
      if (!json?.ok || !json.data) return setError(json?.error ?? "Bildi neizdevās augšupielādēt. Pamēģini vēlreiz.");
      finish(json.data.url);
    });

  const pickSticker = (id: string) =>
    start(async () => {
      const res = await setStickerAvatar(id);
      if (!res.ok || !res.data) return setError(res.error ?? "Uzlīmi neizdevās uzlikt. Pamēģini vēlreiz.");
      finish(res.data.url);
    });

  const remove = () =>
    start(async () => {
      const res = await removeAvatar();
      if (!res.ok) return setError(res.error ?? "Bildi neizdevās noņemt. Pamēģini vēlreiz.");
      finish(null);
    });

  const errorLine = error && (
    <p role="alert" className="text-sm text-[var(--kirsis-ink)]">
      {error}
    </p>
  );

  if (image) {
    return (
      <div className="space-y-4">
        <AvatarCropper image={image} crop={crop} onChange={setCrop} />
        {errorLine}
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={save} disabled={pending}>
            {pending ? "Saglabā..." : "Saglabāt bildi"}
          </Button>
          <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={pending}>
            Izvēlēties citu bildi
          </Button>
        </div>
        <FileInput inputRef={inputRef} onFile={load} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void load(firstImage(e));
        }}
        className={cx(
          "flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] bg-raised p-6 text-center hover:bg-line",
          "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]",
          dragOver && "ring-2 ring-accent",
        )}
      >
        <ImageSquare size={32} weight="fill" aria-hidden className="text-muted" />
        <span className="font-semibold">
          <span className="sm:hidden">Izvēlies bildi</span>
          <span className="hidden sm:inline">Ievelc bildi vai izvēlies failu</span>
        </span>
        <span className="text-sm text-muted">JPG, PNG, WebP vai GIF līdz 15 MB. Saglabāsim 512 x 512 px bez atrašanās vietas datiem.</span>
        <FileInput inputRef={inputRef} onFile={load} />
      </label>
      {errorLine}
      <section>
        <h3 className="mb-2 text-sm font-semibold">Vai liec savu uzlīmi</h3>
        {stickers.length === 0 ? (
          <p className="text-sm text-muted">Uzlīmju tev vēl nav. Izpildi uzdevumus un iesniedz projektus.</p>
        ) : (
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {stickers.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => pickSticker(s.id)}
                  disabled={pending}
                  aria-label={`Uzlīme ${s.name}`}
                  className="grid aspect-square w-full place-items-center rounded-[12px] bg-raised p-2 hover:bg-line focus-visible:rounded-[12px]! disabled:opacity-60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerSrc(s)} alt="" width={48} height={48} className="size-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {hasImage && (
        <Button variant="ghost" onClick={remove} disabled={pending} className="-ml-4">
          <Trash size={16} weight="fill" aria-hidden />
          Noņemt bildi
        </Button>
      )}
    </div>
  );
}

function FileInput({ inputRef, onFile }: { inputRef: React.RefObject<HTMLInputElement | null>; onFile: (f: File | null) => void }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      className="sr-only"
      onChange={(e) => {
        onFile(e.target.files?.[0] ?? null);
        e.target.value = "";
      }}
    />
  );
}
