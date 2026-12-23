/**
 * Routes, page names and the routing rules shared by the header, footer,
 * dashboard and auth pages. Keep every user-facing page name here so the same
 * page is never called two different things.
 *
 * Naming convention (see docs/STUDENT_FEEDBACK_IMPLEMENTATION.md):
 *  - Pages and navigation destinations use Title Case ("Explore Spaces").
 *  - Account actions use sentence case ("Sign in", "Create an account").
 *  - British / Indian English spelling in the interface ("Organisation",
 *    "programme", "favourite"); code identifiers keep the database spelling.
 *
 * This module has no server-only imports: the proxy, server components and
 * client components all use it.
 */

export const ROUTES = {
  home: "/",
  explore: "/explore",
  howItWorks: "/how-it-works",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  dashboard: "/dashboard",
  myRequests: "/dashboard/requests",
  favourites: "/dashboard/favorites",
  mySpaces: "/dashboard/spaces",
  newSpace: "/dashboard/spaces/new",
  bookingRequests: "/dashboard/bookings",
  organisations: "/dashboard/organizations",
  newOrganisation: "/dashboard/organizations/new",
  profile: "/dashboard/profile",
  roles: "/dashboard/profile#roles",
  admin: "/admin",
} as const;

/** One name per page, used for navigation labels, page titles and buttons that lead there. */
export const PAGE_NAMES = {
  home: "Home",
  explore: "Explore Spaces",
  howItWorks: "How It Works",
  myRequests: "My Requests",
  listSpace: "List a Space",
  womenFriendly: "Women-Friendly Spaces",
  womenOnly: "Women-Only Spaces",
  dashboard: "Dashboard",
  overview: "Overview",
  favourites: "Favourites",
  mySpaces: "My Spaces",
  bookingRequests: "Booking Requests",
  organisations: "Organisations",
  registerOrganisation: "Register an Organisation",
  profile: "Profile & Roles",
  admin: "Admin",
} as const;

/** Account actions (sentence case). */
export const ACTION_LABELS = {
  signIn: "Sign in",
  signOut: "Sign out",
  createAccount: "Create an account",
} as const;

/** Shared search field copy: the homepage hero and Explore Spaces use the same wording. */
export const SEARCH_COPY = {
  whatLabel: "What are you planning?",
  whatPlaceholder: "Activity or space name",
  whereLabel: "Where?",
  wherePlaceholder: "City, area or PIN code",
  submit: "Search",
} as const;

/** Only allow same-site relative redirects (prevents open redirects). */
export function safeNextPath(next: unknown, fallback: string = ROUTES.dashboard): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** `path?next=...`, merged with any query string already on `path`. */
export function withNext(path: string, next: string): string {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("next", next);
  return `${base}?${params}`;
}

/**
 * "List a Space" for everyone, from the header, footer, homepage and dashboard:
 *  - signed out: register as a space owner, then continue to the listing form;
 *  - signed in: the listing form. Accounts without the owner role are offered
 *    a one-click activation on that page (the database still enforces roles).
 */
export function listSpaceHref(signedIn: boolean): string {
  return signedIn ? ROUTES.newSpace : withNext(`${ROUTES.register}?as=owner`, ROUTES.newSpace);
}

/**
 * "Register an Organisation":
 *  - signed out: register as an organisation representative, then the organisation form;
 *  - signed in: the organisation form directly (no second account needed). The
 *    representative role is added when the organisation is created.
 */
export function registerOrganisationHref(signedIn: boolean): string {
  return signedIn ? ROUTES.newOrganisation : withNext(`${ROUTES.register}?as=organization`, ROUTES.newOrganisation);
}

export function myRequestsHref(signedIn: boolean): string {
  return signedIn ? ROUTES.myRequests : withNext(ROUTES.login, ROUTES.myRequests);
}

/** Where a newly registered account should land, by the account type chosen. */
export function defaultNextForSignupRole(role: "seeker" | "owner" | "organization_representative"): string {
  if (role === "owner") return ROUTES.newSpace;
  if (role === "organization_representative") return ROUTES.newOrganisation;
  return ROUTES.dashboard;
}

/**
 * What a SIGNED-IN visitor should see on an auth page. Returns a redirect
 * target, or null to render the page (which then shows a "you're already
 * signed in" panel instead of the form).
 *
 *  - /register?as=organization -> the organisation form (authenticated workflow)
 *  - /register?as=owner        -> the listing form (offers owner-role activation)
 *  - /login or /register with ?next=… -> that page (e.g. "sign in to continue" links)
 *  - /forgot-password          -> the dashboard (use the profile to change a password)
 *  - anything else             -> render the page
 */
export function signedInAuthRedirect(pathname: string, params: URLSearchParams): string | null {
  if (pathname === ROUTES.forgotPassword) return safeNextPath(params.get("next"));
  if (pathname === ROUTES.register) {
    const as = params.get("as");
    if (as === "organization") return ROUTES.newOrganisation;
    if (as === "owner") return ROUTES.newSpace;
  }
  if ((pathname === ROUTES.register || pathname === ROUTES.login) && params.has("next")) {
    return safeNextPath(params.get("next"));
  }
  return null;
}
