import { ShieldCheck, X, ClipboardCheck, Boxes, Tag } from 'lucide-react';
import type { InvoiceWithFindings, AuditFinding, ThreeWayMatch } from '@/lib/types';
import { formatINR } from '@/lib/format';

interface Props {
  invoice: InvoiceWithFindings | null;
  findings: AuditFinding[];
  match?: ThreeWayMatch | null;
  loading: boolean;
  onResolve: (findingId: string) => void;
  onClose: () => void;
}

export default function AiPanel({ invoice, findings, match, loading, onResolve, onClose }: Props) {
  if (!invoice) return null;

  const openFindings = findings.filter((f) => f.status === 'open');
  const discrepancies = match?.discrepancies ?? [];
  const totalAtRisk = discrepancies.reduce((s, d) => s + d.amountAtRisk, 0);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-start justify-between px-4 py-3 border-b border-gray-200 bg-gray-50/80">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-gray-900">AI Audit Assistant</h3>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {invoice.invoice_number} — {invoice.supplier_name}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && (
          <div className="text-xs text-gray-500 flex items-center gap-2">
            <span className="h-3 w-3 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
            Analyzing invoice...
          </div>
        )}
        {!loading && openFindings.length === 0 && discrepancies.length === 0 && (
          <div className="text-sm text-gray-600 bg-emerald-50 border border-emerald-100 rounded-lg p-4">
            No open audit issues on this invoice. All validation rules passed.
          </div>
        )}

        {!loading && match && (
          <div className={`rounded-lg border p-3 ${discrepancies.length > 0 ? 'bg-orange-50 border-orange-200' : 'bg-emerald-50 border-emerald-100'}`}>
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5 ${discrepancies.length > 0 ? 'text-orange-700' : 'text-emerald-700'}`}>
                <ClipboardCheck className="h-3.5 w-3.5" />
                3-Way Match: {match.status.replace(/_/g, ' ')}
              </p>
              {match.grnNumber && <span className="text-[11px] text-gray-500">GRN {match.grnNumber}</span>}
            </div>
            {match.status === 'po_missing' && (
              <p className="text-xs text-gray-700 mt-1.5">
                No purchase order is linked to this invoice, so 3-way matching (PO → GRN → Invoice) cannot run.
              </p>
            )}
            {match.status === 'grn_missing' && (
              <p className="text-xs text-gray-700 mt-1.5">
                No goods receipt note (GRN) exists for PO {match.poNumber} — goods receipt cannot be verified.
              </p>
            )}
            {discrepancies.length > 0 && (
              <>
                <ul className="mt-2 space-y-2">
                  {discrepancies.map((d, i) => (
                    <li key={i} className="bg-white rounded-md border border-orange-200 p-2">
                      <p className="text-xs font-medium text-gray-900 flex items-center gap-1.5">
                        {d.kind === 'quantity' ? <Boxes className="h-3 w-3 text-red-600" /> : <Tag className="h-3 w-3 text-orange-600" />}
                        {d.kind === 'quantity' ? 'Quantity mismatch' : 'Price mismatch'} — {d.item}
                      </p>
                      <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">{d.detail}</p>
                      {d.poQty != null && d.billedQty != null && (
                        <p className="text-[11px] text-gray-500 mt-1">
                          PO qty {d.poQty} · GRN qty {d.grnQty ?? '—'} · Billed qty {d.billedQty}
                          {d.poRate != null && ` · PO rate ₹${d.poRate.toFixed(2)} vs billed ₹${(d.billedRate ?? 0).toFixed(2)}`}
                        </p>
                      )}
                      {d.amountAtRisk > 0 && (
                        <p className="text-[11px] font-semibold text-red-700 mt-1">Amount at risk: {formatINR(d.amountAtRisk)}</p>
                      )}
                    </li>
                  ))}
                </ul>
                {totalAtRisk > 0 && (
                  <p className="text-xs font-semibold text-orange-800 mt-2">Total line-item exposure: {formatINR(totalAtRisk)}</p>
                )}
              </>
            )}
          </div>
        )}
        {!loading &&
          openFindings.map((f) => (
            <div key={f.id} className="space-y-3">
              <div className="bg-red-50 border border-red-100 rounded-lg p-3">
                <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">1. Risk Analysis</p>
                <p className="text-sm font-medium text-gray-900 mt-1">{f.title}</p>
                <p className="text-xs text-gray-700 mt-1 leading-relaxed">{f.detail}</p>
                <div className="flex items-center gap-2 mt-2 text-xs">
                  <span className="font-semibold text-red-700">Risk score: {f.risk_score}/100</span>
                  {f.severity === 'high' && <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white font-medium">HIGH RISK</span>}
                  {f.severity === 'medium' && <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-medium">MEDIUM</span>}
                  {f.severity === 'low' && <span className="px-1.5 py-0.5 rounded-full bg-sky-400 text-sky-950 font-medium">LOW</span>}
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">2. Why This Matters</p>
                <p className="text-xs text-gray-700 mt-1 leading-relaxed">{f.impact}</p>
                {f.variance_amount != null && (
                  <p className="text-xs font-semibold text-amber-800 mt-1">Amount at risk: ₹{f.variance_amount.toLocaleString('en-IN')}</p>
                )}
              </div>

              <div className="bg-sky-50 border border-sky-100 rounded-lg p-3">
                <p className="text-xs font-semibold text-sky-700 uppercase tracking-wide">3. Recommended Actions</p>
                <ul className="mt-1.5 space-y-1.5">
                  {getRecommendedActions(f).map((action) => (
                    <li key={action} className="flex items-start gap-2 text-xs text-gray-700">
                      <span className="mt-1 h-3 w-3 rounded border border-sky-400 bg-white shrink-0" />
                      {action}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => onResolve(f.id)}
                className="w-full text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md py-2 hover:bg-emerald-100 transition-colors"
              >
                Mark as resolved
              </button>
            </div>
          ))}
      </div>

      <div className="border-t border-gray-200 p-3">
        <p className="text-xs text-gray-500">Ask AI about this invoice, or anything else in your ledger.</p>
      </div>
    </div>
  );
}

function getRecommendedActions(f: AuditFinding): string[] {
  switch (f.type) {
    case 'duplicate':
      return [
        'Place the duplicate entry on payment hold immediately',
        `Confirm with the vendor which invoice (${f.duplicate_of ?? 'original'}) is authoritative`,
        'Void or reverse the duplicate AP entry before the next payment run',
        'Enable duplicate-check validation at the time of bill entry',
      ];
    case 'gst_variance':
      return [
        'Request a corrected tax invoice from the supplier',
        `Reconcile the ${f.variance_amount != null ? `₹${f.variance_amount.toLocaleString('en-IN')} ` : ''}variance against GSTR-2B before filing`,
        'Adjust input tax credit to the eligible (billed) amount',
        'Escalate repeated variances from this vendor to the compliance team',
      ];
    case 'missing_field':
      return [
        'Request the missing details from the supplier in writing',
        'Attach the corrected invoice before claiming input tax credit',
        'Link the invoice to a valid purchase order for three-way matching',
        'Verify supplier GSTIN on the GST portal once received',
      ];
    default:
      return ['Review the invoice manually', 'Contact the vendor for clarification'];
  }
}
