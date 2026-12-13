-- Client photo delivery + digital shop checkout.
-- Run against the EXISTING database (additive only — no data loss).
-- Supabase's SQL editor rejects multi-statement pastes — run each statement
-- (each block ending in `;`) one at a time.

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

alter table shop_products add column if not exists file_key text not null default '';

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
