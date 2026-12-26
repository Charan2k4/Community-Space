# Local setup

## Requirements

- **Node.js 20.9 or later** (developed on Node 22.14) and npm 10 or later
- Git
- No Docker needed. Database tests use an embedded PostgreSQL 17 from `node_modules`.
- For the live and e2e tests: access to the Supabase project's keys (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md))

## 1. Install

```bash
git clone <repository-url>
cd <repository>
npm install          # installs the root tooling and the frontend workspace
```

## 2. Environment files

```bash
cp frontend/.env.example frontend/.env.local
cp backend/.env.example  backend/.env.local
```

| File | Needed for | Contents |
| --- | --- | --- |
| `frontend/.env.local` | Running the app | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000` |
| `backend/.env.local` | `db:*` scripts, `admin:grant`, live and e2e tests | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` |

Both files are git-ignored. `git status` should never list them.

## 3. Run

```bash
npm run dev          # development server: http://localhost:3000
npm run build        # production build
npm run start        # serve the production build
```

## 4. Test

```bash
npm test                 # unit and database tests (offline, about 1.5 min)
npm run test:live        # against the hosted Supabase project (about 1.5 min)
npx playwright install chromium   # once, before the first e2e run
npm run test:e2e         # build, then browser tests (about 4 min)
```

Playwright browsers are stored in `.cache/ms-playwright` inside the repository (git-ignored). See [TESTING_REPORT.md](TESTING_REPORT.md), which also shows how to run parts at the same time.

## 5. Lint and type-check

```bash
npm run lint
npm run typecheck
```

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Missing environment variable` when starting the app | Fill in `frontend/.env.local` and restart `npm run dev` |
| Script says `SUPABASE_DB_URL` is for the wrong project, or contains a placeholder | Copy the **Session pooler** URI from Supabase → Connect, and put the real password in it |
| `test:db` fails with "port 54329 in use" | A previous run is still running. Stop it, or delete `.cache/pg-test-data` and retry. |
| e2e: `Executable doesn't exist` | Run `npx playwright install chromium` |
| e2e: port 3100 in use | Set `E2E_PORT=3200` (or any free port) before `npm run test:e2e` |
| Sign-up email never arrives | The built-in Supabase sender is rate-limited. Configure custom SMTP (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md)). |
| Confirmation link opens the wrong site | Set the Site URL and redirect URLs in Supabase Auth → URL Configuration |
| Live tests were interrupted | `npm run test:live:cleanup` removes leftover test accounts and their data |
| Vitest: "failed to find the runner" | Use the npm scripts, or `node scripts/vitest.mjs run …`. Calling `vitest` directly from a folder opened as `d:\` (lower case) loads it twice. |
| A new listing does not appear in Explore | It needs approval. Grant yourself the admin role (`npm run admin:grant -- <email>`) and approve it under Administration → Listings. |
| Low disk space | `.cache/` (npm cache, Playwright browsers, test database) is re-created when needed and can be deleted. Move anything in `.cache/backups` somewhere safe first. |
