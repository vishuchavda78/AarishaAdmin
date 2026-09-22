-- ==============================================================================
-- AARISHA & AARISHA ADMIN — SUPABASE PRODUCTION DATABASE SCHEMA
-- ==============================================================================
-- This script initializes the shared PostgreSQL database on Supabase for:
--   1. Aarisha (Customer Storefront & Catalogue API)
--   2. AarishaAdmin (Product & Inventory Management Portal)
--
-- How to apply:
--   1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/<your-project-id>
--   2. Navigate to "SQL Editor" in the left sidebar.
--   3. Click "New query", paste this entire script, and click "Run".
-- ==============================================================================

-- 1. Enable pgcrypto for UUID generation (gen_random_uuid)
create extension if not exists pgcrypto;

-- 2. Create products table
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  original_price numeric(10,2) check (original_price is null or original_price >= 0),
  category text not null check (
    category in (
      'rings',
      'necklaces',
      'neckpieces',
      'necklace',
      'bracelets',
      'earrings'
    )
  ),
  image_url text not null,
  description text,
  in_stock boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. High-Performance B-Tree Indexes
-- Speeds up catalogue category navigation (/products/{category}) and admin filtering
create index if not exists idx_products_category on products (category);

-- Speeds up reverse chronological feed ordering (/products)
create index if not exists idx_products_created_at on products (created_at desc);

-- Speeds up in-stock filtering and WhatsApp order availability checks
create index if not exists idx_products_in_stock on products (in_stock);

-- 4. Row Level Security (RLS) Configuration
alter table products enable row level security;

-- Policy 1: Public Read Access
-- Allows any client (storefront browser or anonymous visitor) to read products.
drop policy if exists "Allow public read access" on products;
create policy "Allow public read access" on products
  for select
  using (true);

-- Policy 2: Service Role Full Access
-- Explicit policy granting full access to backend server operations using the service role key.
-- Note: In Supabase, the service_role key automatically bypasses RLS, but this policy
-- provides defense-in-depth and explicit permission documentation.
drop policy if exists "Allow service role full access" on products;
create policy "Allow service role full access" on products
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
