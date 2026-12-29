import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = {
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  getClaims: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/env", () => ({ env: { supabaseUrl: "https://abcdefgh.supabase.co", siteUrl: "http://localhost:3000" } }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const { GET } = await import("@/app/auth/confirm/route");

const visit = async (query: string) => {
  const response = await GET(new NextRequest(`http://localhost:3000/auth/confirm${query}`));
  const to = new URL(response.headers.get("location")!);
  return { to: to.pathname + to.search, marker: response.cookies.get("csb-recovery") };
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.getClaims.mockResolvedValue({ data: { claims: { session_id: "s1" } } });
  auth.signOut.mockResolvedValue({ error: null });
});

describe("links in Supabase emails", () => {
  it.each(["?code=abc&next=/update-password", "?token_hash=abc&type=recovery"])("a reset link (%s) marks its session as reset-only", async (query) => {
    const { to, marker } = await visit(query);
    expect(to).toBe("/update-password");
    expect(marker).toMatchObject({ value: "s1", httpOnly: true, sameSite: "lax", path: "/" });
  });

  it.each(["?code=abc&next=/dashboard/spaces/new", "?token_hash=abc&type=signup&next=/dashboard/spaces/new"])("a sign-up link (%s) signs the person in", async (query) => {
    const { to, marker } = await visit(query);
    expect(to).toBe("/dashboard/spaces/new");
    expect(marker).toBeUndefined();
  });

  it("ends the session when it cannot be marked, instead of leaving the person signed in", async () => {
    auth.getClaims.mockResolvedValue({ data: null });
    expect((await visit("?code=abc&next=/update-password")).to).toBe("/login?error=link");
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it("refuses used links and never leaves the site", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error("used") });
    expect((await visit("?code=abc")).to).toBe("/login?error=link");
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    expect((await visit("?code=abc&next=//evil.example")).to).toBe("/dashboard");
  });
});
