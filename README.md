<p align="center"><img src="public/og.png" alt="Roof" width="720"></p>

# Roof

**כל הבית תחת גג אחד** (the whole home under one roof). Shared household management: Bills, fixed expenses and income, tasks, a shared calendar and reminders, on one dashboard that tells the household what needs attention. Bills and receipts (electricity, water, arnona, gas, internet, phones, cloud) come in from Gmail on their own.

**Live:** [roof.tomerchermesh.com](https://roof.tomerchermesh.com)

<p>
  <img src="docs/home-light-he.png" alt="Dashboard" width="190">
  <img src="docs/money-stats-light-he.png" alt="Bills" width="190">
  <img src="docs/calendar-light-he.png" alt="Shared calendar" width="190">
  <img src="docs/tasks-light-he.png" alt="Tasks" width="190">
  <img src="docs/home-dark-he.png" alt="Dashboard, dark mode" width="190">
</p>

## What it does

- **Dashboard** with open bills, this month's spending against fixed costs and income, what's due in the next two weeks, today's tasks, the week ahead, and insights (a bill above its average, a bill that didn't arrive, income that's ending, who carries the open tasks).
- **Bills from Gmail**: a daily read-only search finds bills and receipts from Israeli providers, reads the amount, due date and billing period, and files each under its fixed expense. Direct debits are marked as such. Gmail labels named after a category (Home/Arnona, חשמל, ועד בית) bring in and classify the mail filed there. A bill and its receipt are paired, credit notes are counted as credits, and amounts that are only in the PDF are read on the phone. Extra senders (daycare, say) can be added per household.
- **Fixed expenses** grouped by category, with the average of recent bills, and **fixed income** that runs forever or until a month you pick.
- **Stats over time**: 6, 12 or 24 months stacked by category, each category bill by bill against its average, and insights (this year against last, the same season last year, summer against winter electricity, the heaviest month).
- **Shared calendar**: each member picks which Google calendars to share, with details or as "busy" only, plus household events made in the app. Bills and reminders show on their due dates.
- **Tasks** with assignees and repeats, and **reminders** for rent and other payments.
- **Sync** daily at an hour set per household, when the app opens, and from the sync button.
- **Private households**: Google sign-in, one household per user, joined only with a personal invite link that expires in a week.
- Hebrew (RTL) and English, light and dark, built for the phone and installable to the home screen. A cozy look: pastel tiles, the logo's roof drawn on the home screen, and drawn icons in the same style throughout.
- **Feedback** goes to the household's D1, by email, and to the shared feedback list on the admin site, with no names or emails.

## Stack

React 19, Vite, Tailwind CSS 4 and React Router on the front end; a Cloudflare Worker (Hono) serving the API and the static app; Cloudflare D1 for data; an hourly Cron Trigger for the daily sync. Google OAuth with PKCE; Google tokens are stored encrypted with AES-256-GCM. Sessions are HttpOnly cookies, mutating requests need a custom header and a same-origin check, and every response carries a strict Content Security Policy.

## Setup

1. **Google Cloud**: create an OAuth client (Web application) with the redirect URI `https://roof.tomerchermesh.com/api/auth/callback` (and `http://localhost:8787/api/auth/callback` for development). On the consent screen add the scopes `openid`, `email`, `profile`, `gmail.readonly` and `calendar.readonly`, and enable the Gmail API and the Google Calendar API.
2. **Cloudflare**: `npx wrangler d1 create roof`, put the id in `wrangler.jsonc`, then `npm run db:migrate`.
3. **Secrets**: `npx wrangler secret put GOOGLE_CLIENT_SECRET`, `TOKEN_KEY` (`openssl rand -base64 32`) and `INTERNAL_SECRET` (`openssl rand -hex 24`). Set `GOOGLE_CLIENT_ID` in `wrangler.jsonc`.
4. **Deploy**: Cloudflare Workers Builds is connected to this repository. A merge to `main` builds and deploys to `roof.tomerchermesh.com`, every other branch gets a preview version, and GitHub publishes a release. New migrations are applied with `npm run db:migrate` before merging.

Optional: feedback can also be emailed by adding a `send_email` binding named `FEEDBACK_EMAIL` and a `FEEDBACK_TO` variable.

## Development

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in, and set DEV_LOGIN=true for sample data
npm run db:migrate:local
npm run build && npm run dev:worker   # http://localhost:8787, demo sign-in at /api/auth/dev
npm test
```

## License

All rights reserved. See [LICENSE](LICENSE).

Built by [Tomer Chermesh](https://tomerchermesh.com) · [Buy me a coffee](https://buymeacoffee.com/tomerchermesh)
