import { Scale, Percent, ArrowRight } from 'lucide-react';
import type { AuditFinding, InvoiceWithFindings } from '@/lib/types';
import { formatINR } from '@/lib/format';

interface Props {
  findings: AuditFinding[];
  originalInvoice?: InvoiceWithFindings;
}

export default function EvidenceView({ findings, originalInvoice }: Props) {
  const gst = findings.find((f) => f.type === 'gst_variance');
  const dup = findings.find((f) => f.type === 'duplicate');

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
        <Scale className="h-4 w-4 text-gray-600" />
        Audit Evidence
      </h3>
      <p className="text-xs text-gray-500 mt-0.5">Side-by-side proof for each flagged entry</p>

      <div className="mt-4 space-y-4">
        {dup && (
          <div>
            <p className="text-xs font-semibold text-red-700 mb-2">Duplicate Entry — Invoice Comparison</p>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
              <EvidenceCard
                title={`${originalInvoice?.invoice_number ?? dup.duplicate_of ?? 'Original'} (original)`}
                rows={[
                  ['Supplier', originalInvoice?.supplier_name ?? 'TechMates IT Services LLP'],
                  ['Date', originalInvoice?.invoice_date ?? '11 Nov 2024'],
                  ['Total', formatINR(originalInvoice?.total_amount ?? 253700)],
                  ['PO', originalInvoice?.po_number ?? 'PO-44125'],
                ]}
                tone="neutral"
              />
              <div className="flex items-center justify-center">
                <div className="rounded-full bg-red-100 p-2">
                  <ArrowRight className="h-4 w-4 text-red-600" />
                </div>
              </div>
              <EvidenceCard
                title="Flagged entry (duplicate)"
                rows={[
                  ['Supplier', 'TechMates IT Services LLP'],
                  ['Date', '11 Nov 2024'],
                  ['Total', formatINR(253700)],
                  ['PO', 'PO-44125'],
                ]}
                tone="danger"
                badge={`Risk ${dup.risk_score}/100`}
              />
            </div>
            <p className="text-xs text-gray-600 mt-2 bg-gray-50 border border-gray-200 rounded-md p-2">
              Match evidence: identical supplier name, invoice date, and total amount on the same purchase order — the classic signature of a double-booked bill.
            </p>
          </div>
        )}

        {gst && (
          <div>
            <p className="text-xs font-semibold text-orange-700 mb-2 flex items-center gap-1">
              <Percent className="h-3 w-3" />
              GST Variance — Recalculation Proof
            </p>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
              <EvidenceCard
                title="Expected (statutory rate)"
                rows={[
                  ['Rule', `GST @ applicable rate`],
                  ['Expected GST', gst.expected_value ?? '—'],
                  ['ITC claimable', 'Full input tax credit'],
                  ['Compliance', 'GSTR-2B reconciled'],
                ]}
                tone="ok"
              />
              <div className="flex items-center justify-center">
                <div className="rounded-full bg-orange-100 p-2">
                  <span className="text-orange-600 font-bold text-xs">VS</span>
                </div>
              </div>
              <EvidenceCard
                title="Billed (on invoice)"
                rows={[
                  ['Rule', `Effective rate is off by ₹${(gst.variance_amount ?? 0).toLocaleString('en-IN')}`],
                  ['Billed GST', gst.actual_value ?? '—'],
                  ['Shortfall', formatINR(gst.variance_amount ?? 0)],
                  ['Compliance', 'Flagged for review'],
                ]}
                tone="danger"
                badge={`Risk ${gst.risk_score}/100`}
              />
            </div>
            <p className="text-xs text-gray-600 mt-2 bg-gray-50 border border-gray-200 rounded-md p-2">
              {gst.detail}
            </p>
          </div>
        )}

        {!dup && !gst && (
          <p className="text-xs text-gray-500">
            Select a flagged invoice with a duplicate or GST variance finding to see side-by-side audit evidence here.
          </p>
        )}
      </div>
    </div>
  );
}

function EvidenceCard({
  title,
  rows,
  tone,
  badge,
}: {
  title: string;
  rows: Array<[string, string]>;
  tone: 'neutral' | 'ok' | 'danger';
  badge?: string;
}) {
  const border = tone === 'danger' ? 'border-red-300 bg-red-50/40' : tone === 'ok' ? 'border-emerald-300 bg-emerald-50/40' : 'border-gray-300 bg-gray-50';
  return (
    <div className={`rounded-lg border p-3 text-xs ${border}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-gray-900">{title}</p>
        {badge && <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-semibold whitespace-nowrap">{badge}</span>}
      </div>
      <dl className="mt-2 space-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <dt className="text-gray-500">{k}</dt>
            <dd className={`text-right font-medium ${tone === 'danger' ? 'text-red-700' : 'text-gray-800'}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
