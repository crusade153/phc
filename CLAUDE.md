# Health Routine PWA

## Project Context

- Purpose: hourly-ish PWA push reminders for a GLP-1-style lifestyle routine.
- MVP user: one personal user, Duk-sama.
- Phase 2: expand to about 40 team members with per-user wake time customization.
- Domain: `routine.zettai.co.kr` under the KIMARI brand.
- Cost target: monthly 0 won within Vercel Pro limits.

## Fixed Stack

- Next.js 15+ App Router, TypeScript, Tailwind CSS
- Neon Postgres with `@neondatabase/serverless`
- Vercel Pro hosting
- Web Push API with `web-push` and VAPID
- Vercel Cron
- Manual PWA manifest and native service worker

## MVP Rules

- Keep routine messages in code constants, not in the database.
- Store only push subscriptions in Neon.
- Use one table:

```sql
create table push_subscriptions (
  id serial primary key,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz default now()
);
```

- Cron schedule is `0,30,40,50 * * * *`.
- Convert UTC to KST inside the cron route.
- Do not add auth, check-in tracking, message admin, or multi-user behavior during Phase 1.

## Required Environment Variables

```bash
DATABASE_URL=postgresql://...
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
CRON_SECRET=...
```

## Acceptance Checks

- `npm run build` passes.
- Root page shows the notification subscription button and 11 routine items.
- `POST /api/subscribe` stores a Web Push subscription.
- `GET /api/cron/notify` returns `401` without the correct bearer token.
- `GET /api/cron/notify` returns `skip` or `sent` with the correct bearer token.
- Installed iOS 16.4+ PWA can request notification permission from a user click and receive a scheduled push.
