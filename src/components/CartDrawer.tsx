import React from 'react';
import { Minus, Plus, ShoppingCart, Store, Trash2, X } from 'lucide-react';
import { UPAZILA_MAP } from '../lib/constants';
import { formatBDT, t } from '../lib/i18n';
import { CartItem, Language, UpazilaId } from '../lib/types';

interface Props {
  lang: Language;
  items: CartItem[];
  upazila: UpazilaId;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<Props> = ({
  lang,
  items,
  upazila,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
}) => {
  const groups: Record<string, { shopName: string; items: CartItem[] }> = {};
  for (const item of items) {
    if (!groups[item.shopId]) {
      groups[item.shopId] = { shopName: item.shopName, items: [] };
    }
    groups[item.shopId].items.push(item);
  }
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = items.length > 0 ? UPAZILA_MAP[upazila].fee : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ShoppingCart className="h-4 w-4 text-[#F85606]" />
            <span>{t(lang, 'আপনার কার্ট', 'Shopping Cart')} ({items.reduce((s, i) => s + i.quantity, 0)})</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingCart className="h-12 w-12 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-600">
                {t(lang, 'আপনার কার্ট খালি', 'Your cart is empty')}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg bg-[#F85606] text-white px-5 py-2 text-xs font-bold"
              >
                {t(lang, 'কেনাকাটা শুরু করুন', 'Start Shopping')}
              </button>
            </div>
          ) : (
            Object.entries(groups).map(([shopId, group]) => (
              <div key={shopId} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-3 py-2 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] border-b border-slate-200">
                  <Store className="h-3.5 w-3.5 text-[#F85606]" />
                  <span className="truncate">{group.shopName}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map((item) => (
                    <div key={item.productId} className="p-3 flex gap-3">
                      <div className="h-16 w-16 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                        {item.imageUrl && (
                          <img src={item.imageUrl} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] line-clamp-2">
                          {lang === 'bn' ? item.nameBn || item.name : item.name}
                        </p>
                        <p className="text-sm font-bold text-[#F85606] tabular-nums mt-0.5">
                          {formatBDT(item.price)}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded border border-slate-200">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                              className="p-1 hover:bg-slate-50"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                              className="p-1 hover:bg-slate-50"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemove(item.productId)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 p-4 space-y-2.5 bg-slate-50 pb-safe">
            <div className="flex justify-between text-xs text-slate-600 tabular-nums">
              <span>{t(lang, 'সাবটোটাল', 'Subtotal')}</span>
              <span className="font-semibold text-[#0F172A]">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 tabular-nums">
              <span>
                {t(lang, 'ডেলিভারি ফি', 'Delivery Fee')} ({lang === 'bn' ? UPAZILA_MAP[upazila].nameBn : UPAZILA_MAP[upazila].nameEn})
              </span>
              <span className="font-semibold text-[#0F172A]">{formatBDT(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-[#0F172A] pt-2 border-t border-slate-200 tabular-nums">
              <span>{t(lang, 'মোট', 'Total')}</span>
              <span className="text-[#F85606] text-base">{formatBDT(subtotal + deliveryFee)}</span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white py-3 text-sm font-bold transition-colors shadow-sm"
            >
              {t(lang, 'চেকআউটে যান', 'Proceed to Checkout')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
