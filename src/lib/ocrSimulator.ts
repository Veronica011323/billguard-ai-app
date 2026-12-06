import type { NewInvoiceInput } from './validation';

interface MockRawInvoice {
  invoice_number: string;
  supplier_name: string;
  supplier_gstin: string | null;
  po_number: string | null;
  invoice_date: string;
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  category: string;
}

const MOCK_RAW_INVOICES: MockRawInvoice[] = [
  {
    invoice_number: 'INV-2024-1203',
    supplier_name: 'Sundaram Enterprises Pvt Ltd',
    supplier_gstin: '29ABCDE1234F1Z5',
    po_number: 'PO-44160',
    invoice_date: '2024-12-01',
    subtotal: 54300,
    gst_rate: 18,
    gst_amount: 9774,
    category: 'Accounts Payable',
  },
  {
    invoice_number: 'TX/4492',
    supplier_name: 'Orbit Logistics India Pvt Ltd',
    supplier_gstin: '29CDEFG2345H1Z6',
    po_number: 'PO-44163',
    invoice_date: '2024-12-02',
    subtotal: 91500,
    gst_rate: 18,
    gst_amount: 12352,
    category: 'Compliance & Tax',
  },
  {
    invoice_number: 'INV-99117',
    supplier_name: 'Nova Office Solutions',
    supplier_gstin: null,
    po_number: 'PO-44166',
    invoice_date: '2024-12-02',
    subtotal: 26400,
    gst_rate: 18,
    gst_amount: 4752,
    category: 'Vendor Management',
  },
];

let mockIndex = 0;

export function simulateOcrExtract(fileName: string): {
  invoice: NewInvoiceInput;
  ocrLines: string[];
} {
  const raw = MOCK_RAW_INVOICES[mockIndex % MOCK_RAW_INVOICES.length];
  mockIndex += 1;

  const invoice: NewInvoiceInput = {
    ...raw,
    total_amount: raw.subtotal + raw.gst_amount,
  };

  return {
    invoice,
    ocrLines: [
      `File scanned: ${fileName}`,
      `Document type: Tax Invoice (confidence 98.2%)`,
      `Invoice No: ${invoice.invoice_number}`,
      `Supplier: ${invoice.supplier_name}`,
      `GSTIN: ${invoice.supplier_gstin ?? 'NOT FOUND'}`,
      `PO Reference: ${invoice.po_number ?? 'NOT FOUND'}`,
      `Taxable Value: ₹${invoice.subtotal.toFixed(2)}`,
      `GST Rate Detected: ${invoice.gst_rate}%`,
      `GST Amount: ₹${invoice.gst_amount.toFixed(2)}`,
      `Grand Total: ₹${invoice.total_amount.toFixed(2)}`,
      `Data extraction complete — running validation rules...`,
    ],
  };
}
