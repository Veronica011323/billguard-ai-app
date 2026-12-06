export type InvoiceStatus = 'verified' | 'warning' | 'high_risk';
export type FindingType = 'duplicate' | 'gst_variance' | 'missing_field' | 'other';
export type Severity = 'high' | 'medium' | 'low';

export interface Invoice {
  id: string;
  invoice_number: string;
  supplier_name: string;
  supplier_gstin: string | null;
  po_number: string | null;
  invoice_date: string;
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  total_amount: number;
  status: InvoiceStatus;
  category: string;
  source: 'seed' | 'upload';
  created_at: string;
}

export interface AuditFinding {
  id: string;
  invoice_id: string;
  type: FindingType;
  severity: Severity;
  title: string;
  detail: string;
  impact: string;
  risk_score: number;
  variance_amount: number | null;
  expected_value: string | null;
  actual_value: string | null;
  duplicate_of: string | null;
  status: 'open' | 'resolved';
  created_at: string;
}

export interface InvoiceWithFindings extends Invoice {
  findings: AuditFinding[];
}

export type MatchStatus = 'matched' | 'quantity_mismatch' | 'price_mismatch' | 'po_missing' | 'grn_missing';

export interface LineItem {
  id: string;
  item_description: string;
  quantity: number;
  unit: string;
  rate: number;
}

export interface GrnLineItem {
  id: string;
  item_description: string;
  quantity_received: number;
}

export interface MatchDiscrepancy {
  item: string;
  kind: 'quantity' | 'price';
  detail: string;
  poQty?: number;
  grnQty?: number;
  billedQty?: number;
  poRate?: number;
  billedRate?: number;
  amountAtRisk: number;
}

export interface ThreeWayMatch {
  status: MatchStatus;
  discrepancies: MatchDiscrepancy[];
  poNumber: string | null;
  grnNumber: string | null;
}

export interface CompanySettings {
  company_name: string;
  gstin: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}
