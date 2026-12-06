import { supabase } from './supabaseClient';
import type { ChatMessage } from './types';

export interface GeminiChatResult {
  reply: string;
  source: 'gemini' | 'local';
}

export async function askGemini(
  message: string,
  history: ChatMessage[],
  ledgerContext: string,
): Promise<GeminiChatResult> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-chat`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        history: history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        context: ledgerContext,
      }),
    },
  );

  if (!response.ok) {
    let msg = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body && typeof body.error === 'string') msg = body.error;
    } catch {
      // keep generic message
    }
    throw new Error(msg);
  }

  const data = await response.json();
  if (!data || typeof data.reply !== 'string' || data.reply.trim() === '') {
    throw new Error('The AI returned an empty response.');
  }
  return { reply: data.reply.trim(), source: 'gemini' };
}
