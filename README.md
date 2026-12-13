# Spencer Lane — Portfolio

Photo & film portfolio for Spencer Lane (@spencerchicken). Built with Astro + Vercel.

**Public site:** the home page offers two choices, **Photo** and **Video**. Each is its own little site:

- **Photo** (`/photo`): Sports, Commercial, Gallery. Each tab shows its projects; click one to see its photos as a small index (click any photo to view it full size on white: click the left or right half, use arrow keys or swipe).
- **Video** (`/video`): your films and cinematography (sports and commercial), one picture per project.
- **UGC** (`/ugc`): kept separate. It's linked under the two choices on the home page and in every footer.

Testimonials and Contact are in the footer.

## Adding new work (no code)

Everything the public pages show lives in the **`content/`** folder:

```
content/
  photos/                        ← the Photo side
    sports/
      01-texas-legends/          ← one project; shows as "Texas Legends"
      02-laketown-squadron/
    commercial/
      01-matador/  02-monterey-hostel/  03-lightbox-on-set/
    gallery/
      01-kayla/  02-space/
  videos.json                    ← the Video and UGC sides
  testimonials.json              ← client quotes
  site.json                      ← name, contact, socials, about text, photo tab order, covers
```

**Add photos to a project:** export JPGs (about 2000px on the long edge) and drop them into the project's folder. They show in filename order.

**Add a new project:** make a new folder inside a tab, e.g. `content/photos/sports/04-tyler-legacy-homecoming/`. The number sets the order and is hidden, so it shows as "Tyler Legacy Homecoming".

**Add a new photo tab:** make a new folder in `content/photos/` (e.g. `content/photos/events/`). It appears on the Photo side on its own. Add it to `categories` in `site.json` to set its order and title.

**Add a film:** upload it to YouTube or Vimeo, or anywhere that gives a direct .mp4 link (small files can also go in `public/videos/`). Then add an entry to `content/videos.json`:

```json
{
  "album": "Matador",
  "title": "Matador — Cinematic UGC",
  "category": "ugc",
  "description": "One sentence about the shoot.",
  "youtube": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  "vertical": true
}
```

- `category`: `"ugc"` puts it on the UGC side. Anything else (e.g. `"commercial"`, `"sports"`) puts it on the Video side.
- `album` is the project name. Entries with the same `album` share one page (Matador has two videos).
- Use `"vimeo": "…"` or `"video": "https://…/file.mp4"` (or `"/videos/file.mp4"`) instead of `youtube` if needed.
- `"vertical": true` is for 9:16 phone-format videos.
- `"poster": "/posters/name.jpg"` sets the cover. Put the image in `public/posters/`. YouTube covers are automatic.

**Choose cover pictures:** in `site.json` → `covers`.
- `"photo"` / `"video"`: the two pictures on the home page.
- `"sports"`, `"commercial"`, `"gallery"`: the tabs on the Photo page.
- `"commercial/monterey-hostel"`: one photo project. `"video/chick-fil-a"` or `"ugc/onno"`: one film project.

The value is a photo path inside `content/photos/`, or an image in `public/` like `"/posters/onno.jpg"`. Without one, the first photo or the film's poster is used.

**Add a testimonial:** add `{ "quote": "…", "name": "…", "company": "…" }` to `content/testimonials.json`.

> JSON tip: every entry except the last needs a comma after its closing `}`. If the site errors after an edit, a missing or extra comma is the usual reason.

Old links keep working: `/sports`, `/commercial/…`, `/gallery` and the old `/portfolio` pages redirect to their new place, and `/work-with-me` goes to Contact. Shop and `/admin` are unchanged and still run from the database, but the admin's Portfolio, Testimonials and UGC screens no longer drive the public pages. The `content/` folder does.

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
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Private storage for client galleries and shop files | Cloudflare → R2 (see "Client delivery" below) |
| `STRIPE_SECRET_KEY` | Shop checkout | Stripe dashboard → Developers → API keys (`sk_test_…` to test, `sk_live_…` for real) |
| `STRIPE_WEBHOOK_SECRET` | Confirms paid orders even if the buyer closes the tab | Stripe → Developers → Webhooks (see "Shop checkout" below) |
| `SHOP_EMAIL_FROM` (optional) | Sender for download emails, e.g. `Spencer Lane <shop@spencerlane.co>` | A domain verified in Resend; without it Resend's test sender is used |

Set them in the Vercel dashboard (Project → Settings → Environment Variables) so the live site has them too.

## One-time database setup

Run `src/lib/schema.sql` once against your Postgres database (Supabase's SQL editor, or `psql "$DATABASE_URL" -f src/lib/schema.sql`) to create all tables — it's safe to re-run any time since everything uses `if not exists`. If you're upgrading an existing database, run whichever `src/lib/migrations/*.sql` files you haven't applied yet, in order (each is additive — no data loss).

**Note:** Supabase's SQL editor rejects multi-statement pastes — run each statement one at a time if you hit that error.

Then seed the existing portfolio items + starter copy: `npm run seed`.

After that, everything is managed from `/admin` — this only needs to happen once.

## Using the admin panel

Go to `/admin`, enter the password, and you'll land on the dashboard:

- **Portfolio** — add/edit/delete/reorder case studies shown on `/portfolio`. Each one has a client name (or leave blank for a personal project), a logo (shown in the homepage client strip), a cover image, and a description of what you delivered (shown on its own `/portfolio/[slug]` page).
- **Testimonials** — quotes that rotate on `/portfolio`; optionally link one to a specific case study to also show it on that project's page.
- **Delivery** — private client galleries (see "Client delivery" below).
- **Shop** — add/edit/delete/reorder digital products (LUTs/presets) shown on `/shop`, plus recent orders. Products marked **Active** with a file and a price get a Buy button once Stripe is connected (see "Shop checkout").
- **Work With Me** — the intro paragraph and services list shown on `/work-with-me`.
- **Messages** — contact form submissions (also emailed to you directly via Resend).
- **Analytics** — self-hosted visitor tracking (no third-party service). Page views + unique visitors for today/7/30 days/all-time, a daily views chart for the last 30 days, and top pages. Tracked via `src/middleware.ts` on every real page request (not admin/API/assets) using a first-party `visitor_id` cookie.
- **UGC** — reels/clips (native video upload or TikTok/Instagram/YouTube embed) shown on `/ugc`, a UGC portfolio page meant to be sent directly to brands. It's hidden from the nav by default — flip it on from Settings whenever you're ready to list it publicly.
- **Settings** — hero background (image or video) + tagline, About bio/photo, contact info, socials, UGC page headline/intro/contact line, and checkboxes for which nav tabs are visible (hiding a tab just removes it from the menu — the page still works via direct link).

Every save takes effect on the live site immediately — no rebuild or redeploy needed.

## Client delivery

Private galleries at `spencerlane.co/delivery/<name>-<random>` — your name and look, no third-party service.

- **Make one:** Admin → Delivery → New gallery (title, client, optional password, optional closing date, a note). Then drag the full-resolution JPEGs onto the gallery page. Your browser makes the web preview and thumbnail while uploading; clients download exactly the files you uploaded.
- **Send it:** "Copy link" on the gallery page. If it has a password, send that separately.
- **Clients can:** view full screen, heart favorites (you see the counts per photo), download one photo, or *Download all* / *Download favorites* — one .zip on Chrome/Edge desktop, one file after another elsewhere.
- **You see:** views, downloads and favorites per gallery. Set a gallery to Draft or Archived, or give it a closing date, to close it.
- Galleries are hidden from Google and from the site's analytics. Changing a password locks out anyone who used the old one.

**Storage setup (once, free up to ~10 GB):**
1. Cloudflare dashboard → R2 → *Create bucket* (e.g. `spencerlane-delivery`). Leave public access **off**.
2. Bucket → Settings → *CORS policy* → paste:
   ```json
   [{ "AllowedOrigins": ["https://www.spencerlane.co", "https://spencerlane.co", "http://localhost:4321"],
      "AllowedMethods": ["GET", "PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
   ```
3. R2 → *Manage API tokens* → *Create API token* → **Object Read & Write**, limited to that bucket. Copy the Access Key ID and Secret Access Key.
4. In Vercel add `R2_ACCOUNT_ID` (shown on the R2 overview page), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, then redeploy.

Locally, without those set, files go to `./.local-storage/` instead so everything can be tried offline.

## Shop checkout

LUTs/presets sell through Stripe Checkout (Stripe's own secure payment page; about 3% per sale, no monthly fee).

1. Admin → Shop: give each product a price, mark it Active, and upload its file (.zip/.cube) — it's stored privately in R2; buyers only ever get a personal link.
2. Vercel: add `STRIPE_SECRET_KEY`.
3. Stripe → Developers → Webhooks → *Add endpoint* `https://www.spencerlane.co/api/stripe/webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`. Redeploy.
4. After paying, the buyer lands on a thank-you page with their download button, and (with `RESEND_API_KEY` set) gets the link by email. Orders show at the bottom of Admin → Shop.

Use `sk_test_…` keys and card `4242 4242 4242 4242` to try it end to end before switching to live keys.

## Deploy to Vercel

The project uses the `@astrojs/vercel` adapter (`output: 'server'`, with the portfolio pages pre-built) and `engines.node: "26.x"` in `package.json` — Vercel discontinued Node 20. The adapter only knows Node 18/20, so `scripts/vercel-runtime.mjs` runs after `astro build` and sets the function runtime to the Node version the build used. Push to GitHub and Vercel will build and deploy automatically. Make sure the five environment variables above are set in the Vercel project settings first — the site won't render without them.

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
