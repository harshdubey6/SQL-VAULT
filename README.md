# SQL Vault

A private library for your Microsoft Fabric SQL queries. Organize queries into nested folders, tag them, search every line of SQL, format them as T-SQL and copy them straight into Fabric.

**Stack:** Next.js 16 (App Router, TypeScript) · Neon Postgres + Drizzle ORM · Motion · CodeMirror 6 · Tailwind CSS v4 · paper-and-ink UI

## Features

The design is a warm paper canvas with a grid background, bold black-outlined cards with hard offset shadows, coral accents, and monospace labels.

- **Library** (left zone): nested, colored folders with queries inside them, plus a **Favorites** section.
  - Double-click any item to rename it, or right-click for its menu.
  - Drag a query or folder onto a folder to move it. Drop it on **My queries** to move it to the top level.
  - The filter box searches names, tags and SQL.
- **Editor** (center zone): a dark T-SQL code card with syntax highlighting and autocomplete.
  - A floating status bubble shows *saved / unsaved / saving*.
  - A control pill offers Format, Copy, Save, text size and focus mode.
- **Open tabs** run along the bottom as numbered steps. Drag them to reorder. They are restored when you return.
- **Right column**:
  - **Query card**: name, description, folder, tags, favorite, and **Back / Next** through your library.
  - **Versions**: earlier saves, which you can restore.
  - **Stats**: when the query was created and updated, and how often it was copied.
- **AutoSave** (toggle in the header) saves 1.5 s after you stop typing. `Ctrl/⌘+S` saves at any time.
- **Copy** copies the selection, or the whole query when nothing is selected. Copies are counted.
- **Search** (`Ctrl/⌘+K`) across names, tags, descriptions and SQL text.
- **Export / import** of the whole vault as JSON, for backups.

### Keyboard shortcuts

| Keys | Action |
|---|---|
| `Ctrl/⌘+K` | Search everything |
| `Alt+N` | New SQL query |
| `Ctrl/⌘+S` | Save |
| `Shift+Alt+F` | Format as T-SQL |
| `Alt+W` | Close the current tab |
| `Alt+←` / `Alt+→` | Previous / next tab |

## Security

| Layer | What it does |
|---|---|
| Password | Stored only as a **scrypt** hash (`APP_PASSWORD_HASH`). It is never stored in plain text. |
| Session | HS256-signed JWT in an `httpOnly`, `Secure`, `SameSite=Lax` cookie with a `__Host-` prefix. It expires after 7 days. |
| Authorization | `proxy.ts` redirects signed-out visitors early. **Every** Server Action, route handler and data read then checks the session again (`requireOwner()`). |
| Brute force | Stored in the database, so it works on serverless: 5 failures per IP in 15 minutes, or 30 globally, locks login for 15 minutes. Each failure also adds a random delay. |
| Input | Every action validates its input with Zod, including length limits, tag patterns, folder depth and cycle checks. All SQL runs through Drizzle as parameterized statements. |
| Errors | Internal errors are logged on the server and are never sent to the browser. |
| CSRF | Next.js Server Actions check the request's Origin header. Cookies are `SameSite`. |
| Headers | CSP (`default-src 'self'`, `frame-ancestors 'none'`), HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, a locked-down Permissions-Policy, and `noindex`. |

To **sign out every device**, change `AUTH_SECRET`.

## Run locally

```bash
npm install
npm run setup -- "choose-a-strong-password"   # writes .env.local
npm run dev                                    # http://localhost:3000
```

Without a `DATABASE_URL`, the app uses an embedded Postgres (PGlite) in `./.pglite` (override the folder with `PGLITE_DIR`) and migrates it automatically, so no database setup is needed.

## Deploy to Vercel

1. Push this folder to a GitHub repository, then **Import** it at [vercel.com/new](https://vercel.com/new).
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This adds `DATABASE_URL` for you.
3. Generate your secrets locally:
   ```bash
   npm run hash-password -- "choose-a-strong-password"
   ```
   Add the printed `APP_PASSWORD_HASH` and `AUTH_SECRET` under **Settings → Environment Variables**.
4. **Deploy.** The build runs `scripts/migrate.ts` first, so the tables are created on every deploy.

> Preview deployments share the production database unless you enable Neon's branch-per-preview option in the integration settings.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Migrate the database (if `DATABASE_URL` is set), then build |
| `npm run setup -- "<pw>"` | Create `.env.local` with a secret and a password hash |
| `npm run hash-password -- "<pw>"` | Print the values for Vercel |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run typecheck` / `npm run lint` | Run the type checker / linter |

## Project layout

```
src/
  proxy.ts                 early auth redirect (Next 16's "middleware")
  app/
    login/                 animated unlock screen
    page.tsx               vault (streams in behind <Suspense>)
    actions/               Server Actions: auth.ts, vault.ts (all guarded)
    api/export/route.ts    authenticated JSON backup
  db/                      Drizzle schema + Neon/PGlite client
  lib/auth/                password hashing, JWT, session, rate limit
  lib/                     validation (zod), data access layer, tree helpers
  components/
    fx/                    animated logo
    vault/                 header + stepper (chrome), library (explorer), editor + side cards, palette
    ui/                    button, menu, confirm dialog
drizzle/                   SQL migrations
scripts/                   setup, hash-password, migrate
```
