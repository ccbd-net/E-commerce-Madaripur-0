import { Language, OrderStatus } from './types';

export const STATUS_LABELS: Record<OrderStatus, { bn: string; en: string; color: string }> = {
  pending: { bn: 'অপেক্ষমাণ', en: 'Pending', color: 'text-amber-700 bg-amber-50 border-amber-200' },
  confirmed: { bn: 'নিশ্চিত', en: 'Confirmed', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  packed: { bn: 'প্যাক করা হয়েছে', en: 'Packed', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  shipped: { bn: 'ডেলিভারির পথে', en: 'Shipped', color: 'text-orange-700 bg-orange-50 border-orange-200' },
  delivered: { bn: 'ডেলিভারি সম্পন্ন', en: 'Delivered', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled', color: 'text-rose-700 bg-rose-50 border-rose-200' },
};

export function t(lang: Language, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
}

export function formatBDT(amount: number): string {
  return `৳${Math.round(amount || 0).toLocaleString('en-US')}`;
}

export function getGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = Number((value as { seconds: number }).seconds);
    return new Date(secs * 1000).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return '—';
}
