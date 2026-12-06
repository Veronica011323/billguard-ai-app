import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import type { CompanySettings } from './types';

const SETTINGS_ID = 'app-settings';

const EMPTY: CompanySettings = {
  company_name: '',
  gstin: null,
  address: null,
  email: null,
  phone: null,
};

export function useCompanySettings() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('company_settings')
      .select('company_name, gstin, address, email, phone')
      .eq('id', SETTINGS_ID)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error) setSettings(data ?? EMPTY);
        setLoading(false);
      });
  }, []);

  const save = useCallback(async (next: CompanySettings, geminiKey?: string | null) => {
    const payload: Record<string, unknown> = {
      id: SETTINGS_ID,
      ...next,
      updated_at: new Date().toISOString(),
    };
    if (geminiKey != null && geminiKey.trim() !== '') {
      payload.gemini_api_key = geminiKey.trim();
    }
    const { error: err } = await supabase.from('company_settings').upsert(payload);
    if (err) throw new Error(err.message);
    setSettings(next);
  }, []);

  return { settings, loading, save };
}
