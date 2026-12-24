import React, { useRef, useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { buildFallbackAssistantReply } from '../lib/fallbackAssistant';
import { t } from '../lib/i18n';
import { Language, Product } from '../lib/types';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface Props {
  lang: Language;
  products: Product[];
  onClose: () => void;
}

export const AssistantDrawer: React.FC<Props> = ({ lang, products, onClose }) => {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: t(
        lang,
        'আসসালামু আলাইকুম! আমি E-commerce Madaripur শপিং অ্যাসিস্ট্যান্ট। পণ্য, দাম, ডেলিভারি চার্জ বা পেমেন্ট নিয়ে যেকোনো প্রশ্ন করুন।',
        'Hello! I am the E-commerce Madaripur shopping assistant. Ask me about products, prices, Upazila delivery fees, or payment methods.'
      ),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const compactCatalog = products
        .filter((p) => p.status === 'approved')
        .slice(0, 15)
        .map((p) => ({
          name: p.name,
          nameBn: p.nameBn,
          price: p.price,
          category: p.category,
          shopName: p.shopName,
          stock: p.stock,
        }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ message: text, lang, catalog: compactCatalog }),
      });
      const raw = await res.text();
      let parsed: { reply?: string } | null = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }

      if (res.ok && parsed?.reply) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: parsed.reply! },
        ]);
      } else {
        throw new Error('Fallback triggered');
      }
    } catch {
      const fallback = buildFallbackAssistantReply(text, lang, products);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: fallback },
      ]);
    } finally {
      clearTimeout(timer);
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  };

  const quickChips =
    lang === 'bn'
      ? ['ডেলিভারি চার্জ কত?', 'জামদানি শাড়ি দেখাও', 'খেজুর গুড় আছে?', 'পেমেন্ট কিভাবে করব?']
      : ['Delivery fees?', 'Show Jamdani sarees', 'Pure honey & gur', 'Payment methods'];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Bot className="h-5 w-5 text-[#F85606]" />
            <span>{t(lang, 'শপিং অ্যাসিস্ট্যান্ট', 'Shopping Assistant')}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#EFF0F5]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-line shadow-sm ${
                  m.role === 'user'
                    ? 'bg-[#F85606] text-white'
                    : 'bg-white text-[#0F172A] border border-slate-200'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-500">
                {t(lang, 'উত্তর লেখা হচ্ছে...', 'Typing...')}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="p-3 bg-white border-t border-slate-200 space-y-2 pb-safe">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="shrink-0 text-xs font-semibold bg-slate-100 hover:bg-orange-50 hover:text-[#F85606] text-slate-700 px-2.5 py-1.5 rounded-lg transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(lang, 'আপনার প্রশ্ন লিখুন...', 'Ask anything about products...')}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:bg-slate-300 text-white px-3.5 py-2 flex items-center justify-center shrink-0"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
