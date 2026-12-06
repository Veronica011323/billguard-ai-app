/*
# Add company_settings table for business profile

1. Plain-English summary
Adds a single-row settings table storing the user's own company profile
(business name, GSTIN, address, email, phone). The BillGuard AI app shows
these details in the header settings dialog and prints them on exported
audit reports (CSV/PDF).

2. New Tables
- `company_settings`
  - `id` (uuid, primary key) — single row, fixed id 'app-settings'
  - `company_name` (text)
  - `gstin` (text, nullable)
  - `address` (text, nullable)
  - `email` (text, nullable)
  - `phone` (text, nullable)
  - `updated_at` (timestamptz, auto-updated)

3. Security
- RLS enabled on `company_settings`.
- Single-tenant app with no sign-in: policies target `anon, authenticated`
  using USING/WITH CHECK (true) — intentionally shared demo data.
- Grants: SELECT/INSERT/UPDATE for anon + authenticated (no delete needed;
  the row is upserted, never removed).

4. Notes
- No seed row: the app upserts the fixed-id row on first save, so the
  settings form starts empty and works on any fresh database.
*/

CREATE TABLE IF NOT EXISTS company_settings (
  id text PRIMARY KEY DEFAULT 'app-settings' CHECK (id = 'app-settings'),
  company_name text NOT NULL DEFAULT '',
  gstin text,
  address text,
  email text,
  phone text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON company_settings TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can read settings" ON company_settings;
CREATE POLICY "Anyone can read settings" ON company_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can insert settings" ON company_settings;
CREATE POLICY "Anyone can insert settings" ON company_settings FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update settings" ON company_settings;
CREATE POLICY "Anyone can update settings" ON company_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
