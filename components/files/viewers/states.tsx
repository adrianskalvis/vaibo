// Ielādes un kļūdas stāvoklis failu skatītājā.
export function Loading() {
  return (
    <p className="flex items-center gap-2 py-10 text-sm text-muted" role="status">
      <span className="size-3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" aria-hidden />
      Ielādē failu
    </p>
  );
}

export function LoadFailed() {
  return (
    <p className="py-10 text-sm" role="alert">
      Fails neielādējās. Pārlādē lapu vai lejupielādē failu.
    </p>
  );
}
