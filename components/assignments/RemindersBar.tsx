"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRinging } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { markRemindersRead } from "@/lib/actions/assignments";
import type { Reminder } from "@/lib/data/assignments";

// Termiņu atgādinājumi (24 h un 2 h pirms termiņa), ko ik pēc 10 minūtēm veido pg_cron.
export function RemindersBar({ slug, reminders }: { slug: string; reminders: Reminder[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (reminders.length === 0) return null;
  // 24 h un 2 h atgādinājums par vienu uzdevumu: rāda jaunāko, paslēpj abus.
  const shown = reminders.filter((r, i, all) => all.findIndex((x) => x.link === r.link) === i);

  const dismiss = () =>
    start(async () => {
      const res = await markRemindersRead(
        reminders.map((r) => r.id),
        slug,
      );
      if (res.ok) router.refresh();
    });

  return (
    <section aria-label="Atgādinājumi" data-color="saule" className="mb-4 rounded-[20px] bg-surface p-4" data-testid="reminders">
      <p className="flex items-center gap-2 font-semibold">
        <BellRinging weight="fill" size={18} className="text-accent-ink" aria-hidden />
        Tuvojas termiņš
      </p>
      <ul className="mt-2 space-y-1">
        {shown.map((r) => (
          <li key={r.id}>
            <Link href={r.link} className="text-[15px] underline-offset-2 hover:underline">
              {r.title}
            </Link>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="mt-2" onClick={dismiss} disabled={pending}>
        Skaidrs, paslēpt
      </Button>
    </section>
  );
}
