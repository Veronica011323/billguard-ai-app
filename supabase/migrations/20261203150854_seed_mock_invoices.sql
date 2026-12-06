/*
# Seed BillGuard AI with realistic Indian business invoice mock data

1. Plain-English summary
Populates the app with 12 realistic Indian supplier invoices (INR amounts,
GST rates 5/12/18/28) so the dashboard, charts, and audit intelligence
work immediately on launch. Includes planted issues:
- one duplicate pair (same supplier, date, amount)
- two GST calculation variances (billed GST != expected GST at stated rate)
- missing fields (missing vendor GSTIN / missing PO number)

2. Tables modified
- `invoices`: inserts 12 rows (no-op if already seeded).
- `audit_findings`: inserts findings linked to the seeded invoices.
- `chat_messages`: leaves untouched.

3. Security
No changes. Rows inherit existing RLS policies (public read for this
single-tenant demo app).

4. Notes
- Idempotent: seed only runs when the invoices table is empty.
- Findings are linked by stable invoice_number lookups, not ids, so a
  database rebuild replays correctly.
*/

DO $$
DECLARE
  v_sundaram uuid;
  v_nova uuid;
  v_kaveri uuid;
  v_techmates uuid;
  v_gujarat uuid;
  v_orbit uuid;
BEGIN
  IF (SELECT count(*) FROM invoices) > 0 THEN
    RETURN;
  END IF;

  -- Verified invoices
  INSERT INTO invoices (invoice_number, supplier_name, supplier_gstin, po_number, invoice_date, subtotal, gst_rate, gst_amount, total_amount, status, category, source) VALUES
    ('INV-2024-0781', 'Sundaram Enterprises Pvt Ltd', '29ABCDE1234F1Z5', 'PO-44102', '2024-11-04', 84500.00, 18, 15210.00, 99710.00, 'verified', 'Accounts Payable', 'seed'),
    ('INV-9033', 'Nova Office Solutions', '27PQRXY5678K1Z2', 'PO-44118', '2024-11-06', 32800.00, 18, 5904.00, 38704.00, 'verified', 'Vendor Management', 'seed'),
    ('GST/4471', 'Kaveri Packaging Industries', '06LMNOP9012Q1Z8', 'PO-44077', '2024-11-08', 127500.00, 12, 15300.00, 142800.00, 'verified', 'Accounts Payable', 'seed'),
    ('SI-118845', 'TechMates IT Services LLP', '33RSTUV3456W1Z9', 'PO-44125', '2024-11-11', 215000.00, 18, 38700.00, 253700.00, 'verified', 'Accounts Receivable', 'seed'),
    ('INV/2526/118', 'Gujarat Chemicals Ltd', '24WXYZA7890B1Z3', 'PO-44098', '2024-11-13', 96200.00, 28, 26936.00, 123136.00, 'verified', 'Compliance & Tax', 'seed');

  -- Duplicate pair: TechMates duplicate entry (same supplier/date/amount)
  INSERT INTO invoices (invoice_number, supplier_name, supplier_gstin, po_number, invoice_date, subtotal, gst_rate, gst_amount, total_amount, status, category, source) VALUES
    ('SI-118845-DUP', 'TechMates IT Services LLP', '33RSTUV3456W1Z9', 'PO-44125', '2024-11-11', 215000.00, 18, 38700.00, 253700.00, 'high_risk', 'Accounts Payable', 'seed');

  -- GST variance invoices
  INSERT INTO invoices (invoice_number, supplier_name, supplier_gstin, po_number, invoice_date, subtotal, gst_rate, gst_amount, total_amount, status, category, source) VALUES
    ('BLR/2231', 'Orbit Logistics India Pvt Ltd', '29CDEFG2345H1Z6', 'PO-44130', '2024-11-15', 58000.00, 18, 7540.00, 65540.00, 'high_risk', 'Compliance & Tax', 'seed'),
    ('INV-778201', 'Bengaluru Hospitality Supplies', '29HIJKL6789M1Z4', 'PO-44136', '2024-11-17', 44600.00, 12, 4014.00, 48614.00, 'high_risk', 'Compliance & Tax', 'seed');

  -- Missing field invoices
  INSERT INTO invoices (invoice_number, supplier_name, supplier_gstin, po_number, invoice_date, subtotal, gst_rate, gst_amount, total_amount, status, category, source) VALUES
    ('INV-2024-1194', 'Sundaram Enterprises Pvt Ltd', NULL, 'PO-44142', '2024-11-19', 67400.00, 18, 12132.00, 79532.00, 'warning', 'Vendor Management', 'seed'),
    ('CHN/88112', 'Kaveri Packaging Industries', '06LMNOP9012Q1Z8', NULL, '2024-11-21', 39800.00, 12, 4776.00, 44576.00, 'warning', 'Accounts Payable', 'seed'),
    ('INV-55210', 'Nova Office Solutions', '27PQRXY5678K1Z2', NULL, '2024-11-24', 18300.00, 18, 3294.00, 21594.00, 'warning', 'Vendor Management', 'seed'),
    ('AP/INV/3091', 'Gujarat Chemicals Ltd', '24WXYZA7890B1Z3', 'PO-44151', '2024-11-27', 72500.00, 28, 20200.00, 92700.00, 'verified', 'Accounts Payable', 'seed');

  SELECT id INTO v_sundaram FROM invoices WHERE invoice_number = 'INV-2024-1194';
  SELECT id INTO v_nova FROM invoices WHERE invoice_number = 'INV-55210';
  SELECT id INTO v_kaveri FROM invoices WHERE invoice_number = 'CHN/88112';
  SELECT id INTO v_techmates FROM invoices WHERE invoice_number = 'SI-118845-DUP';
  SELECT id INTO v_gujarat FROM invoices WHERE invoice_number = 'BLR/2231';
  SELECT id INTO v_orbit FROM invoices WHERE invoice_number = 'INV-778201';

  INSERT INTO audit_findings (invoice_id, type, severity, title, detail, impact, risk_score, variance_amount, expected_value, actual_value, duplicate_of) VALUES
    (v_techmates, 'duplicate', 'high',
      'Duplicate Invoice Entry Detected',
      'This invoice matches invoice SI-118845 from TechMates IT Services LLP on supplier name, invoice date (11 Nov 2024), and total amount (₹2,53,700). Both entries reference the same purchase order PO-44125, indicating the same bill was booked twice.',
      'If both entries are paid, the company loses ₹2,53,700 to a duplicate payment. Duplicate disbursements also distort Accounts Payable aging and inflate vendor liability reports.',
      91, 253700.00, '1 entry for PO-44125', '2 entries for PO-44125', 'SI-118845'),

    (v_gujarat, 'gst_variance', 'high',
      'GST Calculated Below 18% Rate',
      'The supplier billed GST of ₹7,540 on a taxable value of ₹58,000 — an effective rate of 13.0% instead of the stated 18% GST rate. Expected GST at 18% is ₹10,440, leaving a shortfall of ₹2,900 in input tax credit claimed.',
      'Claiming input tax credit on under-billed GST can trigger an ₹2,900 credit reversal plus interest at 18% p.a. under Sec 50 CGST, and a penalty exposure of up to ₹5,800 in a departmental audit.',
      84, 2900.00, 'GST @ 18% = ₹10,440.00', 'GST billed = ₹7,540.00', NULL),

    (v_orbit, 'gst_variance', 'medium',
      'GST Rate Mismatch — 9% Instead of 12%',
      'The supplier billed GST of ₹4,014 on a taxable value of ₹44,600 — an effective rate of 9.0% instead of the applicable 12% GST rate for this goods category. Expected GST is ₹5,352, a variance of ₹1,338.',
      'Input tax credit will be restricted to the lower billed amount, causing a permanent ₹1,338 credit loss. Recurring rate mismatches from this vendor raise audit scrutiny on HSN classification.',
      72, 1338.00, 'GST @ 12% = ₹5,352.00', 'GST billed = ₹4,014.00', NULL),

    (v_sundaram, 'missing_field', 'medium',
      'Missing Supplier GSTIN',
      'The supplier GSTIN is absent from this invoice. Without a valid GSTIN, the input tax credit of ₹12,132 cannot be matched on the GST portal and the invoice fails GSTR-2B reconciliation.',
      'ITC of ₹12,132 is at risk of permanent loss if the supplier does not rectify the invoice before the GSTR-2B cutoff. Section 16(2)(a) requires a tax invoice to carry the supplier''s GSTIN.',
      65, 12132.00, 'Valid 15-character GSTIN', 'GSTIN missing', NULL),

    (v_kaveri, 'missing_field', 'low',
      'Missing Purchase Order Reference',
      'No purchase order number is present on this invoice. AP three-way matching (PO → goods receipt → invoice) cannot be completed, weakening internal control over procurement spend.',
      'Without a PO reference, this ₹44,576 payment cannot be tied to an approved procurement commitment, increasing the risk of unauthorized or duplicate purchases going undetected.',
      48, 44576.00, 'Valid PO number', 'PO number missing', NULL),

    (v_nova, 'missing_field', 'low',
      'Missing Purchase Order Reference',
      'No purchase order number is present on this invoice. Three-way matching cannot be completed for this ₹21,594 payment to Nova Office Solutions.',
      'Unmatched invoices bypass the procurement control chain and inflate the vendor''s outstanding balance without an approved commitment record.',
      42, 21594.00, 'Valid PO number', 'PO number missing', NULL);
END $$;
