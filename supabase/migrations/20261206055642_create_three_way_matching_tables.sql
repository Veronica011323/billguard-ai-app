/*
# Add 3-way matching tables (PO, GRN, invoice line items)

1. Plain-English summary
Adds the data needed for 3-way matching: for each invoice the app can now
compare what was ORDERED (purchase order), what was RECEIVED (goods
receipt note / GRN), and what was BILLED (invoice line items). Each table
stores line-level detail so mismatches can be shown per item.

2. New Tables
- `purchase_orders` — one row per PO (po_number unique, supplier, date).
- `po_line_items` — ordered items: description, quantity, unit, rate; links to purchase_orders.
- `goods_receipts` — one row per GRN (grn_number unique, po_number, received_date).
- `grn_line_items` — received quantities per item; links to goods_receipts.
- `invoice_line_items` — billed items per invoice: description, quantity, unit, rate; links to invoices (cascade delete).

3. Security
- RLS enabled on all five tables.
- Single-tenant app with no sign-in: policies target `anon, authenticated`
  using USING/WITH CHECK (true) — intentionally shared demo data.
- Grants: SELECT/INSERT/UPDATE/DELETE for anon + authenticated on all
  (invoice_line_items inserts happen when a new invoice is uploaded).

4. Notes
- Invoices link to POs through the existing `invoices.po_number` column;
  GRNs link to POs by `po_number` as well.
- Seed data (POs/GRNs/line items for the demo ledger, with planted
  quantity and price mismatches) is added in the next migration.
- Idempotent: IF NOT EXISTS on all creates.
*/

CREATE TABLE IF NOT EXISTS purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number text NOT NULL UNIQUE,
  supplier_name text NOT NULL,
  order_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS po_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id uuid NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_description text NOT NULL,
  quantity numeric NOT NULL,
  unit text NOT NULL DEFAULT 'units',
  rate numeric NOT NULL
);

CREATE TABLE IF NOT EXISTS goods_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_number text NOT NULL UNIQUE,
  po_number text NOT NULL,
  received_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grn_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_id uuid NOT NULL REFERENCES goods_receipts(id) ON DELETE CASCADE,
  item_description text NOT NULL,
  quantity_received numeric NOT NULL
);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_description text NOT NULL,
  quantity numeric NOT NULL,
  unit text NOT NULL DEFAULT 'units',
  rate numeric NOT NULL
);

ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE grn_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_line_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON po_line_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON goods_receipts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON grn_line_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON invoice_line_items TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can read purchase_orders" ON purchase_orders;
CREATE POLICY "Anyone can read purchase_orders" ON purchase_orders FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can insert purchase_orders" ON purchase_orders;
CREATE POLICY "Anyone can insert purchase_orders" ON purchase_orders FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update purchase_orders" ON purchase_orders;
CREATE POLICY "Anyone can update purchase_orders" ON purchase_orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can delete purchase_orders" ON purchase_orders;
CREATE POLICY "Anyone can delete purchase_orders" ON purchase_orders FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read po_line_items" ON po_line_items;
CREATE POLICY "Anyone can read po_line_items" ON po_line_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can insert po_line_items" ON po_line_items;
CREATE POLICY "Anyone can insert po_line_items" ON po_line_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update po_line_items" ON po_line_items;
CREATE POLICY "Anyone can update po_line_items" ON po_line_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can delete po_line_items" ON po_line_items;
CREATE POLICY "Anyone can delete po_line_items" ON po_line_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read goods_receipts" ON goods_receipts;
CREATE POLICY "Anyone can read goods_receipts" ON goods_receipts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can insert goods_receipts" ON goods_receipts;
CREATE POLICY "Anyone can insert goods_receipts" ON goods_receipts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update goods_receipts" ON goods_receipts;
CREATE POLICY "Anyone can update goods_receipts" ON goods_receipts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can delete goods_receipts" ON goods_receipts;
CREATE POLICY "Anyone can delete goods_receipts" ON goods_receipts FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read grn_line_items" ON grn_line_items;
CREATE POLICY "Anyone can read grn_line_items" ON grn_line_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can insert grn_line_items" ON grn_line_items;
CREATE POLICY "Anyone can insert grn_line_items" ON grn_line_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update grn_line_items" ON grn_line_items;
CREATE POLICY "Anyone can update grn_line_items" ON grn_line_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can delete grn_line_items" ON grn_line_items;
CREATE POLICY "Anyone can delete grn_line_items" ON grn_line_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can read invoice_line_items" ON invoice_line_items;
CREATE POLICY "Anyone can read invoice_line_items" ON invoice_line_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can insert invoice_line_items" ON invoice_line_items;
CREATE POLICY "Anyone can insert invoice_line_items" ON invoice_line_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update invoice_line_items" ON invoice_line_items;
CREATE POLICY "Anyone can update invoice_line_items" ON invoice_line_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can delete invoice_line_items" ON invoice_line_items;
CREATE POLICY "Anyone can delete invoice_line_items" ON invoice_line_items FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_po_line_items_po ON po_line_items(po_id);
CREATE INDEX IF NOT EXISTS idx_grn_line_items_grn ON grn_line_items(grn_id);
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_invoice ON invoice_line_items(invoice_id);
