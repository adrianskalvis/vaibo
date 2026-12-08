"use client";

import { ErrorScreen } from "@/components/ui/ErrorScreen";

// Kļūda ārpus lietotnes rāmja (sākumlapa, ienākšana). Vaibiņš "ups" (BACKLOG punkts 33).
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} fullPage />;
}
