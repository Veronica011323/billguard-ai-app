import type { AuditFinding, InvoiceWithFindings } from './types';
import { formatINR } from './format';

const GREETING_RE = /^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/i;

export function generateAiReply(
  question: string,
  invoices: InvoiceWithFindings[],
  findings: AuditFinding[],
): string {
  const q = question.toLowerCase();
  const openFindings = findings.filter((f) => f.status === 'open');
  const duplicates = openFindings.filter((f) => f.type === 'duplicate');
  const gstVariances = openFindings.filter((f) => f.type === 'gst_variance');
  const missing = openFindings.filter((f) => f.type === 'missing_field');
  const totalAtRisk = openFindings.reduce((s, f) => s + (f.variance_amount ?? 0), 0);
  const verified = invoices.filter((i) => i.status === 'verified').length;
  const highRisk = invoices.filter((i) => i.status === 'high_risk');

  if (GREETING_RE.test(q)) {
    return `Hello! I'm your BillGuard AI audit assistant. I've analyzed ${invoices.length} invoices and found ${openFindings.length} open issues — ${duplicates.length} duplicate${duplicates.length === 1 ? '' : 's'}, ${gstVariances.length} GST variance${gstVariances.length === 1 ? '' : 's'}, and ${missing.length} missing-field problem${missing.length === 1 ? '' : 's'}, with ${formatINR(totalAtRisk)} at risk. Ask me about any invoice, vendor, or compliance topic.`;
  }

  const vendorMatch = invoices.find((i) => q.includes(i.supplier_name.toLowerCase().split(' ')[0].toLowerCase()));
  if (vendorMatch) {
    const lines = [
      `Here's what I found for ${vendorMatch.supplier_name}:`,
      `• Invoices on file: ${invoices.filter((i) => i.supplier_name === vendorMatch.supplier_name).length}`,
      `• Total billed: ${formatINR(invoices.filter((i) => i.supplier_name === vendorMatch.supplier_name).reduce((s, i) => s + i.total_amount, 0))}`,
      `• Current status: ${vendorMatch.status.replace('_', ' ')}`,
    ];
    const vendorFindings = openFindings.filter((f) => f.invoice_id === vendorMatch.id);
    if (vendorFindings.length > 0) {
      lines.push(`• Open issues:`);
      vendorFindings.forEach((f) =>
        lines.push(`   - ${f.title} (risk score ${f.risk_score}/100)`),
      );
      lines.push(`I recommend reviewing the flagged invoice in the panel and contacting the vendor for a corrected bill.`);
    } else {
      lines.push(`• No open audit issues on the latest invoice — this vendor is currently clean.`);
    }
    return lines.join('\n');
  }

  if (q.includes('duplicate')) {
    if (duplicates.length === 0) return `Good news — I don't see any open duplicate invoice entries right now. My duplicate detection matches on supplier name, invoice date, and amount, so any future double-booking will be flagged automatically with a risk score.`;
    const d = duplicates[0];
    return `I detected ${duplicates.length} duplicate invoice entr${duplicates.length === 1 ? 'y' : 'ies'}. The highest-risk one is "${d.title}" with a risk score of ${d.risk_score}/100.\n\n${d.detail}\n\nWhy this matters: ${d.impact}\n\nRecommended: place the newer entry on payment hold, confirm with the vendor which invoice is authoritative, and void the duplicate before the next AP payment run.`;
  }

  if (q.includes('gst') || q.includes('tax') || q.includes('itc')) {
    if (gstVariances.length === 0) return `No GST calculation variances are open at the moment. I recompute expected GST from the taxable value and applicable rate on every invoice, so any mismatch will appear here as soon as a bill is processed.`;
    const totalVariance = gstVariances.reduce((s, f) => s + (f.variance_amount ?? 0), 0);
    const lines = [
      `I found ${gstVariances.length} GST variance issue${gstVariances.length === 1 ? '' : 's'} totalling ${formatINR(totalVariance)} in tax mismatch:`,
    ];
    gstVariances.forEach((f) => {
      lines.push(`\n• ${f.title} — variance ${formatINR(f.variance_amount ?? 0)} (risk ${f.risk_score}/100)`);
      lines.push(`  Expected: ${f.expected_value} | Billed: ${f.actual_value}`);
    });
    lines.push(`\nWhy this matters: ${gstVariances[0].impact}`);
    lines.push(`\nRecommended: request corrected invoices from the suppliers before claiming ITC, and reconcile the variances against GSTR-2B before filing.`);
    return lines.join('\n');
  }

  if (q.includes('missing') || q.includes('gstin') || q.includes('po ')) {
    if (missing.length === 0) return `All processed invoices currently have their GSTIN and purchase order references in place. New uploads missing either field will be flagged automatically during validation.`;
    const lines = [`There ${missing.length === 1 ? 'is' : 'are'} ${missing.length} missing-field issue${missing.length === 1 ? '' : 's'}:`];
    missing.forEach((f) => lines.push(`\n• ${f.title} (risk ${f.risk_score}/100) — ${f.detail.split('.')[0]}.`));
    lines.push(`\nWhy this matters: ${missing[0].impact}`);
    lines.push(`\nRecommended: request a corrected tax invoice from the vendor and attach the missing PO reference so three-way matching can complete.`);
    return lines.join('\n');
  }

  if (q.includes('risk') || q.includes('summary') || q.includes('overview') || q.includes('status')) {
    return [
      `Here's your current audit summary:`,
      `• ${invoices.length} invoices processed, ${verified} fully verified, ${highRisk.length} at high risk.`,
      `• ${openFindings.length} open issues with ${formatINR(totalAtRisk)} at financial risk.`,
      `• Breakdown: ${duplicates.length} duplicate entr${duplicates.length === 1 ? 'y' : 'ies'}, ${gstVariances.length} GST variance${gstVariances.length === 1 ? '' : 's'}, ${missing.length} missing-field problem${missing.length === 1 ? '' : 's'}.`,
      highRisk.length > 0
        ? `\nThe most urgent item is "${(highRisk[0].findings[0]?.title ?? 'flagged entry')}" — open it in the audit panel to see the side-by-side evidence.`
        : `\nNo high-risk items right now. The dashboard will re-run all validation rules as new invoices arrive.`,
    ].join('\n');
  }

  if (q.includes('export') || q.includes('report')) {
    return `You can generate the final validated accounting and audit report with the "Review & Export" button at the top of the dashboard. It exports a CSV containing every invoice, its validation status, and all open audit findings with risk scores and amounts — ready to attach to your audit working papers.`;
  }

  return [
    `I've analyzed your invoice ledger (${invoices.length} invoices, ${openFindings.length} open audit issues, ${formatINR(totalAtRisk)} at risk) but I'm not certain what you're asking about. I can help with:`,
    `• "What duplicates did you find?"`,
    `• "Explain the GST variance on Orbit Logistics"`,
    `• "Which invoices are missing a GSTIN?"`,
    `• "Give me my audit risk summary"`,
    `Or click any flagged invoice row to see its full risk analysis, financial impact, and recommended actions.`,
  ].join('\n');
}
