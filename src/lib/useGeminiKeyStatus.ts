import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

export interface GeminiKeyStatus {
  configured: boolean;
  checked: boolean;
}

export function useGeminiKeyStatus(): GeminiKeyStatus & { recheck: () => void } {
  const [configured, setConfigured] = useState(false);
  const [checked, setChecked] = useState(false);

  const recheck = useCallback(() => {
    supabase
      .rpc('gemini_key_status')
      .then(({ data, error }) => {
        if (!error) setConfigured(data === true);
        setChecked(true);
      });
  }, []);

  useEffect(() => {
    recheck();
  }, [recheck]);

  return { configured, checked, recheck };
}
