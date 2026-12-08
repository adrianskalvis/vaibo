"use client";

import { ErrorScreen } from "@/components/ui/ErrorScreen";

// Kļūda lietotnes iekšienē: grupu josla un navigācija paliek vietā.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} fullPage={false} />;
}
