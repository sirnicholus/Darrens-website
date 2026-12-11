# Darren's Speakeasy

The public site is the verified static prototype in `reference/Ref`, served by the Node process in `scripts/serve.ts`. Table requests and contact notes are stored in Supabase when that server is configured. A stored row is a received message, not a confirmed booking.

Requires Node.js 22.18 or newer. This machine verified the scripts with Node.js 24.18.0.

## Run locally

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:3000. The process listens on `127.0.0.1` and `PORT` (default `3000`).

`npm run dev` serves `reference/Ref` directly. `npm start` serves the built copy in `dist/` and expects `npm run build` first.

Copy `.env.example` to `.env` when you are ready to store rows. Without `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, both forms answer that saving is unavailable. For a local check of the forms on this machine, set `RESERVATION_STORE=memory` in `.env`. That setting also keeps contact messages in memory. Leave it unset on any shared or public environment. When `NODE_ENV` is `production`, the memory store is refused.

## Approved assets and public content

Approved files live in `reference/Ref` and are copied byte for byte into `dist/` by `npm run build`. Replace a file in place, or update the markup, CSS, and `scripts/lint.ts` together when a path changes.

| Path | Use |
| --- | --- |
| `assets/darrens-neon-logo.png` | Entry sign and header |
| `assets/venue/venue-loop.mp4` | Home loop, poster `record-wall.jpg` |
| `assets/venue/record-wall.jpg` | About photo |
| `assets/venue/bar-wall.png` | Reservations background |
| `assets/venue/artist-wall.jpg` | Events background |
| `assets/venue/album-door.jpg` | Gallery background |
| `assets/venue/retro-tv.jpg` | Social background |
| `assets/venue/cd-wall.jpg` | Contact background |
| `assets/venue/boombox-corner.jpg` | Gallery tile |
| `assets/venue/cook-loop.mp4` | Let Him Cook! background. H.264, no audio |
| `assets/venue/cook-poster.jpg` | Still shown while the background video is unavailable or reduced motion is enabled |

`album-door.jpg`, `artist-wall.jpg`, `boombox-corner.jpg`, `cd-wall.jpg`, `record-wall.jpg`, and `retro-tv.jpg` are WebP data in `.jpg` names. The local server reads the file header and sends `image/webp`. Keep those names; the verified markup and lint list depend on them.

Public copy has four sources:

- Page structure, headings, gallery captions, and both forms are in `reference/Ref/index.html`.
- The Friday, Saturday, and Sunday lineup and the social row are in `scripts/events-content.ts`. `npm run build` rewrites `reference/Ref/events-view.js` from that file.
- Address, hours, phone, email, directions, map, Instagram, and Facebook are in `scripts/contact-content.ts`. After editing those facts, put the result of `renderContactDetails()` back into the contact details block. `npm run lint` requires the HTML to match that function.
- The Let Him Cook! menu is in `scripts/menu-content.ts`. After editing a price, name, or description, put the result of `renderCookSection()` back into `reference/Ref/index.html`. The page is browse-only. Orders stay at the bar.

## Let Him Cook! background

The menu page loads `assets/venue/cook-loop.mp4` and `assets/venue/cook-poster.jpg` only on Let Him Cook!. The source clip is `PXL_20260912_081818043.mp4`. Store camera originals outside `reference/Ref` so they stay out of public builds.

To replace the footage, export a fast-start H.264 copy with no audio track to `reference/Ref/assets/venue/cook-loop.mp4`. Export a still from the same clip to `reference/Ref/assets/venue/cook-poster.jpg`. To adjust the crop for a different subject, change `--cook-focus` on `.cook-page` in `reference/Ref/styles.css`.

Add a dated night only after the venue publishes a start and an end. Use `America/Los_Angeles` instants on `datedEvents` in `scripts/events-content.ts`. Leave `href` empty for a social account the venue has not published. The build keeps that label visible and inactive.

## Configure Supabase

The browser never receives the service role key. `scripts/serve.ts` reads `.env` on startup and does not override variables already present in the environment.

```bash
cp .env.example .env
```

Set:

```bash
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Use the service role key from the Supabase project settings. `https` is required for a hosted project. `http` is accepted only for `localhost` and `127.0.0.1`.

The server writes with that key through the Data API:

- `POST /api/reservation-requests` inserts into `public.table_inquiries`
- `POST /api/contact-messages` inserts into `public.contact_messages`

Both tables enable row level security, revoke `anon` and `authenticated`, and grant `select` and `insert` to `service_role` only. Apply the migrations before either form is offered on a public URL.

This repo has no `supabase/config.toml` and no linked project. Supabase CLI 2.109.1 is installed here. `supabase projects list` returned no project. Create or select the staging project in the Supabase dashboard, then from this directory:

```bash
supabase init
supabase link --project-ref YOUR_STAGING_PROJECT_REF
```

`supabase init` creates `supabase/config.toml` and leaves the existing migration files in place. The database password is prompted, or pass it with `--password`. Do not commit the password, the service role key, or `supabase/.temp/`.

## Apply migrations in staging

Staging is a separate Supabase project from production. Link staging, review the pending files, then apply them. These two files are the whole local history:

- `supabase/migrations/20261210093648_table_inquiries.sql`
- `supabase/migrations/20261210183000_contact_messages.sql`

```bash
supabase db push --dry-run --linked
supabase db push --linked
supabase migration list --linked
```

`--dry-run` prints the migrations that would be applied. `--linked` targets the project from `supabase link`. Repeat the same three commands only after linking the production project, and only when production is the intended target.

This session did not link a project and did not apply either migration. No staging URL, service role key, or database password is configured on this machine.

## Verify the build

```bash
npm run lint
npm run typecheck
npm run verify:reservations
npm run verify:contact
npm run verify:events
npm run build
```

`npm run build` clears `dist/`, copies `reference/Ref`, and exits with an error if any copied file differs from the source. On 10 December 2026 those six commands passed and the build wrote 13 files to `dist/`.

`verify:reservations` and `verify:contact` use synthetic local submissions. `verify:events` checks the lineup and confirms the public Instagram profile for `@darrensspeakeasy`.

## Hosting

Nothing in this repository selects a host. There is no `vercel.json`, Netlify config, Dockerfile, or platform project file. The Git remote is `https://github.com/sirnicholus/Darrens-website.git`. This session did not deploy or push.

Use Vercel when a host is chosen. Import the existing GitHub repository. Set the production branch to `main`. Every other branch, including `cursor/serve-verified-speakeasy`, is a Preview deployment.

Project settings:

- Framework preset: Other
- Install command: `npm ci`
- Build command: `npm run build`
- Start command: `npm start`

`npm start` runs `node scripts/serve.ts --dir dist`. Vercel injects `PORT`. The process currently binds to `127.0.0.1`, so a public platform cannot reach it until that listen address is opened or a proxy on the same machine forwards to it. A static publish of `dist/` would also drop `POST /api/reservation-requests` and `POST /api/contact-messages`, because those routes exist only in the Node process.

Set the same variable names in two Vercel environments. Do not commit the values.

| Variable | Preview | Production |
| --- | --- | --- |
| `SUPABASE_URL` | Staging project URL | Production project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Staging service role key | Production service role key |

Leave `RESERVATION_STORE` and `CONTACT_STORE` unset in both environments. Apply the migrations to the staging project before the first Preview deployment that should save a form, and to the production project before production should save a form.

## Secrets

`.gitignore` ignores `.env`, every `.env.*` file except `.env.example`, `node_modules/`, `dist/`, `.vercel`, and `supabase/.temp`. `.env.example` contains empty placeholders. No `.env` file is present. The service role key is not in the tracked tree.

Confirm before any commit:

```bash
git status --short
git check-ignore -v .env .env.local .env.production .env.staging dist node_modules .vercel supabase/.temp
```
