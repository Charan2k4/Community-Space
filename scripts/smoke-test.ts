/**
 * npm run smoke -- https://your-site.example
 * Read-only checks for a running site (after a deployment, or on localhost).
 * It signs in to nothing and changes nothing. Exits with 1 if a check fails.
 */
const base = process.argv[2]?.replace(/\/$/, "");
if (!base || !/^https?:\/\//.test(base)) {
  console.error("Usage: npm run smoke -- https://your-site.example");
  process.exit(1);
}

type Check = [name: string, run: () => Promise<string | null>]; // null = passed, text = why it failed
const get = (path: string) => fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000) });

const page = (path: string, text: string): Check => [
  `${path} opens`,
  async () => {
    const res = await get(path);
    if (res.status !== 200) return `status ${res.status}`;
    return (await res.text()).includes(text) ? null : `"${text}" is missing from the page`;
  },
];
const guarded = (path: string): Check => [
  `${path} asks visitors to sign in`,
  async () => {
    const res = await get(path);
    const location = res.headers.get("location") ?? "";
    return res.status >= 300 && res.status < 400 && location.includes("/login") ? null : `status ${res.status}, location "${location}"`;
  },
];

const checks: Check[] = [
  page("/", "Community Impact"),
  page("/explore", "Explore Spaces"),
  page("/how-it-works", "How It Works"),
  page("/login", "Sign in"),
  page("/register", "Create"),
  guarded("/dashboard"),
  guarded("/admin"),
  guarded("/admin/users"),
  ["unknown pages answer 404", async () => ((await get("/no-such-page")).status === 404 ? null : "not a 404")],
  [
    "the database answers through the API",
    async () => {
      const res = await get("/api/v1/spaces");
      if (res.status !== 200) return `status ${res.status}`;
      const body = (await res.json()) as { data?: unknown[]; total?: number };
      return Array.isArray(body.data) && typeof body.total === "number" ? null : "unexpected answer";
    },
  ],
  [
    "security headers are present",
    async () => {
      const headers = (await get("/")).headers;
      const missing = ["content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy"].filter((h) => !headers.has(h));
      return missing.length ? `missing ${missing.join(", ")}` : null;
    },
  ],
  [
    "links use this address, not localhost",
    async () => {
      if (/\/\/(localhost|127\.0\.0\.1)/.test(base)) return null;
      return (await (await get("/")).text()).includes("//localhost") ? "NEXT_PUBLIC_SITE_URL was not set for the build" : null;
    },
  ],
];

async function main() {
  const results = await Promise.all(
    checks.map(async ([name, run]) => ({ name, problem: await run().catch((e: unknown) => (e instanceof Error ? e.message : String(e))) })),
  );
  for (const r of results) console.log(r.problem ? `  ✗ ${r.name}: ${r.problem}` : `  ✓ ${r.name}`);
  const failed = results.filter((r) => r.problem).length;
  console.log(failed ? `\n${failed} of ${results.length} checks failed.` : `\nAll ${results.length} checks passed.`);
  process.exit(failed ? 1 : 0);
}
void main();
