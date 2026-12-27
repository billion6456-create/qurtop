-- QURTOP / OFTOB QURT — Xavfsiz Supabase RLS Migratsiyasi
-- MUHIM: Ushbu skriptni ishga tushirishdan oldin Render Environment'da
-- `SUPABASE_SERVICE_ROLE_KEY` (Secret key) o'rnatilganligiga ishonch hosil qiling!
-- Backend `service_role` kaliti bilan RLS ni chetlab o'tib to'liq ishlaydi,
-- `anon` / `publishable` kalitdan esa to'g'ridan-to'g'ri yozish/o'zgartirish/o'chirish yopiladi.

alter table public.qurtop_products enable row level security;
alter table public.qurtop_orders enable row level security;
alter table public.qurtop_workers enable row level security;
alter table public.qurtop_users enable row level security;
alter table public.qurtop_meta enable row level security;

-- Avvalgi ochiq (using (true) with check (true)) policy'larni olib tashlash
drop policy if exists "qurtop_products_all" on public.qurtop_products;
drop policy if exists "qurtop_orders_all" on public.qurtop_orders;
drop policy if exists "qurtop_workers_all" on public.qurtop_workers;
drop policy if exists "qurtop_users_all" on public.qurtop_users;
drop policy if exists "qurtop_meta_all" on public.qurtop_meta;

-- Mahsulotlar: faqat o'qishga ruxsat (ixtiyoriy), yozish/o'zgartirish/o'chirish anon uchun YOPILGAN
drop policy if exists "qurtop_products_public_read" on public.qurtop_products;
create policy "qurtop_products_public_read"
  on public.qurtop_products
  for select
  to anon, authenticated
  using (true);

-- Buyurtmalar, ishchilar, mijozlar va meta jadvallarida anon/authenticated uchun
-- hech qanday SELECT/INSERT/UPDATE/DELETE policy qoldirilmaydi (default DENY).
-- Barcha CRUD amallari faqat Express backend (SUPABASE_SERVICE_ROLE_KEY) orqali bajariladi.
