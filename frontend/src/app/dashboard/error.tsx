"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed py-16 text-center">
      <AlertTriangle className="size-8 text-destructive" aria-hidden="true" />
      <div>
        <h2 className="text-lg font-semibold">This section couldn&apos;t load</h2>
        <p className="text-sm text-muted-foreground">Please try again in a moment.</p>
        {error.digest && <p className="mt-1 text-xs text-muted-foreground">Reference: {error.digest}</p>}
      </div>
      <Button onClick={reset} variant="outline">
        <RotateCcw /> Try again
      </Button>
    </div>
  );
}
