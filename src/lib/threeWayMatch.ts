import type { GrnLineItem, Invoice, LineItem, MatchDiscrepancy, ThreeWayMatch } from './types';

const QTY_EPSILON = 0.01;
const RATE_EPSILON = 0.01;

interface MatchInputRow {
  po_number: string | null;
  po: { po_number: string; items: LineItem[] } | null;
  grn: { grn_number: string; items: GrnLineItem[] } | null;
  billedItems: LineItem[];
}

export function computeThreeWayMatch(inv: Invoice, rows: MatchInputRow[]): ThreeWayMatch {
  const row =
    rows.find((r) => r.po_number === inv.po_number) ?? null;

  if (!inv.po_number || !row || !row.po) {
    return { status: 'po_missing', discrepancies: [], poNumber: inv.po_number, grnNumber: null };
  }

  if (!row.grn) {
    return { status: 'grn_missing', discrepancies: [], poNumber: inv.po_number, grnNumber: null };
  }

  const discrepancies: MatchDiscrepancy[] = [];
  const billed = row.billedItems;
  const ordered = row.po.items;
  const received = row.grn.items;

  const findReceived = (desc: string): GrnLineItem | undefined =>
    received.find((r) => r.item_description === desc);

  // Quantity: billed vs received (GRN is the physical-truth document)
  for (const b of billed) {
    const rec = findReceived(b.item_description);
    if (!rec) continue;
    const diff = b.quantity - rec.quantity_received;
    if (Math.abs(diff) > QTY_EPSILON) {
      const valueAtRisk = diff > 0 ? diff * b.rate : Math.abs(diff) * b.rate;
      discrepancies.push({
        item: b.item_description,
        kind: 'quantity',
        detail:
          diff > 0
            ? `Billed ${b.quantity} ${b.unit} but GRN ${row.grn.grn_number} confirms receipt of only ${rec.quantity_received} ${b.unit} — ${diff} ${b.unit} billed without delivery.`
            : `Billed only ${b.quantity} ${b.unit} but ${rec.quantity_received} ${b.unit} were received — short-billed by ${Math.abs(diff)} ${b.unit}.`,
        poQty: ordered.find((o) => o.item_description === b.item_description)?.quantity,
        grnQty: rec.quantity_received,
        billedQty: b.quantity,
        billedRate: b.rate,
        amountAtRisk: diff > 0 ? valueAtRisk : 0,
      });
    }
  }

  // Price: billed rate vs PO rate (PO is the committed-price document)
  for (const b of billed) {
    const ord = ordered.find((o) => o.item_description === b.item_description);
    if (!ord) continue;
    const diff = b.rate - ord.rate;
    if (Math.abs(diff) > RATE_EPSILON) {
      discrepancies.push({
        item: b.item_description,
        kind: 'price',
        detail: `Billed at ₹${b.rate.toFixed(2)}/${b.unit} but PO ${row.po!.po_number} committed ₹${ord.rate.toFixed(2)}/${b.unit} — ₹${Math.abs(diff).toFixed(2)} per unit above the ordered price.`,
        poQty: ord.quantity,
        poRate: ord.rate,
        billedRate: b.rate,
        billedQty: b.quantity,
        amountAtRisk: Math.abs(diff) * b.quantity,
      });
    }
  }

  const hasQty = discrepancies.some((d) => d.kind === 'quantity');
  const hasPrice = discrepancies.some((d) => d.kind === 'price');
  const status = hasQty ? 'quantity_mismatch' : hasPrice ? 'price_mismatch' : 'matched';

  return { status, discrepancies, poNumber: row.po.po_number, grnNumber: row.grn.grn_number };
}
