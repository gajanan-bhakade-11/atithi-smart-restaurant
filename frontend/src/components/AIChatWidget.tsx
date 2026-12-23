'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiRequest } from '@/lib/api';

interface ChatMsg {
  role: 'user' | 'model';
  text: string;
}

const QUICK_PROMPTS = [
  'What are the popular dishes?',
  'Show vegetarian options',
  'What offers are active?',
  'Where is Atithi located & opening hours?',
  'How can I make a reservation?',
];

export function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'GEMINI_LIVE' | 'GROUNDED_FALLBACK' | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'model',
      text: 'Namaste! I am the Atithi Dining Assistant. Ask me about live menu availability, dish prices in INR, vegetarian choices, active offers, opening hours, or reservations.',
    },
  ]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        mode: 'GEMINI_LIVE' | 'GROUNDED_FALLBACK';
        groundedItemCount: number;
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6),
        }),
      });
      setMode(res.mode);
      setMessages((prev) => [...prev, { role: 'model', text: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text:
            err instanceof Error
              ? err.message
              : 'Sorry, I could not reach the restaurant assistant right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="mb-3 flex h-[470px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-burgundy-800/20 bg-cream-50 shadow-2xl"
          >
            <div className="flex items-center justify-between bg-burgundy-900 px-4 py-3 text-cream-50">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-gold-400" />
                <div>
                  <div className="text-sm font-semibold">Atithi AI Concierge</div>
                  <div className="text-[10px] text-gold-400">
                    {mode === 'GEMINI_LIVE'
                      ? 'Gemini Live · Grounded in Live Menu DB'
                      : 'Grounded in Live Menu & Restaurant DB'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 hover:bg-burgundy-800"
                aria-label="Close AI Assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-burgundy-800 text-cream-50 rounded-br-xs'
                        : 'border border-burgundy-800/10 bg-white text-ink-900 rounded-bl-xs'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="text-xs italic text-ink-500">Checking live menu & timings...</div>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto border-t border-burgundy-800/10 bg-cream-100 px-3 py-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="shrink-0 rounded-full border border-burgundy-800/20 bg-white px-2.5 py-1 text-[11px] font-medium text-burgundy-900 hover:bg-burgundy-800 hover:text-cream-50 transition"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-burgundy-800/10 bg-white p-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about dishes, INR prices, hours..."
                className="flex-1 rounded-full border border-burgundy-800/15 bg-cream-50 px-3.5 py-2 text-xs focus:border-burgundy-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-burgundy-800 text-cream-50 hover:bg-burgundy-900 disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full bg-burgundy-900 px-4 py-3 text-sm font-semibold text-cream-50 shadow-lg ring-1 ring-gold-500/40 transition hover:bg-burgundy-800"
      >
        <MessageCircle className="h-4 w-4 text-gold-400" />
        <span>Ask Atithi AI</span>
      </button>
    </div>
  );
}
