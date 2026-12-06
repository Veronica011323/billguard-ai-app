import { Cell, Bar, BarChart, CartesianGrid, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AuditFinding, InvoiceWithFindings } from '@/lib/types';

const SEVERITY_COLORS: Record<string, string> = {
  high: '#dc2626',
  medium: '#f59e0b',
  low: '#0ea5e9',
};

const CATEGORY_COLORS = ['#64748b', '#0ea5e9', '#dc2626', '#f59e0b'];

interface Props {
  invoices: InvoiceWithFindings[];
  findings: AuditFinding[];
}

export default function DashboardCharts({ invoices, findings }: Props) {
  const severityData = (['high', 'medium', 'low'] as const).map((sev) => ({
    name: sev.charAt(0).toUpperCase() + sev.slice(1),
    value: findings.filter((f) => f.status === 'open' && f.severity === sev).length,
    color: SEVERITY_COLORS[sev],
  })).filter((d) => d.value > 0);

  const validationData = [
    { name: 'Verified', value: invoices.filter((i) => i.status === 'verified').length },
    { name: 'Warnings', value: invoices.filter((i) => i.status === 'warning').length },
    { name: 'High Risk', value: invoices.filter((i) => i.status === 'high_risk').length },
  ].filter((d) => d.value > 0);

  const categories = ['Accounts Payable', 'Accounts Receivable', 'Compliance & Tax', 'Vendor Management'];
  const categoryData = categories.map((cat) => ({
    name: cat.replace(' & ', ' &\u00A0'),
    Issues: findings.filter((f) => f.status === 'open' && invoices.find((i) => i.id === f.invoice_id)?.category === cat).length,
  }));

  if (invoices.length === 0) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {['Validation Summary', 'Issues by Severity', 'Audit Risk Categories'].map((t) => (
          <div key={t} className="bg-white rounded-xl border border-gray-200 p-5 h-64 flex items-center justify-center text-sm text-gray-400">
            No data yet
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-900">Validation Summary</h3>
        <p className="text-xs text-gray-500 mb-2">Invoice validation outcomes</p>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={validationData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={3} strokeWidth={2}>
                {validationData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.name === 'Verified' ? '#10b981' : entry.name === 'Warnings' ? '#f59e0b' : '#dc2626'}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(v) => [`${v} invoices`, 'Count'] as [string, string]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-900">Issues by Severity</h3>
        <p className="text-xs text-gray-500 mb-2">Open audit findings</p>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={severityData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={3} strokeWidth={2}>
                {severityData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => [`${v} issues`, 'Count'] as [string, string]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-900">Audit Risk Categories</h3>
        <p className="text-xs text-gray-500 mb-2">Open issues by business area</p>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#64748b' }} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={(v) => [`${v} issues`, 'Open issues'] as [string, string]} />
              <Bar dataKey="Issues" radius={[4, 4, 0, 0]}>
                {categoryData.map((_, idx) => (
                  <Cell key={idx} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
