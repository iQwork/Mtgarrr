-- Luxury Perfumes — Supabase PostgreSQL Schema (Idempotent & RLS-Hardened)
-- قم بتشغيل هذا الملف بالكامل داخل SQL Editor في مشروع Supabase الخاص بك.

create extension if not exists "pgcrypto";

-- 1. جدول الأقسام والتصنيفات (Categories)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  image_url text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. جدول المنتجات (Products)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  description text not null default '',
  notes_top text not null default '',
  notes_heart text not null default '',
  notes_base text not null default '',
  volume_ml integer not null default 100 check (volume_ml > 0),
  concentration text not null default 'Eau de Parfum',
  stock integer not null default 0 check (stock >= 0),
  image_url text not null default '',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. جدول العروض والخصومات (Offers & Discounts)
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  code text not null unique,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  description text not null default '',
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. جدول الطلبات (Orders)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null default '',
  city text not null default '',
  address text not null,
  notes text not null default '',
  offer_code text not null default '',
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  shipping_amount numeric(10, 2) not null default 0 check (shipping_amount >= 0),
  total numeric(10, 2) not null check (total >= 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. جدول عناصر الطلب (Order Items)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_image text not null default '',
  volume_ml integer not null default 100,
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) not null check (line_total >= 0)
);

-- 6. جدول رسائل اتصل بنا (Contact Messages)
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  email text not null default '',
  subject text not null default '',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. جدول إعدادات المدير (Admin Credential Hash — يستخدم فقط عند عدم ضبط ADMIN_PASSWORD)
create table if not exists public.admin_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- الفهارس لتحسين سرعة الاستعلامات
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_active on public.products(is_active);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_order_items_order_id on public.order_items(order_id);

-- تفعيل Row Level Security (RLS) لحماية جميع الجداول
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.contact_messages enable row level security;
alter table public.admin_settings enable row level security;

-- سياسات RLS آمنة وقابلة لإعادة التشغيل دون أخطاء
-- الجداول الحساسة (orders, order_items, offers, contact_messages, admin_settings) لا تملك سياسات قراءة أو كتابة عامة
-- وتتم جميع عملياتها الحساسة حصراً من جهة الخادم (Cloudflare Worker / Express) باستخدام SUPABASE_SERVICE_ROLE_KEY.

drop policy if exists "Public read active categories" on public.categories;
create policy "Public read active categories"
  on public.categories for select
  using (true);

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products"
  on public.products for select
  using (is_active = true);

-- إعداد Storage Bucket لصور المنتجات (عام للقراءة، والرفع عبر الخادم فقط)
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;

drop policy if exists "Public read perfume images" on storage.objects;
drop policy if exists "Public read products images" on storage.objects;
create policy "Public read products images"
  on storage.objects for select
  using (bucket_id = 'products');

-- استعلام اختياري للتحقق من وجود جميع الجداول وتفعيل RLS:
-- select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
