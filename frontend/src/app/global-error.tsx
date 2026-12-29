"use client";

import { useEffect } from "react";
import "@/styles/globals.css";

/** Last resort: shown when the root layout itself fails, so it brings its own document and uses no shared components. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground">
        <main className="space-y-4">
          <h1 className="text-page">Something went wrong</h1>
          <p className="text-muted-foreground">Community Space Bank could not load. Please try again in a moment.</p>
          {error.digest && <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>}
          <button type="button" onClick={() => retry()} className="rounded-md bg-primary px-5 py-2.5 font-medium text-primary-foreground">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
