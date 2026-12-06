import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldCheck, FileDown, FileSpreadsheet, RefreshCw, Settings } from 'lucide-react';
import SettingsDialog from '@/components/SettingsDialog';
import SummaryCards from '@/components/SummaryCards';
import DashboardCharts from '@/components/DashboardCharts';
import InvoiceUpload from '@/components/InvoiceUpload';
import InvoiceTable from '@/components/InvoiceTable';
import EvidenceView from '@/components/EvidenceView';
import AiPanel from '@/components/AiPanel';
import AiChat from '@/components/AiChat';
import { computeThreeWayMatch } from '@/lib/threeWayMatch';
import { useInvoiceData } from '@/lib/useInvoiceData';
import { useCompanySettings } from '@/lib/useCompanySettings';
import { useGeminiKeyStatus } from '@/lib/useGeminiKeyStatus';
import { askGemini } from '@/lib/geminiChat';
import { simulateOcrExtract } from '@/lib/ocrSimulator';
import { generateAiReply } from '@/lib/aiAssistant';
import { downloadCsv, downloadPdfReport } from '@/lib/exportReport';
import { supabase } from '@/lib/supabaseClient';
import type { ChatMessage, InvoiceWithFindings, CompanySettings, ThreeWayMatch } from '@/lib/types';

export default function App() {
  const { invoices, matchRows, loading, error, refresh, addInvoice, resolveFinding } = useInvoiceData();
  const { settings, loading: settingsLoading, save: saveSettings } = useCompanySettings();
  const { configured: keyConfigured, recheck: recheckKey } = useGeminiKeyStatus();
  const [showSettings, setShowSettings] = useState(false);
  const [selected, setSelected] = useState<InvoiceWithFindings | null>(null);
  const [ocrLines, setOcrLines] = useState<string[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (invoices.length > 0 && !selected) {
      const firstFlagged = invoices.find((i) => i.findings.some((f) => f.status === 'open'));
      if (firstFlagged) setSelected(firstFlagged);
    }
  }, [invoices, selected]);

  const allFindings = useMemo(() => invoices.flatMap((i) => i.findings), [invoices]);
  const openFindings = useMemo(() => allFindings.filter((f) => f.status === 'open'), [allFindings]);
  const selectedFindings = useMemo(
    () => (selected ? allFindings.filter((f) => f.invoice_id === selected.id) : []),
    [allFindings, selected],
  );

  const stats = useMemo(
    () => ({
      total: invoices.length,
      issues: openFindings.length,
      missingFields: openFindings.filter((f) => f.type === 'missing_field').length,
      gstDiscrepancies: openFindings.filter((f) => f.type === 'gst_variance').length,
      duplicates: openFindings.filter((f) => f.type === 'duplicate').length,
    }),
    [invoices, openFindings],
  );

  const selectedOpen = selectedFindings.filter((f) => f.status === 'open');

  const matchByInvoice = useMemo(() => {
    const map = new Map<string, ThreeWayMatch>();
    for (const inv of invoices) {
      map.set(inv.id, computeThreeWayMatch(inv, matchRows));
    }
    return map;
  }, [invoices, matchRows]);

  const selectedMatch = selected ? matchByInvoice.get(selected.id) ?? null : null;

  const handleFile = useCallback(
    async (file: File) => {
      setOcrLines(['> Initializing OCR engine...']);
      await new Promise((r) => setTimeout(r, 500));
      const { invoice, ocrLines: lines } = simulateOcrExtract(file.name);
      for (let i = 0; i < lines.length; i++) {
        setOcrLines(lines.slice(0, i + 1).map((l) => `> ${l}`));
        await new Promise((r) => setTimeout(r, 130));
      }
      await new Promise((r) => setTimeout(r, 400));
      await addInvoice(invoice);
      setOcrLines((prev) => [...prev, '> Validation complete — invoice added to ledger.']);
    },
    [addInvoice],
  );

  const ledgerContext = useMemo(
    () =>
      invoices
        .map((i) => {
          const open = i.findings.filter((f) => f.status === 'open');
          return [
            `Invoice ${i.invoice_number} | ${i.supplier_name} | date ${i.invoice_date} | total INR ${i.total_amount.toFixed(2)} | GST INR ${i.gst_amount.toFixed(2)} @ ${i.gst_rate}% | status ${i.status} | category ${i.category}`,
            ...open.map((f) => `  - ISSUE: ${f.title} (severity ${f.severity}, risk ${f.risk_score}/100, amount at risk ${f.variance_amount != null ? `INR ${f.variance_amount.toFixed(2)}` : 'n/a'}). ${f.detail}`),
          ].join('\n');
        })
        .join('\n'),
    [invoices],
  );

  const handleSaveSettings = useCallback(
    async (next: CompanySettings, geminiKey: string | null) => {
      await saveSettings(next, geminiKey);
      recheckKey();
    },
    [saveSettings, recheckKey],
  );

  const handleSend = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        created_at: new Date().toISOString(),
      };
      setChat((c) => [...c, userMsg]);
      setSending(true);

      let reply: string;
      try {
        const result = await askGemini(text, chat, ledgerContext);
        reply = result.reply;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        reply = `Gemini could not answer (${msg}) — here's the built-in analysis instead.\n\n${generateAiReply(text, invoices, openFindings)}`;
      }
      await new Promise((r) => setTimeout(r, 300));
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        created_at: new Date().toISOString(),
      };
      setChat((c) => [...c, aiMsg]);
      setSending(false);
      void supabase.from('chat_messages').insert({ role: userMsg.role, content: userMsg.content });
      void supabase.from('chat_messages').insert({ role: aiMsg.role, content: aiMsg.content });
    },
    [invoices, openFindings, chat, ledgerContext],
  );

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-6 h-14 flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-sky-600 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">BillGuard AI</h1>
              <p className="text-[11px] text-gray-500 leading-tight">Smart Accounting, GST &amp; Audit Assistant</p>
            </div>
          </div>
          <span className="hidden md:inline-flex ml-2 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-700">
            FY 2024-25 · Demo Ledger
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium border border-gray-300 rounded-md px-3 py-1.5 text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              onClick={() => void refresh()}
              className="p-2 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors"
              aria-label="Refresh data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => downloadCsv(invoices, settings)}
              className="inline-flex items-center gap-1.5 text-xs font-medium border border-gray-300 rounded-md px-3 py-1.5 text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => downloadPdfReport(invoices, settings)}
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-gray-900 text-white rounded-md px-3 py-1.5 hover:bg-gray-800 transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
              Review &amp; Export
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 lg:px-6 py-6">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
            Could not load data: {error}
          </div>
        )}

        <SummaryCards {...stats} />

        <div className="mt-6">
          <DashboardCharts invoices={invoices} findings={allFindings} />
        </div>

        <div className="mt-6 grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-4 items-start">
          <div className="space-y-4">
            <InvoiceUpload onFile={handleFile} />
            <EvidenceView
              findings={selectedOpen}
              originalInvoice={
                selectedOpen.find((f) => f.type === 'duplicate')?.duplicate_of
                  ? invoices.find((i) => i.invoice_number === selectedOpen.find((f) => f.type === 'duplicate')?.duplicate_of)
                  : undefined
              }
            />
          </div>
          <div className="min-w-0">
            <InvoiceTable invoices={invoices} matches={matchByInvoice} selectedId={selected?.id ?? null} onSelect={setSelected} />
          </div>
        </div>
      </main>

      {showSettings && (
        <SettingsDialog
          settings={settings}
          loading={settingsLoading}
          keyConfigured={keyConfigured}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {selected && (
        <div className="fixed inset-y-0 right-0 z-30 flex pointer-events-none">
          <div className="flex flex-col w-full max-w-sm bg-white border-l border-gray-200 shadow-2xl pointer-events-auto" style={{ height: '100vh' }}>
            <div className="flex-1 min-h-0 flex flex-col">
              <AiPanel
                invoice={selected}
                findings={selectedFindings}
                match={selectedMatch}
                loading={loading}
                onResolve={(id) => void resolveFinding(id)}
                onClose={() => setSelected(null)}
              />
              <AiChat
                messages={chat}
                onSend={(t) => void handleSend(t)}
                sending={sending}
                contextInvoice={selected.invoice_number}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
