-- QURTOP — Supabase PostgreSQL Schema
-- Ushbu faylni Supabase Dashboard -> SQL Editor ga nusxalab Run bosing.

-- 1. Mahsulotlar jadvali
create table if not exists public.qurtop_products (
  id text primary key,
  name text not null default '',
  category text not null default 'shor',
  stock_count bigint,
  discount_percent integer not null default 0,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_qurtop_products_category on public.qurtop_products (category);

-- 2. Buyurtmalar jadvali
create table if not exists public.qurtop_orders (
  id text primary key,
  shop_name text not null default '',
  contact_person text not null default '',
  phone text not null default '',
  status text not null default 'yangi',
  payment_status text not null default 'tolandi',
  total_sum numeric not null default 0,
  paid_amount numeric not null default 0,
  debt_amount numeric not null default 0,
  cancel_reason text,
  created_at timestamptz not null default now(),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_qurtop_orders_status on public.qurtop_orders (status);
create index if not exists idx_qurtop_orders_phone on public.qurtop_orders (phone);
create index if not exists idx_qurtop_orders_created_at on public.qurtop_orders (created_at desc);

-- 3. Ishchilar / Dillerlar jadvali
create table if not exists public.qurtop_workers (
  id text primary key,
  name text not null default '',
  login text not null default '',
  phone text not null default '',
  role text not null default 'worker',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_qurtop_workers_login on public.qurtop_workers (login);

-- 4. Ro'yxatdan o'tgan mijozlar jadvali
create table if not exists public.qurtop_users (
  id text primary key,
  phone text not null default '',
  name text not null default '',
  shop_name text not null default '',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_qurtop_users_phone on public.qurtop_users (phone);

-- 5. Sinxronizatsiya meta jadvali
create table if not exists public.qurtop_meta (
  key text primary key,
  updated_at bigint not null default 0,
  seeded boolean not null default false
);

-- RLS (Row Level Security)
alter table public.qurtop_products enable row level security;
alter table public.qurtop_orders enable row level security;
alter table public.qurtop_workers enable row level security;
alter table public.qurtop_users enable row level security;
alter table public.qurtop_meta enable row level security;

-- Publishable (anon) kalit orqali vaqtincha ishlash uchun policy'lar.
-- PRODUCTION XAVFSIZLIK UCHUN: Render'da SUPABASE_SERVICE_ROLE_KEY o'rnatilgach,
-- `supabase/rls_secure.sql` faylini SQL Editor'da ishga tushiring — u quyidagi
-- ochiq policy'larni o'chirib, anon kalitdan barcha INSERT/UPDATE/DELETE ruxsatlarini yopadi.
drop policy if exists "qurtop_products_all" on public.qurtop_products;
create policy "qurtop_products_all" on public.qurtop_products for all using (true) with check (true);

drop policy if exists "qurtop_orders_all" on public.qurtop_orders;
create policy "qurtop_orders_all" on public.qurtop_orders for all using (true) with check (true);

drop policy if exists "qurtop_workers_all" on public.qurtop_workers;
create policy "qurtop_workers_all" on public.qurtop_workers for all using (true) with check (true);

drop policy if exists "qurtop_users_all" on public.qurtop_users;
create policy "qurtop_users_all" on public.qurtop_users for all using (true) with check (true);

drop policy if exists "qurtop_meta_all" on public.qurtop_meta;
create policy "qurtop_meta_all" on public.qurtop_meta for all using (true) with check (true);
