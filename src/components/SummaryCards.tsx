import { BadgeCheck, AlertTriangle, ShieldAlert, FileWarning, Copy } from 'lucide-react';

interface Props {
  total: number;
  issues: number;
  missingFields: number;
  gstDiscrepancies: number;
  duplicates: number;
}

export default function SummaryCards({ total, issues, missingFields, gstDiscrepancies, duplicates }: Props) {
  const cards = [
    { label: 'Invoices Processed', value: total, icon: BadgeCheck, cls: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
    { label: 'Issues Found', value: issues, icon: AlertTriangle, cls: 'text-amber-600 bg-amber-50 border-amber-100' },
    { label: 'Missing Fields', value: missingFields, icon: FileWarning, cls: 'text-sky-600 bg-sky-50 border-sky-100' },
    { label: 'GST Discrepancies', value: gstDiscrepancies, icon: ShieldAlert, cls: 'text-orange-600 bg-orange-50 border-orange-100' },
    { label: 'Duplicate Entries', value: duplicates, icon: Copy, cls: 'text-red-600 bg-red-50 border-red-100' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {cards.map(({ label, value, icon: Icon, cls }) => (
        <div
          key={label}
          className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{value}</p>
            </div>
            <div className={`p-2 rounded-lg border ${cls}`}>
              <Icon className="h-4 w-4" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
