# PowerMonitor — Electricity Consumption Monitoring

Angular 20 + Supabase web app for a **prepaid (LUKU) meter**. You record only the remaining balance shown on the meter at **08:30** and **16:30** each day, plus any **top-ups**. The app calculates day/night/24-hour use, cost, monthly totals and low-balance warnings. The rules are the same as in the Excel workbook.

## Calculation rules

| | Formula |
|---|---|
| Day units (08:30→16:30) | 08:30 balance + day top-ups − 16:30 balance |
| Night units (16:30→08:30) | 16:30 balance + night top-ups − next day's 08:30 balance |
| 24-hour total | Day + Night (or two morning readings if 16:30 was missed) |
| Top-up period | 08:30–16:29 → that day · 16:30–23:59 → that night · 00:00–08:29 → previous night |
| Tariff | total paid ÷ total units bought (fallback tariff until the first top-up) |
| **Check** flag | balance went up with no top-up recorded → excluded from totals |

The logic lives in `src/app/core/calc.ts` and is covered by `calc.spec.ts`.

---

## 1. Create the Supabase project

1. Create a project at <https://supabase.com>.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and click **Run**. This creates three tables and the **Row Level Security** policies. The script is safe to run again.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
   ⚠️ Never use the `service_role` key in this app. The build script refuses to embed it.

## 2. Enable Sign in with Google

1. In **Google Cloud Console → APIs & Services**:
   - Configure the **OAuth consent screen**.
   - Create an **OAuth client ID** of type *Web application*.
   - Under **Authorised redirect URIs**, add `https://<your-project-ref>.supabase.co/auth/v1/callback`.
2. In **Supabase → Authentication → Sign In / Providers → Google**:
   - Enable the provider.
   - Paste the Google Client ID and Secret.
3. In **Supabase → Authentication → URL Configuration**:
   - **Site URL**: your hosted URL, e.g. `https://power-monitor.vercel.app`
   - **Redirect URLs**: add `https://power-monitor.vercel.app/auth/callback` and `http://localhost:4200/auth/callback`
4. Recommended: under **Authentication → Sign In / Providers**, disable **Email** if you only want Google sign-in.

## 3. Run locally

```bash
npm install
# put your Project URL + anon key in src/environments/environment.ts
npm start            # http://localhost:4200
npm run test:ci      # unit tests (needs Chrome/Chromium; set CHROME_BIN if needed)
```

## 4. Host it

### Vercel or Netlify

`vercel.json` and `netlify.toml` are included. Each one sets the build command, the SPA fallback and the security headers.

1. Push the project to GitHub and import it in Vercel or Netlify.
2. Add the environment variables `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. Deploy. `npm run build:prod` writes `environment.ts` from those variables, then builds.
4. Add the deployed URL to Supabase **Site URL** and **Redirect URLs** (step 2.3).

### Other static hosts

Publish `dist/power-monitor/browser`. Rewrite unknown paths to `/index.html` and copy the headers from `netlify.toml`.

---

## Security

- **Row Level Security** on every table. Each user can only select, insert, update or delete rows where `user_id = auth.uid()`. The `anon` role has no table access. This was verified with a two-user test: cross-user reads, updates and deletes return nothing, and a forged `user_id` is rejected.
- **Database constraints** enforce non-negative balances, value ranges, text lengths, a fixed list of payment methods, and one reading per user per day.
- **OAuth uses the PKCE flow.** After sign-in the callback always goes to an internal route, so there are no open redirects.
- **Strict CSP** (`script-src 'self'`, no inline scripts):
  - The theme pre-paint script is in a separate file.
  - Critical-CSS inlining is turned off.
  - Fonts are self-hosted, so the site makes no third-party font or CDN requests.
- **Other HTTP headers:** HSTS, `X-Frame-Options: DENY`/`frame-ancestors 'none'`, `nosniff`, Referrer-Policy and Permissions-Policy.
- **CSV exports** escape cells to block spreadsheet formula injection.
- **Angular templates** escape all user text. There is no `innerHTML`.

## Design system

The colour tokens are built from the palette `#0066CC` (primary), `#24B364` (accent), `#F8F7FA` (canvas) and `#FFFFFF` (surface):

- `src/styles/primitives.css` holds the full scales.
- `src/styles/semantics.css` holds the role tokens for light and dark themes.

Every text/background pairing passes WCAG AA (≥ 4.5:1), and chart lines pass 3:1. Because `#24B364` is only 2.7:1 against white, it is used for fills and the logo with dark text on top. Green *text* uses the darker shade `--green-700`.

The UI is flat, with borders instead of gradients or heavy shadows. The font is **Exo 2** throughout.

## Project layout

```
src/app/core      models, calc (pure logic), Supabase client, auth, data store, guards
src/app/layout    shell: responsive sidebar (collapsible on desktop, drawer on mobile) + top bar
src/app/pages     login, auth callback, dashboard, daily log, top-ups, monthly summary, settings
src/app/shared    icon, SVG line/bar chart, sparkline, donut, status badge, CSV, formatting
supabase/         schema.sql (tables, constraints, RLS)
```
