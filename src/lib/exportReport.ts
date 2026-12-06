import type { AuditFinding, CompanySettings, InvoiceWithFindings } from './types';
import { formatINR } from './format';

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function buildCsv(invoices: InvoiceWithFindings[]): string {
  const header = [
    'Invoice ID',
    'Supplier Name',
    'Supplier GSTIN',
    'PO Number',
    'Invoice Date',
    'Taxable Value (INR)',
    'GST Rate (%)',
    'GST Amount (INR)',
    'Total Amount (INR)',
    'Validation Status',
    'Audit Category',
    'Open Findings',
    'Risk Score (Max)',
    'Amount at Risk (INR)',
  ];
  const rows = invoices.map((inv) => {
    const open = inv.findings.filter((f) => f.status === 'open');
    const maxRisk = open.reduce((s, f) => Math.max(s, f.risk_score), 0);
    const atRisk = open.reduce((s, f) => s + (f.variance_amount ?? 0), 0);
    return [
      inv.invoice_number,
      inv.supplier_name,
      inv.supplier_gstin ?? 'Missing',
      inv.po_number ?? 'Missing',
      inv.invoice_date,
      inv.subtotal.toFixed(2),
      inv.gst_rate.toFixed(0),
      inv.gst_amount.toFixed(2),
      inv.total_amount.toFixed(2),
      inv.status.replace('_', ' '),
      inv.category,
      open.map((f) => f.title).join('; ') || 'None',
      open.length > 0 ? String(maxRisk) : '-',
      open.length > 0 ? atRisk.toFixed(2) : '0.00',
    ]
      .map(csvEscape)
      .join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export function downloadCsv(invoices: InvoiceWithFindings[], company?: CompanySettings | null): void {
  const lines: string[] = [];
  if (company?.company_name) {
    lines.push(`Company,${csvEscape(company.company_name)}`);
    if (company.gstin) lines.push(`GSTIN,${csvEscape(company.gstin)}`);
    lines.push('');
  }
  lines.push(buildCsv(invoices));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `billguard-audit-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function statusLabel(status: string): string {
  return status.replace('_', ' ').toUpperCase();
}

export function downloadPdfReport(invoices: InvoiceWithFindings[], company?: CompanySettings | null): void {
  const openFindings = invoices.flatMap((i) =>
    i.findings.filter((f) => f.status === 'open').map((f) => ({ inv: i, f })),
  );
  const totalAtRisk = openFindings.reduce((s, r) => s + (r.f.variance_amount ?? 0), 0);
  const win = window.open('', '_blank', 'width=900,height=650');
  if (!win) return;

  const findingRows = openFindings
    .map(
      ({ inv, f }) => `
      <tr>
        <td>${inv.invoice_number}</td>
        <td>${f.title}</td>
        <td class="${f.severity}">${f.severity.toUpperCase()}</td>
        <td>${f.risk_score}/100</td>
        <td>${f.variance_amount != null ? formatINR(f.variance_amount) : '-'}</td>
      </tr>`,
    )
    .join('');

  const invoiceRows = invoices
    .map(
      (inv) => `
      <tr>
        <td>${inv.invoice_number}</td>
        <td>${inv.supplier_name}</td>
        <td>${formatINR(inv.total_amount)}</td>
        <td>${formatINR(inv.gst_amount)}</td>
        <td class="${inv.status}">${statusLabel(inv.status)}</td>
      </tr>`,
    )
    .join('');

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>BillGuard AI — Audit Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 32px; color: #111827; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .sub { color: #6b7280; font-size: 12px; margin-bottom: 24px; }
    .cards { display: flex; gap: 12px; margin-bottom: 24px; }
    .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; flex: 1; }
    .card .v { font-size: 18px; font-weight: 700; margin-top: 4px; }
    h2 { font-size: 15px; margin: 24px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #f3f4f6; text-align: left; padding: 6px 8px; border: 1px solid #e5e7eb; }
    td { padding: 6px 8px; border: 1px solid #e5e7eb; }
    .high_risk, .high { color: #b91c1c; font-weight: 700; }
    .warning, .medium { color: #b45309; font-weight: 700; }
    .verified, .low { color: #047857; font-weight: 700; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <h1>BillGuard AI — Validated Accounting &amp; Audit Report</h1>
  <div class="sub">Generated ${new Date().toLocaleString('en-IN')} · All amounts in INR</div>
  ${
    company?.company_name
      ? `<div class="sub" style="margin-bottom:8px"><b>${company.company_name}</b>${company.gstin ? ` · GSTIN: ${company.gstin}` : ''}${company.address ? `<br/>${company.address}` : ''}${company.email ? `<br/>${company.email}${company.phone ? ' · ' + company.phone : ''}` : ''}</div>`
      : ''
  }

  <div class="cards">
    <div class="card"><div>Invoices Processed</div><div class="v">${invoices.length}</div></div>
    <div class="card"><div>Open Issues</div><div class="v">${openFindings.length}</div></div>
    <div class="card"><div>Verified</div><div class="v">${invoices.filter((i) => i.status === 'verified').length}</div></div>
    <div class="card"><div>Amount at Risk</div><div class="v">${formatINR(totalAtRisk)}</div></div>
  </div>

  <h2>Open Audit Findings</h2>
  <table>
    <thead><tr><th>Invoice</th><th>Finding</th><th>Severity</th><th>Risk Score</th><th>Amount at Risk</th></tr></thead>
    <tbody>${findingRows || '<tr><td colspan="5">No open findings</td></tr>'}</tbody>
  </table>

  <h2>Invoice Register</h2>
  <table>
    <thead><tr><th>Invoice ID</th><th>Supplier</th><th>Total</th><th>GST</th><th>Status</th></tr></thead>
    <tbody>${invoiceRows}</tbody>
  </table>
</body>
</html>`);
  win.document.close();
  win.focus();
  win.print();
}
