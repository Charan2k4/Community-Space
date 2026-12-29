/**
 * `fetch` for the server-side Supabase clients. It tries again when the
 * connection drops or stalls, but only when repeating the request cannot do
 * something twice, and it never waits without a limit.
 *
 * The library already repeats table reads (GET /rest/). It does not repeat
 * database functions, because they are sent as POST, or sign-in requests.
 */
const RETRY_DELAYS_MS = [200, 800];
/** No new attempt after this long, so a slow outage does not keep someone waiting. */
const GIVE_UP_AFTER_MS = 12_000;

/** How long one attempt may take. A change gets longer, because it is not repeated. */
export const READ_LIMIT_MS = 8_000;
export const WRITE_LIMIT_MS = 20_000;

/** Database functions that only read are named get_… or search_… (all are declared `stable`). */
const READ_ONLY_FUNCTION = /^\/rest\/v1\/rpc\/(get_|search_|admin_search_)/;
/** The request never left this server, so nothing can have happened yet. */
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

function causeCode(error: unknown): string {
  if (error instanceof Error && error.name === "TimeoutError") return "no answer in time";
  const cause = error instanceof Error ? (error.cause as { code?: string; message?: string } | undefined) : undefined;
  return cause?.code ?? cause?.message ?? "unknown";
}

export function canRepeat(method: string, url: URL, code: string): boolean {
  if (NEVER_SENT.has(code)) return true;
  if (url.pathname.startsWith("/rest/v1/")) return method === "POST" && READ_ONLY_FUNCTION.test(url.pathname);
  if (method === "GET") return true;
  // Ending a session that has already ended changes nothing.
  if (method === "POST" && url.pathname === "/auth/v1/logout") return true;
  // Signing in twice only replaces the session. Refresh tokens are left to the library.
  return method === "POST" && url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password";
}

export const resilientFetch: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  // A stream can only be sent once.
  const replayable = !(input instanceof Request) && !(init?.body instanceof ReadableStream);
  const isRead = method === "GET" || method === "HEAD" || canRepeat(method, url, "");
  const started = Date.now();

  for (let attempt = 0; ; attempt++) {
    const limit = AbortSignal.timeout(isRead ? READ_LIMIT_MS : WRITE_LIMIT_MS);
    try {
      return await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
    } catch (error) {
      if (init?.signal?.aborted) throw error;
      const code = causeCode(error);
      const again =
        attempt < RETRY_DELAYS_MS.length && replayable && Date.now() - started < GIVE_UP_AFTER_MS && canRepeat(method, url, code);
      // The path only: query strings can hold search text or ids.
      console.warn(`[supabase] ${method} ${url.pathname} failed (${code}) on attempt ${attempt + 1}${again ? ", trying again" : ""}`);
      if (!again) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
    }
  }
};
