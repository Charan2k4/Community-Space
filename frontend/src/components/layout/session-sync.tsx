"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { hasSessionCookie } from "@/lib/supabase/session-cookies";

/**
 * Keeps every open tab in step with the session. When one tab signs out (or in
 * as someone else), the others load again instead of showing the old account.
 * It also checks when a tab is shown again, including pages the browser kept in
 * memory for the Back button. This only updates what is on screen: the server
 * checks the session on every request.
 */
export function SessionSync({ userId }: { userId: string | null }) {
  const router = useRouter();

  useEffect(() => {
    const leave = () => window.location.reload();
    const check = () => {
      if (userId && document.visibilityState === "visible" && !hasSessionCookie(document.cookie)) leave();
    };

    const channel = "BroadcastChannel" in window ? new BroadcastChannel("csb-session") : null;
    channel?.postMessage(userId);
    channel?.addEventListener("message", ({ data }: MessageEvent<string | null>) => {
      if (data === userId) return;
      // Nothing private is on screen for a signed-out visitor, so a soft refresh is enough.
      if (userId) leave();
      else router.refresh();
    });

    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      channel?.close();
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, userId]);

  return null;
}
