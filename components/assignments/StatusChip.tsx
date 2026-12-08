import { STATUS_COLOR, STATUS_LABEL, type AssignmentStatus } from "@/lib/assignments/status";

// Statuss kā maza birka grupas paletes krāsā. Teksts ir "-ink" tonis uz virsmas, lai kontrasts ir vismaz 4,5:1.
export function StatusChip({ status }: { status: AssignmentStatus }) {
  return (
    <span
      data-color={STATUS_COLOR[status]}
      data-status={status}
      className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full bg-surface px-2.5 text-xs font-bold text-accent-ink"
    >
      <span className="size-2 rounded-full bg-accent" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
