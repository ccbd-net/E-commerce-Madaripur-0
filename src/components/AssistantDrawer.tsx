import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Building2,
  MessageCircle,
  Phone,
  Send,
  Store,
  X,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getProductImages,
  getShopTier,
} from '../lib/constants';
import {
  buildFallbackAssistantReply,
  findCustomFaqMatch,
  isAdminInfoQuery,
} from '../lib/fallbackAssistant';
import { formatBDT, getTelUrl, getWhatsAppUrl, t } from '../lib/i18n';
import { Language, PlatformSettings, Product, Shop } from '../lib/types';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  productCard?: {
    product: Product;
    shop?: Shop;
    soldCount: number;
  };
  adminCard?: boolean;
}

interface Props {
  lang: Language;
  products: Product[];
  shops?: Shop[];
  platformSettings?: PlatformSettings;
  soldCountByProduct?: Record<string, number>;
  focusedProduct?: Product | null;
  onClearFocusedProduct?: () => void;
  onOpenShop?: (shop: Shop) => void;
  onClose: () => void;
}

export const AssistantDrawer: React.FC<Props> = ({
  lang,
  products,
  shops = [],
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  soldCountByProduct = {},
  focusedProduct = null,
  onClearFocusedProduct,
  onOpenShop,
  onClose,
}) => {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: t(
        lang,
        `আসসালামু আলাইকুম! আমি ${platformSettings.businessName || 'Madaripur-E-Commerce'} শপিং অ্যাসিস্ট্যান্ট। যেকোনো পণ্য, দাম, স্টক, সেলারের সাথে যোগাযোগ বা অ্যাডমিন তথ্য জানতে প্রশ্ন করুন।`,
        `Hello! I am the ${platformSettings.businessName || 'Madaripur-E-Commerce'} shopping assistant. Ask about products, prices, stock, seller contact, or admin info.`
      ),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const lastFocusedIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  // Auto-inject rich product info card when opened from a product card / modal
  useEffect(() => {
    if (!focusedProduct || lastFocusedIdRef.current === focusedProduct.id) return;
    lastFocusedIdRef.current = focusedProduct.id;
    const pShop = shops.find((s) => s.id === focusedProduct.shopId);
    const sold = Math.max(
      0,
      Number(focusedProduct.soldCount || 0) + Number(soldCountByProduct[focusedProduct.id] || 0)
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `prod-user-${Date.now()}`,
        role: 'user',
        text:
          lang === 'bn'
            ? `"${focusedProduct.nameBn || focusedProduct.name}" পণ্যের বিস্তারিত ও সেলারের তথ্য দিন।`
            : `Show full details & seller contact for "${focusedProduct.name}".`,
      },
      {
        id: `prod-card-${Date.now() + 1}`,
        role: 'assistant',
        productCard: {
          product: focusedProduct,
          shop: pShop,
          soldCount: sold,
        },
      },
    ]);
    scrollToBottom();
    onClearFocusedProduct?.();
  }, [focusedProduct, shops, soldCountByProduct, lang, onClearFocusedProduct]);

  const showAdminInfoCard = () => {
    setMessages((prev) => [
      ...prev,
      {
        id: `u-admin-${Date.now()}`,
        role: 'user',
        text: t(lang, 'অ্যাডমিন ইনফরমেশন', 'Admin Information'),
      },
      {
        id: `a-admin-${Date.now() + 1}`,
        role: 'assistant',
        adminCard: true,
      },
    ]);
    scrollToBottom();
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setInput('');

    // Check Admin Info card intent
    if (isAdminInfoQuery(text)) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text },
        { id: `a-admin-${Date.now() + 1}`, role: 'assistant', adminCard: true },
      ]);
      scrollToBottom();
      return;
    }

    // Check Admin-configured Custom Q&A FIRST
    const customAnswer = findCustomFaqMatch(text, platformSettings);
    if (customAnswer) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text },
        { id: `a-faq-${Date.now() + 1}`, role: 'assistant', text: customAnswer },
      ]);
      scrollToBottom();
      return;
    }

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
    setLoading(true);
    scrollToBottom();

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
          sold: Number(p.soldCount || 0) + Number(soldCountByProduct[p.id] || 0),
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
      const fallback = buildFallbackAssistantReply(text, lang, products, {
        platformSettings,
        shops,
        soldCountByProduct,
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: fallback },
      ]);
    } finally {
      clearTimeout(timer);
      setLoading(false);
      scrollToBottom();
    }
  };

  const faqChips = (platformSettings.customFaqs || []).slice(0, 3).map((f) => f.question);
  const defaultChips =
    lang === 'bn'
      ? ['ডেলিভারি চার্জ কত?', 'পেমেন্ট কিভাবে করব?', 'জামদানি শাড়ি দেখাও']
      : ['Delivery fees?', 'Payment methods', 'Show Jamdani sarees'];
  const quickChips = [...faqChips, ...defaultChips];

  const bizName = platformSettings.businessName || 'Madaripur-E-Commerce';
  const ownerName = platformSettings.ownerName || 'Super Admin';
  const supportPhone = platformSettings.supportPhone || platformSettings.whatsappNumber || '';
  const waAdminUrl = platformSettings.whatsappNumber
    ? getWhatsAppUrl(
        platformSettings.whatsappNumber,
        lang === 'bn'
          ? `আসসালামু আলাইকুম, ${bizName} সম্পর্কে জানতে চাই।`
          : `Hello, I have a question about ${bizName}.`
      )
    : '';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Bot className="h-5 w-5 text-[#F85606]" />
            <span>{t(lang, 'শপিং অ্যাসিস্ট্যান্ট', 'Shopping Assistant')}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#EFF0F5]">
          {messages.map((m) => {
            if (m.adminCard) {
              const telHref = supportPhone ? getTelUrl(supportPhone) : '';
              return (
                <div key={m.id} className="flex justify-start">
                  <div className="w-full max-w-[92%] rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
                    <div className="bg-[#0F172A] text-white px-3.5 py-2.5 flex items-center gap-2.5">
                      <img
                        src="/brand-logo.png"
                        alt={bizName}
                        className="h-9 w-9 rounded-lg object-cover bg-white shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{bizName}</p>
                        <p className="text-[10px] text-white/75">
                          {t(lang, 'অ্যাডমিন ও প্রতিষ্ঠানের তথ্য', 'Admin & Business Info')}
                        </p>
                      </div>
                    </div>
                    <div className="p-3.5 space-y-2 text-xs text-slate-700">
                      <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                        <span className="font-bold text-slate-500">
                          {t(lang, 'অ্যাডমিন:', 'Owner:')}
                        </span>
                        <span className="font-semibold text-[#0F172A]">{ownerName}</span>

                        {supportPhone && (
                          <>
                            <span className="font-bold text-slate-500">
                              {t(lang, 'মোবাইল:', 'Mobile:')}
                            </span>
                            <span className="font-semibold tabular-nums">{supportPhone}</span>
                          </>
                        )}

                        {platformSettings.whatsappNumber && (
                          <>
                            <span className="font-bold text-slate-500">WhatsApp:</span>
                            <span className="font-semibold tabular-nums">
                              {platformSettings.whatsappNumber}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 text-[11px] space-y-0.5">
                        <p className="font-bold text-slate-600 mb-1">
                          {t(lang, 'পেমেন্ট নাম্বারসমূহ', 'Payment Numbers')}
                        </p>
                        <p>
                          <strong>bKash:</strong> {platformSettings.bkashNumber}
                        </p>
                        <p>
                          <strong>Nagad:</strong> {platformSettings.nagadNumber}
                        </p>
                        <p>
                          <strong>Rocket:</strong> {platformSettings.rocketNumber}
                        </p>
                      </div>

                      <div className="flex gap-2 pt-1">
                        {telHref && (
                          <a
                            href={telHref}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2 text-xs font-bold"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            {t(lang, 'কল করুন', 'Call')}
                          </a>
                        )}
                        {waAdminUrl && (
                          <a
                            href={waAdminUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-bold"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            if (m.productCard) {
              const { product, shop, soldCount } = m.productCard;
              const thumb = getProductImages(product)[0] || '';
              const tier = getShopTier(shop, platformSettings);
              const sellerPhone = shop?.phone || '';
              const sellerWa = shop?.whatsapp || shop?.phone || '';
              const telHref = sellerPhone ? getTelUrl(sellerPhone) : '';
              const waUrl = sellerWa
                ? getWhatsAppUrl(
                    sellerWa,
                    lang === 'bn'
                      ? `আসসালামু আলাইকুম, "${product.nameBn || product.name}" (${formatBDT(product.price)}) সম্পর্কে জানতে চাই।`
                      : `Hello, I want details about "${product.name}" (${formatBDT(product.price)}).`
                  )
                : '';

              return (
                <div key={m.id} className="flex justify-start">
                  <div className="w-full max-w-[92%] rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
                    {thumb && (
                      <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                        <img
                          src={thumb}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-3.5 space-y-2.5 text-xs">
                      <div>
                        <h4 className="text-sm font-bold text-[#0F172A] leading-snug">
                          {lang === 'bn' ? product.nameBn || product.name : product.name}
                        </h4>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-base font-extrabold text-[#F85606] tabular-nums">
                            {formatBDT(product.price)}
                          </span>
                          {product.originalPrice && product.originalPrice > product.price && (
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              {formatBDT(product.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 border border-slate-200 p-2 text-center tabular-nums">
                        <div>
                          <p className="text-[10px] text-slate-500">
                            {t(lang, 'এখন স্টকে আছে', 'Available Stock')}
                          </p>
                          <p className="text-sm font-extrabold text-emerald-700">{product.stock}</p>
                        </div>
                        <div className="border-l border-slate-200">
                          <p className="text-[10px] text-slate-500">
                            {t(lang, 'বিক্রি হয়েছে', 'Total Sold')}
                          </p>
                          <p className="text-sm font-extrabold text-[#0F172A]">{soldCount}</p>
                        </div>
                      </div>

                      {product.description && (
                        <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                          {product.description}
                        </p>
                      )}

                      <div className="rounded-lg bg-orange-50/70 border border-orange-100 p-2.5 space-y-1">
                        <div className="flex items-center gap-1.5">
                          {tier && (
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: tier.color }}
                              title={lang === 'bn' ? tier.nameBn : tier.nameEn}
                            />
                          )}
                          <p className="font-bold text-[#0F172A]">{product.shopName}</p>
                        </div>
                        {sellerPhone && (
                          <p className="text-[11px] text-slate-700 tabular-nums">
                            {t(lang, 'সেলার মোবাইল:', 'Seller Phone:')} <strong>{sellerPhone}</strong>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {telHref && (
                          <a
                            href={telHref}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2 px-2 text-[11px] font-bold"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            {t(lang, 'কল', 'Call')}
                          </a>
                        )}
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-2 text-[11px] font-bold"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        )}
                        {shop && onOpenShop && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenShop(shop);
                            }}
                            className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white hover:border-[#F85606] hover:text-[#F85606] py-2 text-[11px] font-bold text-slate-700"
                          >
                            <Store className="h-3.5 w-3.5" />
                            {t(lang, 'সেলারের স্টোর ভিজিট করুন', 'Visit Seller Shop')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            return (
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
            );
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-500">
                {t(lang, 'উত্তর লেখা হচ্ছে...', 'Typing...')}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Footer / Quick Chips / Input */}
        <div className="p-3 bg-white border-t border-slate-200 space-y-2 pb-safe">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={showAdminInfoCard}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-bold bg-[#0F172A] text-white px-2.5 py-1.5 rounded-lg hover:bg-[#F85606] transition-colors"
            >
              <Building2 className="h-3.5 w-3.5" />
              {t(lang, 'অ্যাডমিন ইনফরমেশন', 'Admin Info')}
            </button>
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
