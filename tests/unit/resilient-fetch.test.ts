import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canRepeat, READ_LIMIT_MS, resilientFetch, WRITE_LIMIT_MS } from "@/lib/supabase/resilient-fetch";

const at = (path: string) => new URL(`https://example.test${path}`);
const dropped = (code: string) => new TypeError("fetch failed", { cause: { code } });

describe("which requests may be repeated", () => {
  it.each([
    ["GET", "/auth/v1/.well-known/jwks.json", true],
    ["POST", "/auth/v1/token?grant_type=password", true],
    ["POST", "/auth/v1/logout", true],
    ["POST", "/rest/v1/rpc/get_space_schedule", true],
    ["POST", "/rest/v1/rpc/search_spaces", true],
    ["GET", "/rest/v1/spaces", false], // the library repeats these itself
    ["POST", "/auth/v1/token?grant_type=refresh_token", false],
    ["POST", "/auth/v1/signup", false],
    ["POST", "/rest/v1/bookings", false],
    ["PATCH", "/rest/v1/spaces", false],
    ["POST", "/rest/v1/rpc/decide_booking", false],
    ["POST", "/rest/v1/rpc/send_enquiry", false],
  ])("%s %s after a dropped connection: %s", (method, path, expected) => {
    expect(canRepeat(method, at(path), "ECONNRESET")).toBe(expected);
  });

  it("repeats anything that was never sent", () => {
    expect(canRepeat("POST", at("/rest/v1/bookings"), "UND_ERR_CONNECT_TIMEOUT")).toBe(true);
  });
});

describe("resilientFetch", () => {
  const mock = vi.fn<typeof fetch>();
  beforeEach(() => {
    mock.mockReset();
    vi.stubGlobal("fetch", mock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("answers after one dropped connection", async () => {
    mock.mockRejectedValueOnce(dropped("ECONNRESET")).mockResolvedValueOnce(new Response("ok"));
    const res = await resilientFetch(at("/rest/v1/rpc/get_space_schedule"), { method: "POST", body: "{}" });
    expect(await res.text()).toBe("ok");
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("gives up after three attempts", async () => {
    mock.mockRejectedValue(dropped("ECONNRESET"));
    await expect(resilientFetch(at("/auth/v1/user"))).rejects.toThrow("fetch failed");
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("never sends a booking twice when the connection drops part-way", async () => {
    mock.mockRejectedValue(dropped("ECONNRESET"));
    await expect(resilientFetch(at("/rest/v1/bookings"), { method: "POST", body: "{}" })).rejects.toThrow("fetch failed");
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("stops waiting for a stalled read and asks again", async () => {
    const limits = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("late", "TimeoutError")));
    mock.mockImplementationOnce(async (_input, init) => init!.signal!.throwIfAborted() as never).mockResolvedValueOnce(new Response("ok"));
    expect(await (await resilientFetch(at("/rest/v1/rpc/search_spaces"), { method: "POST", body: "{}" })).text()).toBe("ok");
    expect(limits).toHaveBeenCalledWith(READ_LIMIT_MS);
  });

  it("stops waiting for a stalled change, without sending it again", async () => {
    const limits = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("late", "TimeoutError")));
    mock.mockImplementation(async (_input, init) => init!.signal!.throwIfAborted() as never);
    await expect(resilientFetch(at("/rest/v1/bookings"), { method: "POST", body: "{}" })).rejects.toThrow("late");
    expect(limits).toHaveBeenCalledWith(WRITE_LIMIT_MS);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("returns error answers as they are and logs no query text", async () => {
    mock.mockResolvedValueOnce(new Response("busy", { status: 503 }));
    expect((await resilientFetch(at("/auth/v1/user"))).status).toBe(503);
    mock.mockRejectedValue(dropped("ECONNRESET"));
    await expect(resilientFetch(at("/auth/v1/user?secret=abc"))).rejects.toThrow();
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("abc");
  });
});
