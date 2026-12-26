# Women-focused verification

A provider can describe a space as women-friendly or women-only. That is the provider's own statement. **Platform Verified** means an administrator has checked the provider's answers and evidence. It is not a guarantee of anyone's safety, and every page that explains the badge says so.

## The two are stored separately

| Fact | Column in `space_women_features` | Who can set it |
| --- | --- | --- |
| Declared by the provider | `women_friendly`, `women_only`, `women_led_provider` and the feature lists | People who manage the space |
| Platform Verified | `verification_status`, `verified_at`, `verified_until` | Only `decide_verification_request()` and `revoke_verification()`, called by an administrator |

Providers have no permission to write the second group. The badge shows only while the status is `verified` **and** `verified_until` is in the future.

## Steps

```
draft ──submit──► pending ──start review──► under review ──► verified
  ▲                  │                          │        ├──► rejected
  │                  └──────── decide ──────────┘        └──► changes requested ──submit again──► pending
  └── save for later            (provider can withdraw a draft, pending or changes-requested request)
```

1. **Provider:** Dashboard → My Spaces → the space → **Verification** → choose what to verify → **Start checklist**.
2. **Checklist and evidence:** each item takes an answer (Yes, Partly, No, Not applicable), details, and photos or PDF files. Answers can be saved and finished later.
3. **Submit for review:** refused until every required item is answered and evidence is attached where it is needed. Administrators get a notification.
4. **Administrator:** Administration → **Verification** → the request. They can start a review, verify (3, 6, 12, 24 or 36 months), request changes and mark the items concerned, or reject. Anything except verifying needs a message.
5. **Provider:** gets a notification with the message. After "changes requested" the same request can be corrected and sent again.

The database stores each reviewer and the time of each decision. The provider sees the decision and message, but not which administrator reviewed it.

## When the badge disappears

- The provider changes any declared women-focused feature.
- The validity period ends.
- An administrator removes it, with a reason.

A decision is also refused if the provider changed the declared features after submitting.

An administrator cannot review a space they manage.

## Checklist

Eleven items are included: washroom availability (evidence needed), washroom condition, lighting, privacy, security, menstrual hygiene, childcare, access, women-only arrangements (women-only requests), usage policies, and additional information (optional). Administrators edit, add or switch off items under **Settings → Verification checklist**. Items are switched off rather than deleted, so older requests stay readable.

## Evidence files

- Private bucket `verification-evidence`: JPG, PNG, WebP or PDF, up to 5 MB each and 15 files per request.
- There are no public links. `/evidence/{id}` checks the signed-in person's access and redirects to a link that works for 60 seconds.
- People who manage the space can open them. Administrators can open them once the request is submitted. Nobody else can.

## Where it lives

- Database: `backend/supabase/migrations/20261226000400_women_verification.sql`
- App: `frontend/src/features/verification/`, `app/dashboard/spaces/[id]/verification`, `app/admin/verifications`
- Tests: `tests/integration/db/verification-reports.test.ts`, `tests/integration/live/moderation.live.test.ts`, `tests/e2e/verification.spec.ts`

Organisations have a separate, simpler verification (is this organisation who it says it is?), described in [ADMIN_DASHBOARD.md](ADMIN_DASHBOARD.md).
