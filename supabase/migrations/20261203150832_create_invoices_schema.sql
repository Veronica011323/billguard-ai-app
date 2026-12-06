/*
# BillGuard AI — invoices, audit findings, and chat tables

1. Plain-English summary
This migration creates the storage for the BillGuard AI accounting assistant:
invoice records extracted from uploaded bills, audit findings (duplicates,
GST variances, missing fields) linked to those invoices, and the AI
assistant chat message history.

2. New Tables
- `invoices` — one row per processed invoice.
  - `id` (uuid, primary key)
  - `invoice_number` (text) — supplier's invoice ID as printed on the bill
  - `supplier_name` (text)
  - `supplier_gstin` (text, nullable) — missing value signals a validation issue
  - `po_number` (text, nullable) — missing value signals a validation issue
  - `invoice_date` (date)
  - `subtotal` (numeric) — amount before GST, in INR
  - `gst_rate` (numeric) — applicable GST rate percent (e.g. 18)
  - `gst_amount` (numeric) — GST actually billed on the invoice
  - `total_amount` (numeric) — total billed including GST
  - `status` (text) — 'verified' | 'warning' | 'high_risk'
  - `category` (text) — audit risk category (Accounts Payable, Accounts Receivable, Compliance & Tax, Vendor Management)
  - `source` (text) — 'seed' | 'upload'
  - `created_at` (timestamptz)
- `audit_findings` — one row per detected issue.
  - `id` (uuid, primary key)
  - `invoice_id` (uuid, references invoices, cascade delete)
  - `type` (text) — 'duplicate' | 'gst_variance' | 'missing_field' | 'other'
  - `severity` (text) — 'high' | 'medium' | 'low'
  - `title` (text) — short headline
  - `detail` (text) — explanation of the error / fraud risk
  - `impact` (text) — why it matters (financial impact)
  - `risk_score` (integer 0-100)
  - `variance_amount` (numeric, nullable) — money at stake, in INR
  - `expected_value` (text, nullable) — what the correct value should be
  - `actual_value` (text, nullable) — what the invoice shows
  - `duplicate_of` (text, nullable) — invoice number this duplicates
  - `status` (text) — 'open' | 'resolved'
  - `created_at` (timestamptz)
- `chat_messages` — AI assistant conversation history.
  - `id` (uuid, primary key)
  - `role` (text) — 'user' | 'assistant'
  - `content` (text)
  - `created_at` (timestamptz)

3. Security
- RLS enabled on all three tables.
- This is a single-tenant app with no sign-in, so policies target
  `anon, authenticated` and use USING/WITH CHECK (true) — the data is
  intentionally shared demo data.
- Grants: SELECT/INSERT/UPDATE/DELETE on invoices and audit_findings,
  SELECT/INSERT/DELETE on chat_messages, for anon + authenticated.
- No service_role grant needed (no edge functions read these).

4. Notes
- Seed data (realistic Indian business invoices in INR with seeded
  duplicates and GST variances) is inserted in a second migration so the
  app works immediately on launch.
*/

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL,
  supplier_name text NOT NULL,
  supplier_gstin text,
  po_number text,
  invoice_date date NOT NULL,
  subtotal numeric NOT NULL,
  gst_rate numeric NOT NULL,
  gst_amount numeric NOT NULL,
  total_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'verified' CHECK (status IN ('verified','warning','high_risk')),
  category text NOT NULL DEFAULT 'Accounts Payable',
  source text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed','upload')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('duplicate','gst_variance','missing_field','other')),
  severity text NOT NULL CHECK (severity IN ('high','medium','low')),
  title text NOT NULL,
  detail text NOT NULL,
  impact text NOT NULL,
  risk_score integer NOT NULL DEFAULT 50,
  variance_amount numeric,
  expected_value text,
  actual_value text,
  duplicate_of text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON invoices TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_findings TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON chat_messages TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can read invoices" ON invoices;
CREATE POLICY "Anyone can read invoices" ON invoices FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can insert invoices" ON invoices;
CREATE POLICY "Anyone can insert invoices" ON invoices FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update invoices" ON invoices;
CREATE POLICY "Anyone can update invoices" ON invoices FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can delete invoices" ON invoices;
CREATE POLICY "Anyone can delete invoices" ON invoices FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read findings" ON audit_findings;
CREATE POLICY "Anyone can read findings" ON audit_findings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can insert findings" ON audit_findings;
CREATE POLICY "Anyone can insert findings" ON audit_findings FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update findings" ON audit_findings;
CREATE POLICY "Anyone can update findings" ON audit_findings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can delete findings" ON audit_findings;
CREATE POLICY "Anyone can delete findings" ON audit_findings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read chat" ON chat_messages;
CREATE POLICY "Anyone can read chat" ON chat_messages FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can insert chat" ON chat_messages;
CREATE POLICY "Anyone can insert chat" ON chat_messages FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can delete chat" ON chat_messages;
CREATE POLICY "Anyone can delete chat" ON chat_messages FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_findings_invoice ON audit_findings(invoice_id);
