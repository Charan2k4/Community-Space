# Deployment guide

The website runs on **Vercel**. The database, sign-in and files run on **Supabase** (project `ctlsjygyxlhwvszsppht`).

**Status on 29 December 2026:** prepared and tested locally against the hosted Supabase project. **Not deployed.** It needs the project owner's Vercel account and approval.

> **Release the app and database together.** The migrations of 26 and 29 December are already on the hosted database. Versions of the app from before 26 December still show "Publish listing", which the database now refuses because listings need approval. Deploy this version, not the old one.

## 1. Before the first deployment

- [ ] Push `main` to GitHub.
- [x] Appoint an administrator. Done: one account has the role. More can be added with `npm run admin:grant -- you@example.org`.
- [ ] Set up an email service (Supabase → Authentication → Emails → SMTP). The built-in one sends only a few emails an hour, so most sign-ups would never be confirmed.
- [ ] Decide on the Supabase plan. Free projects are paused after a period without use and have no automatic backups.

## 2. Create the Vercel project

1. Vercel → **Add New → Project** → import the GitHub repository.
2. **Root Directory:** `frontend`. Keep "Include files outside the root directory" on, because the lock file is one level up.
3. Framework: Next.js. Leave the build and install commands as detected.
4. **Settings → Functions → Region:** Frankfurt (`fra1`). The database is in Frankfurt (`eu-central-1`), and each page asks it several questions, so distance adds up.
5. Environment variables, for Production and Preview:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The **publishable** key |
| `NEXT_PUBLIC_SITE_URL` | The public address, for example `https://communityspacebank.example`, without a final `/` |

**Never add `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_DB_URL` to Vercel.** The website does not use them.

These values are built into the site. After changing one, deploy again.

Preview deployments use the same live database. Do not test with real people's data there.

## 3. Sign-in addresses (Supabase → Authentication → URL Configuration)

- **Site URL:** the public address.
- **Redirect URLs:** `https://<your-domain>/**` and `http://localhost:3000/**`.
- Email templates: use the links in [SUPABASE_SETUP.md](SUPABASE_SETUP.md#3-auth-configuration-dashboard-one-time).

## 4. Your own domain

1. Vercel → Settings → **Domains** → add it and create the DNS records shown.
2. Change `NEXT_PUBLIC_SITE_URL`, deploy again, and update the Site URL and Redirect URLs in Supabase.

HTTPS certificates are automatic.

## 5. Database changes

All 17 migrations are applied. For later changes:

```bash
npm run db:verify              # every migration on a new, local database
npm run test:db
npm run db:backup              # copy of the current data
npm run db:push                # shows what would be applied
npm run db:push -- --apply
npm run db:inspect             # checks tables, policies, permissions, storage
npm run db:types:remote        # then commit the types if they changed
```

Migrations only add or replace; they never drop tables or delete records. There is no automatic undo: write a new migration to correct a mistake. Storage buckets and their policies are part of the migrations.

## 6. Check the live site

```bash
npm run smoke -- https://<your-domain>
```

This only reads. Then try by hand:

- [ ] Register with a real address; the email arrives and its link opens the new site
- [ ] Password reset with a real inbox: the link opens "Choose a new password", then the site asks to sign in again
- [ ] Sign out, refresh, and open `/dashboard`: the sign-in page appears
- [ ] Create a listing with a photo and opening times; submit it
- [ ] Approve it as administrator; it appears in Explore Spaces
- [ ] From a second account, ask a question and request a time
- [ ] Accept it; both people see their notifications and the calendar shows it as booked
- [ ] Cancel it; the time is free again
- [ ] Start a verification with evidence; the evidence link does not open when signed out
- [ ] Send a report and resolve it
- [ ] `/admin` is refused to an ordinary account
- [ ] Repeat the main steps on a phone
- [ ] Remove the test listing and bookings

## 7. Errors and logs

- Visitors see a plain message with a reference number, never technical details.
- **Vercel → Logs** shows the matching error; search for the reference. Entries start with labels such as `[db-error]`, `[auth]`, `[search]` or `[evidence]`. `[supabase] … trying again` means a dropped connection was repaired; many of them point to a network or Supabase problem.
- **Supabase → Logs** has database, sign-in and storage logs.
- Vercel keeps logs for a limited time that depends on the plan. For alerts, connect an error tracking service later.

## 8. Backup and recovery

| What | How |
| --- | --- |
| Data | Paid Supabase plans: daily backups, restored from the dashboard. Free plan: run `npm run db:backup` regularly and before every migration. |
| Accounts and passwords | Only in Supabase's own backups. `db:backup` does not include them. |
| Uploaded files | Not part of any database backup. Download important buckets separately. |
| Database structure | The migrations in Git recreate it on an empty project |
| Website | Vercel → Deployments → an earlier one → **Promote to Production**. Check first that it works with the current database. |

`db:backup` writes one JSON file to `.cache/backups` on your computer. It is meant for looking up or repairing records. There is no automatic restore from it, so do not rely on it alone once real people use the site.

If the database is damaged: hide the site (Vercel → pause the project), restore the latest backup, run `npm run db:inspect` and the smoke test, then open the site again.

## 9. If something goes wrong

| Problem | Look at |
| --- | --- |
| "Missing environment variable" | Section 2; deploy again after adding it |
| Email links open localhost or the wrong site | Section 3 |
| "Publish" is refused in an old version | Deploy the current version |
| Photos do not load | `NEXT_PUBLIC_SUPABASE_URL` must be the same as when the site was built |
| Pages are slow | Region in section 2 |
| Everything fails after a quiet period | A free Supabase project may be paused; restore it in the dashboard |
