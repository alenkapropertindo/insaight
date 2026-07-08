-- ==========================================
-- SQL SCHEMA FOR SUPABASE SQL EDITOR
-- ==========================================
-- Copy and run this script in your Supabase SQL Editor to create the tables
-- required for your Member Portal & Admin Portal application.
-- ==========================================

-- Create user_role enum type safely
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('member', 'admin');
  END IF;
END$$;

-- 1. Create "Member" Table
CREATE TABLE IF NOT EXISTS "Member" (
  "id" VARCHAR(255) PRIMARY KEY,
  "name" VARCHAR(255) NOT NULL,
  "phone" VARCHAR(100) NOT NULL,
  "promoCode" VARCHAR(100) UNIQUE NOT NULL,
  "joinedAt" VARCHAR(100) NOT NULL,
  "status" VARCHAR(50) NOT NULL DEFAULT 'Pending',
  "referredBy" VARCHAR(255) NOT NULL DEFAULT '-',
  "role" user_role NOT NULL DEFAULT 'member',
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 2. Create "Payout" Table
CREATE TABLE IF NOT EXISTS "Payout" (
  "id" VARCHAR(255) PRIMARY KEY,
  "memberName" VARCHAR(255) NOT NULL,
  "refCode" VARCHAR(100) NOT NULL,
  "amount" DECIMAL(12, 2) NOT NULL,
  "walletType" VARCHAR(100) NOT NULL,
  "walletNumber" VARCHAR(100) NOT NULL,
  "walletOwner" VARCHAR(255) NOT NULL,
  "requestedAt" VARCHAR(100) NOT NULL,
  "status" VARCHAR(50) NOT NULL DEFAULT 'Menunggu',
  "referredMemberId" VARCHAR(255) NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 3. Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_member_promo_code ON "Member"("promoCode");
CREATE INDEX IF NOT EXISTS idx_payout_status ON "Payout"("status");

-- ==========================================
-- TIPS FOR INTEGRATION WITH YOUR BACKEND:
-- ==========================================
-- Since you are removing Prisma, you can use standard PostgreSQL connection libraries 
-- (like 'pg' / 'postgres') or the official Supabase SDK (@supabase/supabase-js) 
-- to connect your Node.js/Express server.ts to these tables.
--
-- Example using @supabase/supabase-js:
-- const { createClient } = require('@supabase/supabase-js');
-- const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
-- ==========================================
