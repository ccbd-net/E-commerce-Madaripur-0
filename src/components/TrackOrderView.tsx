import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { ORDER_STEPS, UPAZILA_MAP } from '../lib/constants';
import { formatBDT, formatTimestamp, STATUS_LABELS, t } from '../lib/i18n';
import { Language, Order } from '../lib/types';

interface Props {
  lang: Language;
  orders: Order[];
  onOpenMemo: (order: Order) => void;
  isSignedIn: boolean;
  onSignIn: () => void;
}

export const TrackOrderView: React.FC<Props> = ({
  lang,
  orders,
  onOpenMemo,
  isSignedIn,
  onSignIn,
}) => {
  const [query, setQuery] = useState('');

  const filtered = query.trim()
    ? orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(query.trim().toLowerCase()) ||
          o.customerPhone.includes(query.trim())
      )
    : orders;

  const stepIcon = (step: string) => {
    switch (step) {
      case 'pending':
        return <Clock className="h-4 w-4" />;
      case 'confirmed':
        return <CheckCircle2 className="h-4 w-4" />;
      case 'packed':
        return <Package className="h-4 w-4" />;
      case 'shipped':
        return <Truck className="h-4 w-4" />;
      default:
        return <CheckCircle2 className="h-4 w-4" />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5 space-y-5 pb-24 md:pb-12">
      <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <h1 className="text-lg sm:text-xl font-bold text-[#0F172A]">
          {t(lang, 'অর্ডার ট্র্যাক করুন', 'Track Your Order')}
        </h1>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, 'অর্ডার নম্বর বা ফোন নম্বর লিখুন...', 'Enter Order # or phone number...')}
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
          </div>
        </div>
        {!isSignedIn && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-orange-50 border border-orange-200 px-3 py-2 text-xs text-slate-700">
            <span>
              {t(lang, 'আপনার সব অর্ডার দেখতে Google দিয়ে লগইন করুন।', 'Sign in with Google to view your live order history.')}
            </span>
            <button
              type="button"
              onClick={onSignIn}
              className="font-bold text-[#F85606] hover:underline"
            >
              {t(lang, 'লগইন করুন', 'Sign in')}
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl p-10 text-center shadow-sm">
          <Package className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">
            {t(lang, 'কোনো অর্ডার পাওয়া যায়নি।', 'No orders found.')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const activeIdx = ORDER_STEPS.indexOf(order.status);
            const st = STATUS_LABELS[order.status] || STATUS_LABELS.pending;
            const upz = UPAZILA_MAP[order.upazila];

            return (
              <div key={order.id} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4 border border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-[#0F172A]">#{order.orderNumber}</span>
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${st.color}`}>
                        {lang === 'bn' ? st.bn : st.en}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatTimestamp(order.createdAt)} · {upz ? (lang === 'bn' ? upz.nameBn : upz.nameEn) : order.upazila} · <span className="uppercase">{order.paymentMethod}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-extrabold text-[#F85606] tabular-nums">
                      {formatBDT(order.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenMemo(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {t(lang, 'ক্যাশ মেমো', 'Cash Memo')}
                    </button>
                  </div>
                </div>

                {/* Vertical timeline on mobile, Horizontal on desktop */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-0 relative">
                  {ORDER_STEPS.map((step, i) => {
                    const done = order.status !== 'cancelled' && activeIdx >= i;
                    const label = STATUS_LABELS[step];
                    return (
                      <div key={step} className="flex md:flex-col items-center gap-3 md:gap-1.5 flex-1 relative">
                        <div
                          className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 z-10 border-2 ${
                            done
                              ? 'bg-[#F85606] border-[#F85606] text-white'
                              : 'bg-white border-slate-300 text-slate-400'
                          }`}
                        >
                          {stepIcon(step)}
                        </div>
                        <span className={`text-xs font-semibold md:text-center ${done ? 'text-[#0F172A]' : 'text-slate-400'}`}>
                          {lang === 'bn' ? label.bn : label.en}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Items summary */}
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  {order.items.map((item, idx) => (
                    <span key={`${item.productId}-${idx}`}>
                      {lang === 'bn' ? item.nameBn || item.name : item.name} × {item.quantity} ({item.shopName})
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
