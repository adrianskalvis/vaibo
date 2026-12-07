"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

// Saite draugam. Kopē ar vienu spiedienu.
export function GiftLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="font-display text-xl font-bold">Dāvana gatava. Nosūti šo saiti draugam.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input readOnly value={url} aria-label="Dāvanas saite" className="min-h-11 min-w-0 flex-1 rounded-[12px] bg-raised px-3 font-mono text-sm" />
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? "Nokopēts" : "Kopēt"}
        </Button>
      </div>
    </div>
  );
}
