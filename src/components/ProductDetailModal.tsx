import React, { useState } from 'react';
import { Minus, Plus, ShoppingCart, Store, X } from 'lucide-react';
import { formatBDT, t } from '../lib/i18n';
import { Language, Product, Shop } from '../lib/types';

interface Props {
  lang: Language;
  product: Product;
  shop?: Shop;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onOpenShop: (shop: Shop) => void;
}

export const ProductDetailModal: React.FC<Props> = ({
  lang,
  product,
  shop,
  onClose,
  onAddToCart,
  onBuyNow,
  onOpenShop,
}) => {
  const [qty, setQty] = useState(1);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl bg-white rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#0F172A] truncate">
            {t(lang, 'পণ্যের বিস্তারিত', 'Product Details')}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 grid sm:grid-cols-2 gap-4 sm:gap-5">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400">
                <ShoppingCart className="h-10 w-10" />
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <button
              type="button"
              onClick={() => {
                if (shop) {
                  onClose();
                  onOpenShop(shop);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F85606] hover:underline self-start"
            >
              <Store className="h-3.5 w-3.5" />
              <span>{product.shopName}</span>
            </button>

            <h2 className="mt-1 text-lg font-bold text-[#0F172A] leading-snug">
              {lang === 'bn' ? product.nameBn || product.name : product.name}
            </h2>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#F85606] tabular-nums">
                {formatBDT(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-sm text-slate-400 line-through tabular-nums">
                  {formatBDT(product.originalPrice)}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {t(lang, 'স্টকে আছে:', 'In stock:')} <strong>{product.stock}</strong>
            </p>

            {product.description && (
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{product.description}</p>
            )}

            <div className="mt-4 flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-700">{t(lang, 'পরিমাণ:', 'Qty:')}</span>
              <div className="inline-flex items-center rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2 hover:bg-slate-50"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  className="p-2 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onAddToCart(product, qty);
                  onClose();
                }}
                className="rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-200 text-white py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                {t(lang, 'কার্টে যোগ', 'Add to Cart')}
              </button>
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onBuyNow(product, qty);
                  onClose();
                }}
                className="rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:bg-slate-200 text-white py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                {t(lang, 'এখনই কিনুন', 'Buy Now')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
