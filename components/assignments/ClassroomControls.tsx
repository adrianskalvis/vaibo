"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowsClockwise, GoogleLogo } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { loadBrowserClient } from "@/lib/supabase/client";
import { linkClassroomCourse, listClassroomCourses, syncClassroomNow, unlinkClassroom } from "@/lib/actions/classroom";
import { GOOGLE_OFFLINE_PARAMS, TEACHER_SCOPES, toScopeParam } from "@/lib/classroom/scopes";
import type { ClassroomCourse } from "@/lib/classroom/parse";
import type { ClassroomLink } from "@/lib/data/assignments";
import { plural, timeAgo } from "@/lib/format";

interface Props {
  clubId: string;
  slug: string;
  enabled: boolean;
  connected: boolean;
  hasGoogleIdentity: boolean;
  link: ClassroomLink | null;
  // Atgriešanās no Google bez piekļuves (callback ?classroom=kluda).
  failed?: boolean;
}

function importedText(count: number) {
  return `Ielādēti ${count} ${plural(count, "uzdevums", "uzdevumi")}.`;
}

export function ClassroomControls({ clubId, slug, enabled, connected, hasGoogleIdentity, link, failed = false }: Props) {
  const router = useRouter();
  const [courses, setCourses] = useState<ClassroomCourse[] | null>(null);
  const [picked, setPicked] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    failed ? "Google nedeva piekļuvi. Pamēģini vēlreiz un apstiprini visas atļaujas." : (link?.last_error ?? null),
  );
  const [pending, start] = useTransition();

  // Google piesaiste: jau ienācis ar Google lietotājs vēlreiz piekrīt ar Classroom tvērumiem,
  // pārējie piesaista Google kontu esošajam Vaibo kontam (Supabase linkIdentity).
  const connect = () => {
    setError(null);
    start(async () => {
      const sb = await loadBrowserClient();
      const options = {
        scopes: toScopeParam(TEACHER_SCOPES),
        redirectTo: `${window.location.origin}/auth/callback?classroom=${encodeURIComponent(slug)}`,
        queryParams: { ...GOOGLE_OFFLINE_PARAMS },
      };
      const { error: err } = hasGoogleIdentity
        ? await sb.auth.signInWithOAuth({ provider: "google", options })
        : await sb.auth.linkIdentity({ provider: "google", options });
      if (err) {
        console.error("classroom connect", err.message);
        setError("Google piesaiste neizdevās. Pamēģini vēlreiz vai pajautā Vaibo administratoram.");
      }
    });
  };

  const loadCourses = () => {
    setError(null);
    setMessage(null);
    start(async () => {
      const res = await listClassroomCourses(clubId);
      if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
      setCourses(res.data.courses);
      setPicked(res.data.courses[0]?.id ?? "");
    });
  };

  const linkPicked = () => {
    if (!picked) return;
    setError(null);
    start(async () => {
      const res = await linkClassroomCourse(clubId, slug, picked);
      if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
      setCourses(null);
      setMessage(importedText(res.data.count));
      router.refresh();
    });
  };

  const sync = () => {
    setError(null);
    setMessage(null);
    start(async () => {
      const res = await syncClassroomNow(clubId, slug);
      if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
      setMessage(importedText(res.data.count));
      router.refresh();
    });
  };

  // Importētie uzdevumi paliek, tikai jauni vairs neienāk.
  const unlink = () => {
    setError(null);
    setMessage(null);
    start(async () => {
      const res = await unlinkClassroom(clubId, slug);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setCourses(null);
      setMessage("Classroom atsaistīts. Ielādētie uzdevumi paliek.");
      router.refresh();
    });
  };

  return (
    <section aria-label="Google Classroom" className="mb-4 rounded-[20px] bg-surface p-4" data-testid="classroom-panel">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <GoogleLogo weight="bold" size={20} aria-hidden className="shrink-0" />
        <div className="min-w-[14rem] flex-1">
          {link ? (
            <>
              <p className="font-semibold">Classroom: {link.course_name ?? link.course_id}</p>
              <p className="text-sm text-muted">
                {link.last_synced_at ? `Sinhronizēts ${timeAgo(link.last_synced_at)}. Automātiski reizi stundā.` : "Vēl nav sinhronizēts."}
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold">Google Classroom</p>
              <p className="text-sm text-muted">Uzdevumi no Classroom kursa ienāk šeit ar termiņu un saiti uz Classroom.</p>
            </>
          )}
        </div>
        {!enabled ? (
          <Button variant="secondary" size="sm" disabled aria-describedby="classroom-soon">
            Piesaistīt Google Classroom <span id="classroom-soon">(drīz)</span>
          </Button>
        ) : !connected ? (
          <Button size="sm" onClick={connect} disabled={pending}>
            Piesaistīt Google Classroom
          </Button>
        ) : link ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={sync} disabled={pending}>
              <ArrowsClockwise weight="bold" size={16} aria-hidden />
              {pending ? "Sinhronizē" : "Sinhronizēt"}
            </Button>
            <Button variant="ghost" size="sm" onClick={loadCourses} disabled={pending}>
              Mainīt kursu
            </Button>
            <Button variant="ghost" size="sm" onClick={unlink} disabled={pending}>
              Atsaistīt
            </Button>
          </div>
        ) : (
          <Button size="sm" onClick={loadCourses} disabled={pending}>
            Izvēlēties kursu
          </Button>
        )}
      </div>

      {courses && (
        <div className="mt-3 space-y-2">
          {courses.length === 0 ? (
            <p className="text-sm text-muted">Tavā Google kontā nav aktīvu kursu, kurus tu vadi.</p>
          ) : (
            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-sm font-semibold">Kurš kurss pieder šai klasei?</legend>
              {courses.map((c) => (
                <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[12px] bg-raised px-3">
                  <input type="radio" name="classroom-course" value={c.id} checked={picked === c.id} onChange={() => setPicked(c.id)} className="size-4 accent-[var(--accent)]" />
                  <span className="font-medium">{c.name}</span>
                  {c.section && <span className="text-sm text-muted">{c.section}</span>}
                </label>
              ))}
              <Button size="sm" className="mt-1" onClick={linkPicked} disabled={pending || !picked}>
                {pending ? "Ielādē" : "Ielādēt uzdevumus"}
              </Button>
            </fieldset>
          )}
        </div>
      )}

      {message && (
        <p className="mt-2 text-sm" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
