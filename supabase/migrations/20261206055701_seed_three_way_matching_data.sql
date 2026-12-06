/*
# Seed 3-way matching demo data (POs, GRNs, line items)

1. Plain-English summary
Populates the 3-way matching tables for the demo ledger. For each invoice
with a PO, we create: the PO with ordered items, a GRN with received
quantities, and the invoice's billed items. Most invoices match fully.
Planted discrepancies:
- Quantity mismatch: INV-2024-0781 (Sundaram) — billed 10 vs received 8 (2 units unbilled).
- Price mismatch: GST/4471 (Kaveri) — billed rate ₹152 vs PO rate ₹150 per unit.
- PO missing: CHN/88112 and INV-55210 have no PO (existing missing-PO finding) → "PO Missing" badge.
- INV-2024-1194 (Sundaram, missing GSTIN invoice) gets a full simulated PO+GRN so its data is complete.

2. Tables modified
- purchase_orders, po_line_items, goods_receipts, grn_line_items, invoice_line_items: inserts only (no-op if already seeded).

3. Security
No changes; rows inherit existing RLS.

4. Notes
- Idempotent: seeds only when purchase_orders is empty.
- Line item quantities/rates are consistent with each invoice's subtotal.
*/

DO $$
DECLARE
  po_sundaram uuid; po_nova uuid; po_kaveri uuid; po_techmates uuid; po_gujarat1 uuid; po_orbit uuid; po_bengaluru uuid; po_sundaram2 uuid; po_gujarat2 uuid;
  grn_sundaram uuid; grn_nova uuid; grn_kaveri uuid; grn_techmates uuid; grn_gujarat1 uuid; grn_orbit uuid; grn_bengaluru uuid; grn_sundaram2 uuid; grn_gujarat2 uuid;
  inv_sundaram uuid; inv_nova uuid; inv_kaveri uuid; inv_techmates uuid; inv_gujarat1 uuid; inv_orbit uuid; inv_bengaluru uuid; inv_sundaram2 uuid; inv_gujarat2 uuid; inv_dup uuid;
BEGIN
  IF (SELECT count(*) FROM purchase_orders) > 0 THEN
    RETURN;
  END IF;

  -- Resolve invoice ids by stable invoice_number
  SELECT id INTO inv_sundaram FROM invoices WHERE invoice_number = 'INV-2024-0781';
  SELECT id INTO inv_nova FROM invoices WHERE invoice_number = 'INV-9033';
  SELECT id INTO inv_kaveri FROM invoices WHERE invoice_number = 'GST/4471';
  SELECT id INTO inv_techmates FROM invoices WHERE invoice_number = 'SI-118845';
  SELECT id INTO inv_dup FROM invoices WHERE invoice_number = 'SI-118845-DUP';
  SELECT id INTO inv_gujarat1 FROM invoices WHERE invoice_number = 'INV/2526/118';
  SELECT id INTO inv_orbit FROM invoices WHERE invoice_number = 'BLR/2231';
  SELECT id INTO inv_bengaluru FROM invoices WHERE invoice_number = 'INV-778201';
  SELECT id INTO inv_sundaram2 FROM invoices WHERE invoice_number = 'INV-2024-1194';
  SELECT id INTO inv_gujarat2 FROM invoices WHERE invoice_number = 'AP/INV/3091';

  -- Purchase Orders
  INSERT INTO purchase_orders (po_number, supplier_name, order_date) VALUES
    ('PO-44102', 'Sundaram Enterprises Pvt Ltd', '2024-10-28'),
    ('PO-44118', 'Nova Office Solutions', '2024-11-01'),
    ('PO-44077', 'Kaveri Packaging Industries', '2024-11-03'),
    ('PO-44125', 'TechMates IT Services LLP', '2024-11-05'),
    ('PO-44098', 'Gujarat Chemicals Ltd', '2024-11-08'),
    ('PO-44130', 'Orbit Logistics India Pvt Ltd', '2024-11-10'),
    ('PO-44136', 'Bengaluru Hospitality Supplies', '2024-11-12'),
    ('PO-44142', 'Sundaram Enterprises Pvt Ltd', '2024-11-15'),
    ('PO-44151', 'Gujarat Chemicals Ltd', '2024-11-20');

  SELECT id INTO po_sundaram FROM purchase_orders WHERE po_number = 'PO-44102';
  SELECT id INTO po_nova FROM purchase_orders WHERE po_number = 'PO-44118';
  SELECT id INTO po_kaveri FROM purchase_orders WHERE po_number = 'PO-44077';
  SELECT id INTO po_techmates FROM purchase_orders WHERE po_number = 'PO-44125';
  SELECT id INTO po_gujarat1 FROM purchase_orders WHERE po_number = 'PO-44098';
  SELECT id INTO po_orbit FROM purchase_orders WHERE po_number = 'PO-44130';
  SELECT id INTO po_bengaluru FROM purchase_orders WHERE po_number = 'PO-44136';
  SELECT id INTO po_sundaram2 FROM purchase_orders WHERE po_number = 'PO-44142';
  SELECT id INTO po_gujarat2 FROM purchase_orders WHERE po_number = 'PO-44151';

  -- PO line items (ordered quantities and rates)
  INSERT INTO po_line_items (po_id, item_description, quantity, unit, rate) VALUES
    (po_sundaram, 'Office chairs - ergonomic mesh', 8, 'units', 9200.00),
    (po_sundaram, 'Wooden desks - 4ft', 10, 'units', 1120.00),
    (po_sundaram, 'Delivery and installation', 1, 'lot', 2100.00),

    (po_nova, 'A4 copier paper reams', 160, 'boxes', 180.00),
    (po_nova, 'Toner cartridges', 20, 'units', 1900.00),

    (po_kaveri, 'Corrugated boxes - large', 500, 'units', 210.00),
    (po_kaveri, 'Bubble wrap rolls', 100, 'rolls', 150.00),
    (po_kaveri, 'Packaging tape', 150, 'rolls', 60.00),

    (po_techmates, 'Annual software licence', 1, 'lot', 215000.00),

    (po_gujarat1, 'Industrial solvent - DR-40', 400, 'litres', 180.00),
    (po_gujarat1, 'Safety drums', 100, 'units', 185.00),
    (po_gujarat1, 'Hazard labelling service', 1, 'lot', 6200.00),

    (po_orbit, 'Freight - Mumbai to Bengaluru FTL', 1, 'lot', 48000.00),
    (po_orbit, 'Loading and unloading', 1, 'lot', 10000.00),

    (po_bengaluru, 'Banquet chair covers', 200, 'units', 190.00),
    (po_bengaluru, 'Table linen sets', 40, 'units', 165.00),

    (po_sundaram2, 'Whiteboards - 6ft', 12, 'units', 4800.00),
    (po_sundaram2, 'Marker accessories kit', 30, 'units', 720.00),

    (po_gujarat2, 'Industrial solvent - DR-40', 250, 'litres', 230.00),
    (po_gujarat2, 'Safety drums', 80, 'units', 190.00);

  -- Goods Receipts
  INSERT INTO goods_receipts (grn_number, po_number, received_date) VALUES
    ('GRN-2024-0311', 'PO-44102', '2024-11-02'),
    ('GRN-2024-0314', 'PO-44118', '2024-11-05'),
    ('GRN-2024-0319', 'PO-44077', '2024-11-07'),
    ('GRN-2024-0325', 'PO-44125', '2024-11-10'),
    ('GRN-2024-0329', 'PO-44098', '2024-11-12'),
    ('GRN-2024-0333', 'PO-44130', '2024-11-14'),
    ('GRN-2024-0338', 'PO-44136', '2024-11-16'),
    ('GRN-2024-0342', 'PO-44142', '2024-11-18'),
    ('GRN-2024-0347', 'PO-44151', '2024-11-25');

  SELECT id INTO grn_sundaram FROM goods_receipts WHERE grn_number = 'GRN-2024-0311';
  SELECT id INTO grn_nova FROM goods_receipts WHERE grn_number = 'GRN-2024-0314';
  SELECT id INTO grn_kaveri FROM goods_receipts WHERE grn_number = 'GRN-2024-0319';
  SELECT id INTO grn_techmates FROM goods_receipts WHERE grn_number = 'GRN-2024-0325';
  SELECT id INTO grn_gujarat1 FROM goods_receipts WHERE grn_number = 'GRN-2024-0329';
  SELECT id INTO grn_orbit FROM goods_receipts WHERE grn_number = 'GRN-2024-0333';
  SELECT id INTO grn_bengaluru FROM goods_receipts WHERE grn_number = 'GRN-2024-0338';
  SELECT id INTO grn_sundaram2 FROM goods_receipts WHERE grn_number = 'GRN-2024-0342';
  SELECT id INTO grn_gujarat2 FROM goods_receipts WHERE grn_number = 'GRN-2024-0347';

  -- GRN line items (received quantities)
  INSERT INTO grn_line_items (grn_id, item_description, quantity_received) VALUES
    -- PO-44102: received 8 chairs (only), 10 desks, installation done
    (grn_sundaram, 'Office chairs - ergonomic mesh', 8),
    (grn_sundaram, 'Wooden desks - 4ft', 10),
    (grn_sundaram, 'Delivery and installation', 1),

    (grn_nova, 'A4 copier paper reams', 160),
    (grn_nova, 'Toner cartridges', 20),

    -- PO-44077: received full quantities
    (grn_kaveri, 'Corrugated boxes - large', 500),
    (grn_kaveri, 'Bubble wrap rolls', 100),
    (grn_kaveri, 'Packaging tape', 150),

    (grn_techmates, 'Annual software licence', 1),

    (grn_gujarat1, 'Industrial solvent - DR-40', 400),
    (grn_gujarat1, 'Safety drums', 100),
    (grn_gujarat1, 'Hazard labelling service', 1),

    (grn_orbit, 'Freight - Mumbai to Bengaluru FTL', 1),
    (grn_orbit, 'Loading and unloading', 1),

    (grn_bengaluru, 'Banquet chair covers', 200),
    (grn_bengaluru, 'Table linen sets', 40),

    (grn_sundaram2, 'Whiteboards - 6ft', 12),
    (grn_sundaram2, 'Marker accessories kit', 30),

    (grn_gujarat2, 'Industrial solvent - DR-40', 250),
    (grn_gujarat2, 'Safety drums', 80);

  -- Invoice line items (billed quantities and rates)
  INSERT INTO invoice_line_items (invoice_id, item_description, quantity, unit, rate) VALUES
    -- INV-2024-0781: billed 10 chairs but only 8 received → QUANTITY MISMATCH
    (inv_sundaram, 'Office chairs - ergonomic mesh', 10, 'units', 9200.00),
    (inv_sundaram, 'Wooden desks - 4ft', 10, 'units', 1120.00),
    (inv_sundaram, 'Delivery and installation', 1, 'lot', 2100.00),

    (inv_nova, 'A4 copier paper reams', 160, 'units', 180.00),
    (inv_nova, 'Toner cartridges', 20, 'units', 1900.00),

    -- GST/4471: billed rate ₹152 vs PO rate ₹150 per box → PRICE MISMATCH
    (inv_kaveri, 'Corrugated boxes - large', 500, 'units', 152.00),
    (inv_kaveri, 'Bubble wrap rolls', 100, 'rolls', 150.00),
    (inv_kaveri, 'Packaging tape', 150, 'rolls', 60.00),

    (inv_techmates, 'Annual software licence', 1, 'lot', 215000.00),
    (inv_dup, 'Annual software licence', 1, 'lot', 215000.00),

    (inv_gujarat1, 'Industrial solvent - DR-40', 400, 'litres', 180.00),
    (inv_gujarat1, 'Safety drums', 100, 'units', 185.00),
    (inv_gujarat1, 'Hazard labelling service', 1, 'lot', 6200.00),

    (inv_orbit, 'Freight - Mumbai to Bengaluru FTL', 1, 'lot', 48000.00),
    (inv_orbit, 'Loading and unloading', 1, 'lot', 10000.00),

    (inv_bengaluru, 'Banquet chair covers', 200, 'units', 190.00),
    (inv_bengaluru, 'Table linen sets', 40, 'units', 165.00),

    (inv_sundaram2, 'Whiteboards - 6ft', 12, 'units', 4800.00),
    (inv_sundaram2, 'Marker accessories kit', 30, 'units', 720.00),

    (inv_gujarat2, 'Industrial solvent - DR-40', 250, 'litres', 230.00),
    (inv_gujarat2, 'Safety drums', 80, 'units', 190.00);
END $$;
