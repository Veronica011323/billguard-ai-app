import type { AuditFinding, Invoice, InvoiceWithFindings } from './types';

export interface NewInvoiceInput {
  invoice_number: string;
  supplier_name: string;
  supplier_gstin: string | null;
  po_number: string | null;
  invoice_date: string;
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  total_amount: number;
  category: string;
}

const EPSILON = 0.5;

export function detectIssues(inv: NewInvoiceInput): Array<{
  type: 'duplicate' | 'gst_variance' | 'missing_field';
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  impact: string;
  risk_score: number;
  variance_amount: number | null;
  expected_value: string | null;
  actual_value: string | null;
  duplicate_of: string | null;
}> {
  const issues: ReturnType<typeof detectIssues> = [];

  const expectedGst = inv.subtotal * (inv.gst_rate / 100);
  const gstDiff = expectedGst - inv.gst_amount;
  if (Math.abs(gstDiff) > EPSILON) {
    const effectiveRate = (inv.gst_amount / inv.subtotal) * 100;
    issues.push({
      type: 'gst_variance',
      severity: Math.abs(gstDiff) > 1000 ? 'high' : 'medium',
      title: `GST Calculated at ${effectiveRate.toFixed(1)}% Instead of ${inv.gst_rate}%`,
      detail: `The supplier billed GST of ₹${inv.gst_amount.toFixed(2)} on a taxable value of ₹${inv.subtotal.toFixed(2)} — an effective rate of ${effectiveRate.toFixed(1)}% instead of the stated ${inv.gst_rate}% GST rate. Expected GST is ₹${expectedGst.toFixed(2)}, a variance of ₹${Math.abs(gstDiff).toFixed(2)}.`,
      impact: `Input tax credit mismatches on this invoice can trigger a ₹${Math.abs(gstDiff).toFixed(2)} credit reversal plus interest under Sec 50 CGST, and attract penalties in a departmental GST audit.`,
      risk_score: Math.abs(gstDiff) > 1000 ? 84 : 68,
      variance_amount: Math.abs(gstDiff),
      expected_value: `GST @ ${inv.gst_rate}% = ₹${expectedGst.toFixed(2)}`,
      actual_value: `GST billed = ₹${inv.gst_amount.toFixed(2)}`,
      duplicate_of: null,
    });
  }

  if (!inv.supplier_gstin || inv.supplier_gstin.trim() === '') {
    issues.push({
      type: 'missing_field',
      severity: 'medium',
      title: 'Missing Supplier GSTIN',
      detail: `The supplier GSTIN is absent from invoice ${inv.invoice_number}. Without a valid GSTIN, input tax credit cannot be matched on the GST portal and the invoice fails GSTR-2B reconciliation.`,
      impact: `ITC on this invoice is at risk of permanent loss if the supplier does not rectify the invoice before the GSTR-2B cutoff. Section 16(2)(a) requires a tax invoice to carry the supplier's GSTIN.`,
      risk_score: 65,
      variance_amount: null,
      expected_value: 'Valid 15-character GSTIN',
      actual_value: 'GSTIN missing',
      duplicate_of: null,
    });
  }

  if (!inv.po_number || inv.po_number.trim() === '') {
    issues.push({
      type: 'missing_field',
      severity: 'low',
      title: 'Missing Purchase Order Reference',
      detail: `No purchase order number is present on invoice ${inv.invoice_number}. AP three-way matching (PO → goods receipt → invoice) cannot be completed, weakening internal control over procurement spend.`,
      impact: `Without a PO reference, this payment cannot be tied to an approved procurement commitment, increasing the risk of unauthorized or duplicate purchases going undetected.`,
      risk_score: 45,
      variance_amount: null,
      expected_value: 'Valid PO number',
      actual_value: 'PO number missing',
      duplicate_of: null,
    });
  }

  return issues;
}

export function findDuplicate(
  candidate: NewInvoiceInput,
  existing: InvoiceWithFindings[],
): Invoice | null {
  return (
    existing.find(
      (e) =>
        e.supplier_name.toLowerCase() === candidate.supplier_name.toLowerCase() &&
        e.invoice_date === candidate.invoice_date &&
        Math.abs(e.total_amount - candidate.total_amount) < 1,
    ) ?? null
  );
}

export function duplicateFinding(inv: NewInvoiceInput, original: Invoice): AuditFinding {
  return {
    id: `local-dup-${inv.invoice_number}`,
    invoice_id: '',
    type: 'duplicate',
    severity: 'high',
    title: 'Duplicate Invoice Entry Detected',
    detail: `This invoice matches invoice ${original.invoice_number} from ${original.supplier_name} on supplier name, invoice date (${original.invoice_date}), and total amount (₹${original.total_amount.toFixed(2)}). Both entries reference the same purchase order ${original.po_number ?? 'record'}, indicating the same bill was booked twice.`,
    impact: `If both entries are paid, the company loses ₹${original.total_amount.toFixed(2)} to a duplicate payment. Duplicate disbursements also distort Accounts Payable aging and inflate vendor liability reports.`,
    risk_score: 91,
    variance_amount: original.total_amount,
    expected_value: '1 entry for this bill',
    actual_value: '2 entries for this bill',
    duplicate_of: original.invoice_number,
    status: 'open',
    created_at: new Date().toISOString(),
  };
}

export function invoiceStatus(findings: AuditFinding[]): 'verified' | 'warning' | 'high_risk' {
  if (findings.some((f) => f.severity === 'high')) return 'high_risk';
  if (findings.length > 0) return 'warning';
  return 'verified';
}
