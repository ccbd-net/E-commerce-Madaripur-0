import { UPAZILAS } from './constants';
import { formatBDT } from './i18n';
import { Language, Product } from './types';

export function buildFallbackAssistantReply(
  query: string,
  lang: Language,
  catalog: Product[]
): string {
  const q = query.toLowerCase().trim();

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
      ? 'আপনি ক্যাশ অন ডেলিভারি (COD), বিকাশ, নগদ অথবা রকেটের মাধ্যমে পেমেন্ট করতে পারবেন। ডিজিটাল পেমেন্টের ক্ষেত্রে চেকআউটে আপনার TrxID প্রদান করুন।'
      : 'You can pay via Cash on Delivery (COD), bKash, Nagad, or Rocket. For digital payments, simply enter your TrxID during checkout.';
  }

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
    .map((p) =>
      lang === 'bn'
        ? `• ${p.nameBn || p.name} — ${formatBDT(p.price)} (${p.shopName}, স্টক: ${p.stock})`
        : `• ${p.name} — ${formatBDT(p.price)} (${p.shopName}, stock: ${p.stock})`
    )
    .join('\n');

  if (matches.length > 0) {
    return lang === 'bn'
      ? `আপনার জন্য লাইভ ক্যাটালগ থেকে সেরা কিছু পণ্য:\n${list}`
      : `Top matching items from our live catalog:\n${list}`;
  }

  return lang === 'bn'
    ? `আমি মাদারীপুর মার্কেটপ্লেসের শপিং অ্যাসিস্ট্যান্ট। জনপ্রিয় কিছু পণ্য:\n${list}\n\nআপনি ডেলিভারি চার্জ, পেমেন্ট বা পণ্যের নাম লিখেও জিজ্ঞাসা করতে পারেন।`
    : `Here are popular items available right now:\n${list}\n\nYou can also ask about delivery charges, payment methods, or specific items.`;
}
