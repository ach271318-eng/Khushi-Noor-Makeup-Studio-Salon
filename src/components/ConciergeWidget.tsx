import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export function ConciergeWidget() {
  const { settings, services, language, t } = useStudio();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Welcome to Khushi Noor Makeup Studio & Salon in Multan. Ask about our services, location, or how to request an appointment.',
    },
  ]);

  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const salonContext = {
        studioName: settings.studioName,
        address: `${settings.address} (Plus Code ${settings.plusCode})`,
        whatsappBooking: settings.whatsappNumber,
        hairConsultation: settings.hairConsultNumber,
        instagram: settings.instagramUrl,
        hours: settings.hours,
        googleRating: `${settings.googleRating} from ${settings.googleReviewCount} reviews (${settings.googleRatingPeriod})`,
        services: services.map((s) => ({
          title: s.title,
          category: s.category,
          description: s.description,
          priceLabel: s.priceLabel,
          duration: s.duration,
        })),
      };

      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          salonContext,
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            data.reply ||
            data.error ||
            `Please message us on WhatsApp at ${settings.whatsappNumber}.`,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `We could not reach the studio assistant right now. Please message us on WhatsApp at ${settings.whatsappNumber}.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-4 end-4 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label={t('conciergeTitle')}
          className="w-[min(92vw,360px)] bg-[#FBF4F1] border border-[#4A1F33]/20 shadow-xl rounded-xl overflow-hidden flex flex-col max-h-[75vh]"
        >
          <div className="bg-[#4A1F33] text-[#FBF4F1] px-4 py-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-medium leading-tight">
                {t('conciergeTitle')}
              </h2>
              <p className="text-[11px] text-[#FBF4F1]/75">
                {settings.studioName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close studio concierge"
              className="p-1.5 rounded-lg hover:bg-white/10 btn-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#4A1F33] text-[#FBF4F1] ms-6'
                    : 'bg-[#F3E7E1] text-[#22181C] me-6'
                }`}
              >
                {msg.text}
              </div>
            ))}
            {loading && (
              <div className="bg-[#F3E7E1] text-[#5B4A51] p-3 rounded-lg me-6 text-xs">
                Checking studio details...
              </div>
            )}
          </div>

          <div className="px-4 py-2 border-t border-[#4A1F33]/10 bg-[#FBF4F1] flex items-center justify-between text-xs">
            <span className="text-[#5B4A51]">Direct booking line</span>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4A1F33] font-semibold underline underline-offset-2"
            >
              {settings.whatsappNumber}
            </a>
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-[#4A1F33]/10 flex items-center gap-2 bg-white"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('conciergePlaceholder')}
              maxLength={400}
              className="flex-1 text-sm bg-transparent px-2 py-1.5 text-[#22181C] placeholder:text-[#5B4A51]/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="p-2.5 rounded-lg bg-[#4A1F33] text-[#FBF4F1] disabled:opacity-40 btn-press"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 bg-[#4A1F33] text-[#FBF4F1] px-4 py-3 rounded-full shadow-lg border border-[#A8854E]/40 text-sm font-medium hover:bg-[#351424] btn-press"
        >
          <MessageSquare className="w-4 h-4 text-[#A8854E]" aria-hidden="true" />
          <span className="whitespace-nowrap">{t('conciergeTitle')}</span>
        </button>
      )}
    </div>
  );
}
