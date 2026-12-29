# Security review

Reviewed on 26 December 2026, after the database changes were applied to the hosted project. Sessions and password reset were reviewed again on 29 December 2026.

## How access is enforced

The database decides. The app uses only the publishable key and the signed-in person's own session, so a bug in a page cannot show or change more than that person is allowed. The service-role key is used only by command-line scripts and tests on a developer's machine.

## Checked

| Area | Result | Evidence |
| --- | --- | --- |
| Row Level Security | On for every table; no table was exempted | `npm run db:inspect` |
| Public visitors | Cannot read bookings, reports, notifications, verification requests or profiles | `db:inspect`; live tests |
| Private address | Street address, PIN code and coordinates are not readable through the API, or guessable through search | Database, live and end-to-end tests |
| Administrator role | Cannot be chosen at sign-up, self-assigned or granted through the app | Database and live tests |
| Administrator pages | All are closed to visitors and ordinary accounts by direct address | `admin.spec.ts` |
| Listing approval | Cannot be skipped by a direct database request | Database and live tests |
| Verification badge | Providers cannot set it; administrators cannot review their own spaces | Database tests |
| Evidence files | Private bucket, 60-second links; refused to other accounts, visitors, and administrators before submission | Live and end-to-end tests |
| Reports | Only the reporter and administrators. Internal notes and the reporter's name never reach the provider. | Database and end-to-end tests |
| Notifications | Own rows only; cannot be created through the API | Database tests, `db:inspect` |
| Organisations | Members can do what their membership role allows, and nothing after leaving | Database, live and end-to-end tests |
| Bookings | Overlaps are impossible, including simultaneous acceptance | Database and live tests |
| Audit log | Readable by administrators; nobody can change it through the API | Database tests |
| Secrets | None in tracked files or in the built app. `.env*` files and backups are git-ignored. | File, history and build search |
| Signing out | Ends the session for refreshes, typed addresses, the Back button, other tabs and a reopened browser. Cookies of an ended session are refused. | `session.spec.ts` |
| Password reset | A reset link opens only the new-password page. A new password ends every session of the account. | `session.spec.ts`, `auth-confirm.test.ts` |
| Redirects | `next` accepts only addresses on this site | Unit and end-to-end tests |
| Dependencies | `npm audit --omit=dev`: 0 known vulnerabilities on the review date | Command output |
| Spam | At most 10 reports and 20 enquiries per person per day | Database |

## Found and fixed

| Problem | Fix |
| --- | --- |
| A password-reset link left the account signed in, and cookies of an ended session were accepted for up to an hour | [AUTHENTICATION_SESSION_FIX.md](AUTHENTICATION_SESSION_FIX.md) |
| Location search matched the private street address, so an address could be worked out by trying searches | Search uses only the public area, city, state and full PIN code |
| Sign-in and other forms had no method. Pressing the button before the page finished loading could have put the password in the page address. | All these forms use POST |
| The new API returned hidden listings to their owner | The API returns public listings only |
| Files of deleted listings stayed in storage | The uploader can remove them, and deletion does |
| A dropped connection to Supabase could look like "no open times", "page not found" or a missing administrator role | Failed reads are errors, never empty answers. Read-only requests and sign-in are repeated; writes are not. |
| No security headers | Framing, content sniffing, plug-ins and foreign form targets are blocked; referrers are limited |

## Remaining risks and recommendations

1. **Listing photos are public files.** A photo of a draft can be opened by someone who has its exact, random address. Do not upload private documents as photos.
2. **Hosted `space-photos` limit is 10 MB**, while the app and migrations use 5 MB. Someone calling Storage directly could upload up to 10 MB. Set it to 5 MB in Supabase → Storage.
3. **Session cookies can be read by scripts on the page.** The Supabase browser client needs this for uploads. The app does not insert unescaped HTML. A strict Content Security Policy for scripts would add protection and is a sensible later step.
4. **Rate limits for sign-in and sign-up** are Supabase's. Turn on CAPTCHA and leaked-password protection (Authentication settings) before a public launch.
5. **Administrators have no second factor.** Supabase supports it; the app does not require it yet.
6. **An unused `.env.local` in the project's root folder** repeats secrets. Git ignores it. Delete it.
7. **Backups made with `npm run db:backup` contain personal data.** Keep them private and delete old ones.
8. **A copied token works against the Supabase API until it expires**, at most one hour, even after signing out. The website itself refuses it. A shorter token life can be set in Supabase.
9. This was a review by the development team's tools and tests, not an independent penetration test.
