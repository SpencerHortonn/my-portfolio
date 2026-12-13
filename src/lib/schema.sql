-- Run this once against the Postgres database (Supabase/Vercel SQL editor,
-- or `psql "$DATABASE_URL" -f src/lib/schema.sql`).
-- NOTE: Supabase's SQL editor rejects multi-statement pastes — run each
-- statement (each one ending in `;`) one at a time if you hit that error.

create table if not exists portfolio_items (
  id           serial primary key,
  title        text not null,
  caption      text not null default '',
  type         text not null check (type in ('video', 'photo', 'gallery')),
  orientation  text not null default 'landscape' check (orientation in ('landscape', 'portrait')),
  thumbnail    text not null default '',
  full_url     text not null default '',
  embed_url    text not null default '',
  video_file   text not null default '',
  images       jsonb not null default '[]',
  sort_order   integer not null default 0,
  published    boolean not null default true,
  created_at   timestamptz not null default now(),
  -- Case-study fields (v2)
  slug         text unique,
  client_name  text not null default '',
  client_logo  text not null default '',
  description  text not null default ''
);

create table if not exists shop_products (
  id               serial primary key,
  title            text not null,
  slug             text not null unique,
  description      text not null default '',
  price_cents      integer not null default 0,
  currency         text not null default 'usd',
  cover_image      text not null default '',
  gallery          jsonb not null default '[]',
  file_url         text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'active')),
  stripe_price_id  text not null default '',
  file_key         text not null default '',
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now()
);

create table if not exists site_settings (
  key   text primary key,
  value jsonb not null
);

create table if not exists testimonials (
  id            serial primary key,
  quote         text not null,
  author_name   text not null,
  author_role   text not null default '',
  photo         text not null default '',
  case_study_id integer references portfolio_items(id) on delete set null,
  sort_order    integer not null default 0,
  published     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists contact_messages (
  id         serial primary key,
  name       text not null,
  email      text not null,
  message    text not null,
  created_at timestamptz not null default now()
);

create table if not exists page_views (
  id         serial primary key,
  path       text not null,
  referrer   text not null default '',
  user_agent text not null default '',
  visitor_id text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists ugc_items (
  id           serial primary key,
  brand_name   text not null default '',
  platform     text not null default '',
  caption      text not null default '',
  video_file   text not null default '',
  embed_url    text not null default '',
  thumbnail    text not null default '',
  sort_order   integer not null default 0,
  published    boolean not null default true,
  created_at   timestamptz not null default now()
);

create index if not exists idx_portfolio_items_sort on portfolio_items (sort_order, id);
create index if not exists idx_shop_products_sort on shop_products (sort_order, id);
create index if not exists idx_testimonials_sort on testimonials (sort_order, id);
create index if not exists idx_page_views_created on page_views (created_at);
create index if not exists idx_page_views_path on page_views (path);
create index if not exists idx_ugc_items_sort on ugc_items (sort_order, id);

-- Client photo delivery + shop orders (see migrations/005_delivery_shop.sql)
create table if not exists galleries (
  id             serial primary key,
  slug           text not null unique,
  title          text not null,
  client_name    text not null default '',
  client_email   text not null default '',
  message        text not null default '',
  password_hash  text not null default '',
  cover_photo_id integer,
  status         text not null default 'live' check (status in ('draft', 'live', 'archived')),
  allow_download boolean not null default true,
  expires_at     timestamptz,
  created_at     timestamptz not null default now()
);

create table if not exists gallery_photos (
  id            serial primary key,
  gallery_id    integer not null references galleries(id) on delete cascade,
  filename      text not null,
  key_original  text not null,
  key_preview   text not null,
  key_thumb     text not null,
  width         integer not null default 0,
  height        integer not null default 0,
  bytes         bigint not null default 0,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists idx_gallery_photos_gallery on gallery_photos (gallery_id, sort_order, filename);

create table if not exists gallery_favorites (
  photo_id    integer not null references gallery_photos(id) on delete cascade,
  gallery_id  integer not null references galleries(id) on delete cascade,
  visitor     text not null,
  created_at  timestamptz not null default now(),
  primary key (photo_id, visitor)
);

create table if not exists gallery_events (
  id          serial primary key,
  gallery_id  integer not null references galleries(id) on delete cascade,
  kind        text not null check (kind in ('view', 'download', 'download_all')),
  photo_id    integer,
  created_at  timestamptz not null default now()
);

create index if not exists idx_gallery_events_gallery on gallery_events (gallery_id, kind);

create table if not exists shop_orders (
  id                 serial primary key,
  stripe_session_id  text not null unique,
  product_id         integer references shop_products(id) on delete set null,
  email              text not null default '',
  amount_cents       integer not null default 0,
  currency           text not null default 'usd',
  download_token     text not null unique,
  downloads          integer not null default 0,
  emailed            boolean not null default false,
  created_at         timestamptz not null default now()
);
