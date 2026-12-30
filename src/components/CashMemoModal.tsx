import React from 'react';
import { Printer, X } from 'lucide-react';
import { UPAZILA_MAP } from '../lib/constants';
import { formatBDT, formatTimestamp, STATUS_LABELS, t } from '../lib/i18n';
import { Language, Order } from '../lib/types';

interface Props {
  lang: Language;
  order: Order;
  onClose: () => void;
}

export const CashMemoModal: React.FC<Props> = ({ lang, order, onClose }) => {
  const upz = UPAZILA_MAP[order.upazila];
  const st = STATUS_LABELS[order.status] || STATUS_LABELS.pending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
      <div
        id="printable-cash-memo"
        className="w-full max-w-xl bg-white rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 no-print">
          <h3 className="text-sm font-bold text-[#0F172A]">
            {t(lang, 'অর্ডার ক্যাশ মেমো / ইনভয়েস', 'Order Cash Memo / Invoice')}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" />
              {t(lang, 'প্রিন্ট / PDF', 'Print / PDF')}
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-5 text-sm">
          {/* Brand Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#F85606]">
            <div className="flex items-center gap-2.5">
              <img
                src="/brand-logo.png"
                alt="Madaripur-E-Commerce"
                className="h-11 w-11 rounded-xl object-cover shrink-0 border border-orange-200 bg-[#FC6902]"
              />
              <div>
                <h2 className="text-xl font-extrabold text-[#F85606] leading-tight">Madaripur-E-Commerce</h2>
                <p className="text-xs text-slate-600">মাদারীপুর অনলাইন মার্কেটপ্লেস · Madaripur, Bangladesh</p>
              </div>
            </div>
            <div className="text-left sm:text-right text-xs">
              <p className="font-mono font-bold text-[#0F172A] text-sm">#{order.orderNumber}</p>
              <p className="text-slate-500 mt-0.5">{formatTimestamp(order.createdAt)}</p>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded border text-[11px] font-bold ${st.color}`}>
                {lang === 'bn' ? st.bn : st.en}
              </span>
            </div>
          </div>

          {/* Customer Info */}
          <div className="grid sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
            <div className="space-y-1">
              <p className="font-bold text-[#0F172A]">{t(lang, 'গ্রাহকের তথ্য', 'Customer Details')}</p>
              <p className="font-semibold">{order.customerName}</p>
              <p className="text-slate-600">{order.customerPhone}</p>
              <p className="text-slate-600">{order.customerAddress}</p>
              <p className="text-slate-600">
                {upz ? (lang === 'bn' ? upz.nameBn : upz.nameEn) : order.upazila}
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-[#0F172A]">{t(lang, 'পেমেন্ট তথ্য', 'Payment Details')}</p>
              <p className="uppercase font-semibold">{order.paymentMethod}</p>
              {order.trxId && (
                <p className="font-mono text-slate-700">TrxID: {order.trxId}</p>
              )}
              {typeof order.customerLat === 'number' && typeof order.customerLng === 'number' && (
                <p className="font-mono text-slate-500 text-[11px]">
                  GPS: {order.customerLat.toFixed(5)}, {order.customerLng.toFixed(5)}
                </p>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600 text-left">
                  <th className="py-2 pr-2 font-bold">{t(lang, 'পণ্য ও সেলার', 'Item & Seller')}</th>
                  <th className="py-2 px-2 text-center font-bold">{t(lang, 'পরিমাণ', 'Qty')}</th>
                  <th className="py-2 px-2 text-right font-bold">{t(lang, 'দর', 'Unit')}</th>
                  <th className="py-2 pl-2 text-right font-bold">{t(lang, 'মোট', 'Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold text-[#0F172A]">
                        {lang === 'bn' ? item.nameBn || item.name : item.name}
                      </p>
                      <p className="text-[11px] text-slate-500">{item.shopName}</p>
                    </td>
                    <td className="py-2.5 px-2 text-center tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{formatBDT(item.price)}</td>
                    <td className="py-2.5 pl-2 text-right font-semibold tabular-nums">
                      {formatBDT(item.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary */}
          <div className="ml-auto max-w-[240px] space-y-1.5 text-xs pt-3 border-t border-slate-200 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'সাবটোটাল', 'Subtotal')}</span>
              <span>{formatBDT(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'ডেলিভারি ফি', 'Delivery Fee')}</span>
              <span>{formatBDT(order.deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-[#0F172A] pt-2 border-t border-slate-300">
              <span>{t(lang, 'সর্বমোট', 'Grand Total')}</span>
              <span className="text-[#F85606]">{formatBDT(order.total)}</span>
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-500 pt-4 border-t border-slate-100">
            {t(
              lang,
              'Madaripur-E-Commerce থেকে কেনাকাটার জন্য ধন্যবাদ! যেকোনো সহায়তার জন্য হেল্প সেকশনে যোগাযোগ করুন।',
              'Thank you for shopping with Madaripur-E-Commerce! Visit Help for order support.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
