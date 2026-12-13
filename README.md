# Spencer Lane — Portfolio

Photo & film portfolio for Spencer Lane (@spencerchicken). Built with Astro + Vercel.

**Public site:** Home · Sports · Commercial · Film · Portraits · Street · Testimonials · About. Each work type has its own tab and gallery, so sports and commercial work never mix. Photos open in a full-screen lightbox (arrow keys or swipe). Videos play inline.

## Adding new work (no code)

Everything the public pages show lives in the **`content/`** folder:

```
content/
  photos/
    sports/
      01-texas-legends/        ← an album: shows as its own section on the Sports tab
      02-squadrons/
      03-legacy-vs-north-forney/
    commercial/
      01-matador/  02-monterey-hostel/  03-on-set/
    portraits/                 ← photos straight in a tab folder work too (no album heading)
    street/
  videos.json                  ← YouTube / Vimeo links or hosted video files
  testimonials.json            ← client quotes
  site.json                    ← name, contact, socials, about text, tab order + intros
```

**Add photos**
1. Export JPGs (about 2000px on the long edge is plenty; the site makes smaller copies automatically).
2. Drop them into the right folder, e.g. `content/photos/sports/04-tyler-legacy-homecoming/`.
   - Albums show in folder order, so start names with `01-`, `02-`… to control the order. The number is hidden: `04-tyler-legacy-homecoming` shows as "Tyler Legacy Homecoming".
   - Photos inside an album show in filename order.
   - Optional: name a file like `01-game-winner.jpg` and "Game winner" becomes its alt text.
3. Run `npm run dev` to check it, then commit and push. Vercel redeploys on its own.

**Add a whole new tab:** create a new folder in `content/photos/` (e.g. `content/photos/events/`). It appears in the nav automatically. To give it a nicer title, an intro or a position in the menu, add it to `categories` in `content/site.json`.

**Add a video:** upload it to YouTube or Vimeo, or anywhere that gives you a direct .mp4 link. Then add an entry to `content/videos.json`:

```json
{
  "title": "Texas Legends — Cinematic Edit",
  "category": "sports",
  "client": "Texas Legends",
  "description": "One sentence about the shoot.",
  "youtube": "https://www.youtube.com/watch?v=XXXXXXXXXXX"
}
```

Use `"vimeo": "https://vimeo.com/123456"` or `"video": "https://…/file.mp4"` instead of `youtube` if you need to. `"poster": "…jpg"` sets the cover image (YouTube covers are automatic). `category` must match a tab's folder name (`sports`, `commercial`, `film`, …).

**Add a testimonial:** add `{ "quote": "…", "name": "…", "company": "…", "photo": "optional image URL" }` to `content/testimonials.json`. The first one in the list is also featured on the home page.

**Change the home hero photo:** set `homeHero` in `content/site.json` to a photo's path inside `content/photos/`, e.g. `"sports/02-squadrons/DSC01474.jpg"`.

> JSON tip: every entry except the last needs a comma after its closing `}`. If the site errors after an edit, a missing or extra comma is the usual reason.

Old links keep working: `/portfolio` and the old case-study pages redirect to `/commercial`, and `/work-with-me` redirects to the About page's contact section. Shop, UGC and the `/admin` panel are unchanged and still run from the database, but the admin's Portfolio and Testimonials screens no longer drive the public pages. The `content/` folder does.

---

## Legacy: database-backed pages (Shop, UGC, admin)

## Run locally

```bash
npm install
npm run dev
# → http://localhost:4321
```

You need the environment variables below set locally (a `.env` file works — Astro loads it automatically). Without them, pages that read from the database will error.

## Environment variables

| Variable | What it's for | Where it comes from |
|---|---|---|
| `DATABASE_URL` | Postgres connection string | Vercel project → Storage → your Postgres/Supabase store → env var, or your provider's dashboard directly |
| `BLOB_READ_WRITE_TOKEN` | Image/file uploads from the admin panel | Vercel project → Storage → your Blob store → env var |
| `ADMIN_PASSWORD_HASH` | The admin password, bcrypt-hashed (never store it in plaintext) | Generate with `node -e "console.log(require('bcryptjs').hashSync('YOUR_PASSWORD', 10))"` |
| `SESSION_SECRET` | Signs the admin session cookie | Any long random string, e.g. `openssl rand -hex 32` |
| `RESEND_API_KEY` | Sends the Work With Me contact form to your inbox | resend.com (free tier) → API Keys |

Set all five in the Vercel dashboard (Project → Settings → Environment Variables) so the live site has them too.

## One-time database setup

Run `src/lib/schema.sql` once against your Postgres database (Supabase's SQL editor, or `psql "$DATABASE_URL" -f src/lib/schema.sql`) to create all tables — it's safe to re-run any time since everything uses `if not exists`. If you're upgrading an existing database, run whichever `src/lib/migrations/*.sql` files you haven't applied yet, in order (each is additive — no data loss).

**Note:** Supabase's SQL editor rejects multi-statement pastes — run each statement one at a time if you hit that error.

Then seed the existing portfolio items + starter copy: `npm run seed`.

After that, everything is managed from `/admin` — this only needs to happen once.

## Using the admin panel

Go to `/admin`, enter the password, and you'll land on the dashboard:

- **Portfolio** — add/edit/delete/reorder case studies shown on `/portfolio`. Each one has a client name (or leave blank for a personal project), a logo (shown in the homepage client strip), a cover image, and a description of what you delivered (shown on its own `/portfolio/[slug]` page).
- **Testimonials** — quotes that rotate on `/portfolio`; optionally link one to a specific case study to also show it on that project's page.
- **Shop** — add/edit/delete/reorder digital products (LUTs/presets) shown on `/shop`. Products marked **Active** appear publicly with a "Notify me" button (no real checkout yet — see below).
- **Work With Me** — the intro paragraph and services list shown on `/work-with-me`.
- **Messages** — contact form submissions (also emailed to you directly via Resend).
- **Analytics** — self-hosted visitor tracking (no third-party service). Page views + unique visitors for today/7/30 days/all-time, a daily views chart for the last 30 days, and top pages. Tracked via `src/middleware.ts` on every real page request (not admin/API/assets) using a first-party `visitor_id` cookie.
- **UGC** — reels/clips (native video upload or TikTok/Instagram/YouTube embed) shown on `/ugc`, a UGC portfolio page meant to be sent directly to brands. It's hidden from the nav by default — flip it on from Settings whenever you're ready to list it publicly.
- **Settings** — hero background (image or video) + tagline, About bio/photo, contact info, socials, UGC page headline/intro/contact line, and checkboxes for which nav tabs are visible (hiding a tab just removes it from the menu — the page still works via direct link).

Every save takes effect on the live site immediately — no rebuild or redeploy needed.

## Turning on real checkout later

The shop is data-modeled for Stripe but checkout isn't wired up. Each product has a `stripe_price_id` field ready to fill in — when you're ready, that's the hook point for a real "Buy" button + Stripe Checkout session instead of the current "Notify me" form.

## Deploy to Vercel

The project already has the `@astrojs/vercel` adapter configured (`output: 'server'`) and `engines.node: "20.x"` pinned in `package.json` (required — the adapter doesn't recognize newer Node majors and falls back to a runtime Vercel has since retired). Push to GitHub and Vercel will build and deploy automatically. Make sure the five environment variables above are set in the Vercel project settings first — the site won't render without them.

## Where things live in code

| What | File |
|---|---|
| Database queries | `src/lib/db.ts` |
| Table definitions | `src/lib/schema.sql` (fresh install), `src/lib/migrations/` (upgrades) |
| Admin auth (password check, session cookie) | `src/lib/auth.ts`, `src/middleware.ts` |
| Image/file uploads | `src/lib/blob.ts` |
| Contact form email | `src/lib/email.ts`, `src/pages/api/contact.ts` |
| Public pages | `src/pages/index.astro`, `about.astro`, `portfolio.astro`, `portfolio/[slug].astro`, `shop.astro`, `shop/[slug].astro`, `work-with-me.astro` |
| Admin pages | `src/pages/admin/*.astro` |
| Admin API routes | `src/pages/api/admin/*.ts` |
| Nav / global page chrome (film grain, cursor, nav visibility) | `src/layouts/Layout.astro` |

## Placeholders still worth replacing

- [ ] **Showreel** — `/portfolio` shows a "Showreel coming soon" placeholder. Once you've cut a reel, swap the placeholder block in `src/pages/portfolio.astro` for a real embed.
- [ ] **Hero background** — set a real video or photo of yourself via `/admin/settings` (currently falls back to the same coastal placeholder image as before).
