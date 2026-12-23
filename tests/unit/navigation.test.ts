import { describe, expect, it } from "vitest";
import {
  ACTION_LABELS,
  PAGE_NAMES,
  ROUTES,
  defaultNextForSignupRole,
  listSpaceHref,
  myRequestsHref,
  registerOrganisationHref,
  safeNextPath,
  signedInAuthRedirect,
  withNext,
} from "@/lib/navigation";

const params = (query: string) => new URLSearchParams(query);

describe("List a Space routing (one helper for header, footer, homepage and dashboard)", () => {
  it("sends signed-out visitors to owner registration, then on to the listing form", () => {
    const href = listSpaceHref(false);
    const url = new URL(href, "http://x");
    expect(url.pathname).toBe(ROUTES.register);
    expect(url.searchParams.get("as")).toBe("owner");
    expect(url.searchParams.get("next")).toBe(ROUTES.newSpace);
  });
  it("sends signed-in accounts straight to the listing form", () => {
    expect(listSpaceHref(true)).toBe(ROUTES.newSpace);
  });
});

describe("Register an Organisation routing", () => {
  it("sends signed-out visitors to representative registration, then the organisation form", () => {
    const url = new URL(registerOrganisationHref(false), "http://x");
    expect(url.pathname).toBe(ROUTES.register);
    expect(url.searchParams.get("as")).toBe("organization");
    expect(url.searchParams.get("next")).toBe(ROUTES.newOrganisation);
  });
  it("sends signed-in accounts to the organisation form (no second account)", () => {
    expect(registerOrganisationHref(true)).toBe(ROUTES.newOrganisation);
  });
});

describe("footer and header destinations are distinct", () => {
  it("gives Sign in, Create an account, Register an Organisation and List a Space different targets", () => {
    const signedOut = [ROUTES.login, ROUTES.register, registerOrganisationHref(false), listSpaceHref(false)];
    expect(new Set(signedOut).size).toBe(signedOut.length);
    const signedIn = [registerOrganisationHref(true), listSpaceHref(true), ROUTES.dashboard, ROUTES.profile];
    expect(new Set(signedIn).size).toBe(signedIn.length);
  });
  it("asks signed-out visitors to sign in before My Requests", () => {
    expect(myRequestsHref(true)).toBe(ROUTES.myRequests);
    expect(new URL(myRequestsHref(false), "http://x").searchParams.get("next")).toBe(ROUTES.myRequests);
  });
});

describe("signedInAuthRedirect (what a signed-in visitor sees on auth pages)", () => {
  it("opens the organisation form for /register?as=organization", () => {
    expect(signedInAuthRedirect("/register", params("as=organization"))).toBe(ROUTES.newOrganisation);
  });
  it("opens the listing form for /register?as=owner", () => {
    expect(signedInAuthRedirect("/register", params("as=owner"))).toBe(ROUTES.newSpace);
  });
  it("continues to a safe next path", () => {
    expect(signedInAuthRedirect("/login", params("next=/spaces/abc"))).toBe("/spaces/abc");
    expect(signedInAuthRedirect("/register", params("next=//evil.example"))).toBe(ROUTES.dashboard);
  });
  it("renders /login and /register (with a signed-in notice) when there is nowhere better to go", () => {
    expect(signedInAuthRedirect("/login", params(""))).toBeNull();
    expect(signedInAuthRedirect("/register", params(""))).toBeNull();
  });
  it("leaves other pages alone", () => {
    expect(signedInAuthRedirect("/explore", params("next=/dashboard"))).toBeNull();
  });
});

describe("helpers", () => {
  it("merges next into an existing query string", () => {
    expect(withNext("/register?as=owner", "/dashboard/spaces/new")).toBe("/register?as=owner&next=%2Fdashboard%2Fspaces%2Fnew");
  });
  it("rejects open redirects with a custom fallback", () => {
    expect(safeNextPath("https://evil.example", ROUTES.newSpace)).toBe(ROUTES.newSpace);
  });
  it("lands new accounts where their chosen account type needs them", () => {
    expect(defaultNextForSignupRole("owner")).toBe(ROUTES.newSpace);
    expect(defaultNextForSignupRole("organization_representative")).toBe(ROUTES.newOrganisation);
    expect(defaultNextForSignupRole("seeker")).toBe(ROUTES.dashboard);
  });
});

describe("naming", () => {
  it("uses the agreed page names", () => {
    expect(PAGE_NAMES).toMatchObject({
      home: "Home",
      explore: "Explore Spaces",
      howItWorks: "How It Works",
      myRequests: "My Requests",
      listSpace: "List a Space",
      womenFriendly: "Women-Friendly Spaces",
      womenOnly: "Women-Only Spaces",
    });
    expect(ACTION_LABELS).toEqual({ signIn: "Sign in", signOut: "Sign out", createAccount: "Create an account" });
  });
  it("uses British spelling in page names", () => {
    for (const name of Object.values(PAGE_NAMES)) expect(name).not.toMatch(/Organization/);
  });
});
