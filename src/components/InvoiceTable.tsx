import { useState } from 'react';
import { Search, ShieldCheck, AlertTriangle, ShieldAlert, ArrowUpDown, ClipboardCheck } from 'lucide-react';
import type { InvoiceWithFindings, MatchStatus, ThreeWayMatch } from '@/lib/types';
import { formatINR, formatDate } from '@/lib/format';

interface Props {
  invoices: InvoiceWithFindings[];
  matches: Map<string, ThreeWayMatch>;
  selectedId: string | null;
  onSelect: (invoice: InvoiceWithFindings) => void;
}

const MATCH_BADGE: Record<MatchStatus, { label: string; cls: string } | null> = {
  matched: { label: '3-Way Matched', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  quantity_mismatch: { label: 'Qty Mismatch', cls: 'bg-red-50 text-red-700 border-red-200' },
  price_mismatch: { label: 'Price Mismatch', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  po_missing: { label: 'PO Missing', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
  grn_missing: { label: 'GRN Missing', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  verified: { label: 'Verified', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  warning: { label: 'Warning', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  high_risk: { label: 'High Risk', cls: 'bg-red-50 text-red-700 border-red-200' },
};

function StatusIcon({ status }: { status: string }) {
  if (status === 'verified') return <ShieldCheck className="h-3.5 w-3.5" />;
  if (status === 'warning') return <AlertTriangle className="h-3.5 w-3.5" />;
  return <ShieldAlert className="h-3.5 w-3.5" />;
}

export default function InvoiceTable({ invoices, matches, selectedId, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'verified' | 'warning' | 'high_risk'>('all');
  const [sortAsc, setSortAsc] = useState(false);

  const visible = invoices
    .filter((i) => (filter === 'all' ? true : i.status === filter))
    .filter((i) =>
      query.trim() === ''
        ? true
        : `${i.invoice_number} ${i.supplier_name}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => {
      const cmp = new Date(a.invoice_date).getTime() - new Date(b.invoice_date).getTime();
      return sortAsc ? cmp : -cmp;
    });

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b border-gray-200">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Processed Invoices</h3>
          <p className="text-xs text-gray-500">Click any row to open the AI audit analysis</p>
        </div>
        <div className="sm:ml-auto flex flex-col sm:flex-row gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice or supplier..."
              className="w-full sm:w-56 pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="warning">Warning</option>
            <option value="high_risk">High Risk</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs text-gray-500 uppercase tracking-wide">
              <th className="px-4 py-2.5 font-medium">Invoice ID</th>
              <th className="px-4 py-2.5 font-medium">Supplier Name</th>
              <th className="px-4 py-2.5 font-medium">
                <button onClick={() => setSortAsc((s) => !s)} className="flex items-center gap-1 uppercase tracking-wide font-medium hover:text-gray-800">
                  Date <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5 font-medium text-right">Total Amount</th>
              <th className="px-4 py-2.5 font-medium text-right">GST Amount</th>
              <th className="px-4 py-2.5 font-medium">Validation Status</th>
              <th className="px-4 py-2.5 font-medium">3-Way Match</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((inv) => {
              const badge = STATUS_BADGE[inv.status];
              const selected = selectedId === inv.id;
              return (
                <tr
                  key={inv.id}
                  onClick={() => onSelect(inv)}
                  className={`border-b border-gray-100 cursor-pointer transition-colors ${
                    selected ? 'bg-sky-50' : 'hover:bg-gray-50'
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{inv.invoice_number}</td>
                  <td className="px-4 py-3 text-gray-700">{inv.supplier_name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{formatDate(inv.invoice_date)}</td>
                  <td className="px-4 py-3 text-right font-medium text-gray-900 tabular-nums whitespace-nowrap">{formatINR(inv.total_amount)}</td>
                  <td className="px-4 py-3 text-right text-gray-700 tabular-nums whitespace-nowrap">{formatINR(inv.gst_amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${badge.cls}`}>
                      <StatusIcon status={inv.status} />
                      {badge.label}
                    </span>
                    {inv.findings.some((f) => f.status === 'open') && (
                      <span className="ml-1.5 text-xs text-gray-400">
                        {inv.findings.filter((f) => f.status === 'open').length} issue{inv.findings.filter((f) => f.status === 'open').length > 1 ? 's' : ''}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const m = matches.get(inv.id);
                      if (!m) return <span className="text-xs text-gray-300">—</span>;
                      const mb = MATCH_BADGE[m.status];
                      if (!mb) return null;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${mb.cls}`}
                          title={m.discrepancies.map((d) => d.detail).join(' ') || undefined}
                        >
                          <ClipboardCheck className="h-3 w-3" />
                          {mb.label}
                        </span>
                      );
                    })()}
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">
                  No invoices match the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
