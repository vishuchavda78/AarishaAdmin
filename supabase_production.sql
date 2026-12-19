-- ==============================================================================
-- AARISHA & AARISHA ADMIN — NEON POSTGRESQL SCHEMA (SINGLE QUERY)
-- ==============================================================================
-- Copy and run this entire script once in the Neon SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  original_price numeric(10,2) CHECK (original_price IS NULL OR original_price >= 0),
  category text NOT NULL CHECK (
    category IN (
      'rings',
      'necklaces',
      'neckpieces',
      'necklace',
      'bracelets',
      'earrings'
    )
  ),
  image_url text NOT NULL,
  description text,
  in_stock boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_in_stock ON products (in_stock);

CREATE TABLE IF NOT EXISTS stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  landmark text NOT NULL,
  maps_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stores_created_at ON stores (created_at DESC);
