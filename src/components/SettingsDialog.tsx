import { useEffect, useState } from 'react';
import { Building2, Loader2, Save, X, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import type { CompanySettings } from '@/lib/types';

interface Props {
  settings: CompanySettings | null;
  loading: boolean;
  keyConfigured: boolean;
  onSave: (next: CompanySettings, geminiKey: string | null) => Promise<void>;
  onClose: () => void;
}

const EMPTY: CompanySettings = {
  company_name: '',
  gstin: null,
  address: null,
  email: null,
  phone: null,
};

export default function SettingsDialog({ settings, loading, keyConfigured, onSave, onClose }: Props) {
  const [form, setForm] = useState<CompanySettings>(settings ?? EMPTY);
  const [geminiKey, setGeminiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const set = (key: keyof CompanySettings) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value.trim() === '' ? null : value }));

  const submit = async () => {
    if (form.company_name.trim() === '') {
      setError('Business name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const key = geminiKey.trim();
      await onSave(form, key === '' ? null : key);
      setSaved(true);
      setTimeout(onClose, 900);
    } catch {
      setError('Could not save settings. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-gray-900/40 flex items-center justify-center p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="bg-white rounded-xl border border-gray-200 shadow-2xl w-full max-w-md"
        role="dialog"
        aria-modal="true"
        aria-label="App settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-semibold text-gray-900">Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-6 flex items-center justify-center text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading settings...
          </div>
        ) : (
          <div className="p-5 space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide pt-1">Company profile</p>
            <Field label="Business name" required value={form.company_name} onChange={set('company_name')} placeholder="e.g. Acme Trading Pvt Ltd" />
            <Field label="GSTIN" value={form.gstin ?? ''} onChange={set('gstin')} placeholder="15-character GSTIN, e.g. 29ABCDE1234F1Z5" />
            <Field label="Address" value={form.address ?? ''} onChange={set('address')} placeholder="Registered office address" />
            <Field label="Email" type="email" value={form.email ?? ''} onChange={set('email')} placeholder="accounts@company.com" />
            <Field label="Phone" type="tel" value={form.phone ?? ''} onChange={set('phone')} placeholder="+91 98765 43210" />

            <div className="border-t border-gray-200 my-2" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">AI assistant</p>
            <div>
              <label className="block">
                <span className="text-xs font-medium text-gray-700 flex items-center gap-1">
                  <KeyRound className="h-3 w-3" /> Gemini API key
                </span>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder={keyConfigured ? '•••••••• saved — paste a new key to replace' : 'Paste your Gemini API key (AIza...)'}
                  autoComplete="off"
                  className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                />
              </label>
              <p className="text-[11px] text-gray-500 mt-1 flex items-start gap-1">
                <ShieldCheck className="h-3 w-3 mt-0.5 shrink-0 text-emerald-600" />
                {keyConfigured
                  ? 'A key is saved and used for AI chat replies. It is stored securely and cannot be viewed again.'
                  : 'Without a key, the AI assistant uses built-in rule-based answers. Get a free key from Google AI Studio.'}
              </p>
            </div>

            {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={onClose}
                className="text-xs font-medium border border-gray-300 rounded-md px-3 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void submit()}
                disabled={saving || saved}
                className="inline-flex items-center gap-1.5 text-xs font-medium bg-sky-600 text-white rounded-md px-4 py-2 hover:bg-sky-700 disabled:opacity-60 transition-colors"
              >
                {saved ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </>
                ) : saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" /> Save settings
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
      />
    </label>
  );
}
