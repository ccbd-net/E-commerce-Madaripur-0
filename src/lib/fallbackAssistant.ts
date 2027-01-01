import { DEFAULT_PLATFORM_SETTINGS, UPAZILAS } from './constants';
import { formatBDT } from './i18n';
import { Language, PlatformSettings, Product, Shop } from './types';

function normalize(s: string): string {
  return s.toLowerCase().trim();
}

export function findCustomFaqMatch(
  query: string,
  settings?: PlatformSettings
): string | null {
  const faqs = settings?.customFaqs || [];
  if (faqs.length === 0) return null;
  const q = normalize(query);
  if (!q) return null;

  // 1) Exact / substring match on question
  for (const faq of faqs) {
    const fq = normalize(faq.question);
    if (fq && (q === fq || q.includes(fq) || fq.includes(q))) {
      return faq.answer;
    }
  }

  // 2) Keyword match (comma-separated)
  const qWords = q.split(/\s+/).filter((w) => w.length >= 2);
  let bestScore = 0;
  let bestAnswer: string | null = null;
  for (const faq of faqs) {
    const kws = (faq.keywords || '')
      .split(',')
      .map(normalize)
      .filter(Boolean);
    const faqWords = normalize(faq.question)
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    let score = 0;
    for (const kw of kws) {
      if (q.includes(kw)) score += 3;
    }
    for (const w of faqWords) {
      if (qWords.includes(w)) score += 1;
    }
    if (score > bestScore && score >= 2) {
      bestScore = score;
      bestAnswer = faq.answer;
    }
  }
  return bestAnswer;
}

export function isAdminInfoQuery(query: string): boolean {
  const q = normalize(query);
  return (
    q.includes('admin') ||
    q.includes('owner') ||
    q.includes('contact') ||
    q.includes('support') ||
    q.includes('helpline') ||
    q.includes('অ্যাডমিন') ||
    q.includes('এডমিন') ||
    q.includes('মালিক') ||
    q.includes('প্রতিষ্ঠান') ||
    q.includes('যোগাযোগ') ||
    q.includes('হোয়াটসঅ্যাপ') ||
    q.includes('হোয়াটসএ্যাপ') ||
    q.includes('whatsapp') ||
    q.includes('ফোন') ||
    q.includes('মোবাইল নাম্বার')
  );
}

export function buildFallbackAssistantReply(
  query: string,
  lang: Language,
  catalog: Product[],
  options?: {
    platformSettings?: PlatformSettings;
    shops?: Shop[];
    soldCountByProduct?: Record<string, number>;
  }
): string {
  const q = normalize(query);
  const settings = options?.platformSettings || DEFAULT_PLATFORM_SETTINGS;
  const shops = options?.shops || [];
  const soldMap = options?.soldCountByProduct || {};

  // 1) Admin-managed custom FAQs take highest priority!
  const faqAnswer = findCustomFaqMatch(query, settings);
  if (faqAnswer) {
    return faqAnswer;
  }

  // 2) Admin / Business Information query
  if (isAdminInfoQuery(query)) {
    const biz = settings.businessName || 'Madaripur-E-Commerce';
    const owner = settings.ownerName || 'Super Admin';
    const phone = settings.supportPhone || settings.whatsappNumber || '01700-000000';
    const wa = settings.whatsappNumber || phone;
    return lang === 'bn'
      ? `প্রতিষ্ঠান: ${biz}\nঅ্যাডমিন/মালিক: ${owner}\nমোবাইল: ${phone}\nWhatsApp: ${wa}\n\nপেমেন্ট নাম্বার:\n• বিকাশ: ${settings.bkashNumber}\n• নগদ: ${settings.nagadNumber}\n• রকেট: ${settings.rocketNumber}`
      : `Business: ${biz}\nOwner/Admin: ${owner}\nMobile: ${phone}\nWhatsApp: ${wa}\n\nPayment Numbers:\n• bKash: ${settings.bkashNumber}\n• Nagad: ${settings.nagadNumber}\n• Rocket: ${settings.rocketNumber}`;
  }

  // 3) Delivery fee query
  if (
    q.includes('delivery') ||
    q.includes('charge') ||
    q.includes('fee') ||
    q.includes('ডেলিভারি') ||
    q.includes('চার্জ') ||
    q.includes('ভাড়া')
  ) {
    const rates = UPAZILAS.map((u) =>
      lang === 'bn' ? `${u.nameBn}: ${formatBDT(u.fee)}` : `${u.nameEn}: ${formatBDT(u.fee)}`
    ).join(' · ');
    return lang === 'bn'
      ? `আমাদের মাদারীপুরের ৫টি উপজেলায় ডেলিভারি চার্জ:\n${rates}\n\nপেমেন্ট: ক্যাশ অন ডেলিভারি, বিকাশ, নগদ ও রকেট।`
      : `Delivery charges across all 5 Madaripur Upazilas:\n${rates}\n\nPayments accepted: COD, bKash, Nagad, and Rocket.`;
  }

  // 4) Payment query
  if (
    q.includes('payment') ||
    q.includes('bkash') ||
    q.includes('nagad') ||
    q.includes('rocket') ||
    q.includes('cod') ||
    q.includes('বিকাশ') ||
    q.includes('নগদ') ||
    q.includes('রকেট') ||
    q.includes('পেমেন্ট')
  ) {
    return lang === 'bn'
      ? `আপনি ক্যাশ অন ডেলিভারি (COD), বিকাশ, নগদ অথবা রকেটের মাধ্যমে পেমেন্ট করতে পারবেন।\n• বিকাশ: ${settings.bkashNumber}\n• নগদ: ${settings.nagadNumber}\n• রকেট: ${settings.rocketNumber}\nডিজিটাল পেমেন্টে চেকআউটে TrxID দিন।`
      : `You can pay via COD, bKash, Nagad, or Rocket:\n• bKash: ${settings.bkashNumber}\n• Nagad: ${settings.nagadNumber}\n• Rocket: ${settings.rocketNumber}\nEnter your TrxID during checkout.`;
  }

  // 5) Live catalog search with stock, calculated sold count, and seller phone
  const approved = catalog.filter((p) => p.status === 'approved');
  const words = q.split(/\s+/).filter((w) => w.length >= 2);
  const matches = approved.filter((p) => {
    const hay = `${p.name} ${p.nameBn || ''} ${p.category} ${p.shopName} ${p.description || ''}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });

  const picks = (matches.length > 0 ? matches : approved).slice(0, 3);
  if (picks.length === 0) {
    return lang === 'bn'
      ? 'এই মুহূর্তে কোনো পণ্য পাওয়া যায়নি। দয়া করে অন্য নাম দিয়ে খুঁজুন।'
      : 'No matching products found right now. Please try another keyword.';
  }

  const list = picks
    .map((p) => {
      const shop = shops.find((s) => s.id === p.shopId);
      const sold = Math.max(0, Number(p.soldCount || 0) + Number(soldMap[p.id] || 0));
      const phoneStr = shop?.phone ? ` | 📞 ${shop.phone}` : '';
      return lang === 'bn'
        ? `• ${p.nameBn || p.name} — ${formatBDT(p.price)}\n  দোকান: ${p.shopName}${phoneStr} | স্টক: ${p.stock} | বিক্রি: ${sold}`
        : `• ${p.name} — ${formatBDT(p.price)}\n  Shop: ${p.shopName}${phoneStr} | Stock: ${p.stock} | Sold: ${sold}`;
    })
    .join('\n');

  if (matches.length > 0) {
    return lang === 'bn'
      ? `আপনার জন্য লাইভ ক্যাটালগ থেকে সেরা কিছু পণ্য:\n${list}`
      : `Top matching items from our live catalog:\n${list}`;
  }

  return lang === 'bn'
    ? `আমি ${settings.businessName || 'Madaripur-E-Commerce'} শপিং অ্যাসিস্ট্যান্ট। জনপ্রিয় কিছু পণ্য:\n${list}\n\nআপনি ডেলিভারি চার্জ, অ্যাডমিন ইনফরমেশন বা পণ্যের নাম লিখেও জানতে পারেন।`
    : `Here are popular items available right now:\n${list}\n\nAsk about delivery fees, admin contact info, or specific items.`;
}
