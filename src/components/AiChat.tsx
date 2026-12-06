import { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import type { ChatMessage } from '@/lib/types';

interface Props {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  sending: boolean;
  contextInvoice?: string | null;
}

export default function AiChat({ messages, onSend, sending, contextInvoice }: Props) {
  const [draft, setDraft] = useState('');

  const send = () => {
    const text = draft.trim();
    if (!text || sending) return;
    onSend(text);
    setDraft('');
  };

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="px-4 py-2 border-b border-gray-200 flex items-center gap-2 bg-gray-50/80">
        <Bot className="h-4 w-4 text-sky-600" />
        <span className="text-xs font-semibold text-gray-800">Ask AI Anything</span>
        {contextInvoice && <span className="text-[11px] text-gray-400">· context: {contextInvoice}</span>}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[120px]">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-sky-600 text-white rounded-br-sm'
                  : 'bg-gray-100 text-gray-800 rounded-bl-sm'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-xl px-3 py-2 text-xs text-gray-400">
              <span className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 bg-gray-400 rounded-full animate-bounce" />
                <span className="h-1.5 w-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                <span className="h-1.5 w-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-200">
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="e.g. What duplicates did you find?"
            className="flex-1 text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
          />
          <button
            onClick={send}
            disabled={sending || draft.trim() === ''}
            className="bg-sky-600 text-white rounded-lg px-3 py-2 disabled:opacity-40 hover:bg-sky-700 transition-colors"
            aria-label="Send message"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
