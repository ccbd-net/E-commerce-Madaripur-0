import React from 'react';
import { MapPin, MessageCircle, Phone, Star, Store, X } from 'lucide-react';
import { UPAZILA_MAP } from '../lib/constants';
import { formatBDT, getTelUrl, getWhatsAppUrl, t } from '../lib/i18n';
import { Language, Product, Shop } from '../lib/types';
import { ShopLocationMap } from './MapsComponents';

interface Props {
  lang: Language;
  shop: Shop;
  products: Product[];
  onClose: () => void;
  onAddToCart: (product: Product) => void;
}

export const ShopViewModal: React.FC<Props> = ({
  lang,
  shop,
  products,
  onClose,
  onAddToCart,
}) => {
  const shopProducts = products.filter((p) => p.shopId === shop.id && p.status === 'approved');
  const upz = UPAZILA_MAP[shop.upazila];
  const contactPhone = shop.whatsapp || shop.phone || '';
  const callUrl = getTelUrl(contactPhone);
  const waUrl = getWhatsAppUrl(
    contactPhone,
    `আসসালামু আলাইকুম ${shop.nameBn || shop.name}, Madaripur-E-Commerce থেকে আপনার পণ্য সম্পর্কে জানতে চাই।`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-white/15 overflow-hidden shrink-0 flex items-center justify-center">
              {shop.logoUrl ? (
                <img src={shop.logoUrl} alt={shop.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <Store className="h-5 w-5 text-[#F85606]" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                {lang === 'bn' ? shop.nameBn || shop.name : shop.name}
              </h3>
              <p className="text-xs text-slate-300 flex items-center gap-1.5 truncate">
                <MapPin className="h-3 w-3 text-[#F85606] shrink-0" />
                <span>{upz ? (lang === 'bn' ? upz.nameBn : upz.nameEn) : shop.upazila}</span>
                {shop.phone && (
                  <>
                    <span>·</span>
                    <Phone className="h-3 w-3 shrink-0" />
                    <span>{shop.phone}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-5">
          {shop.description && <p className="text-sm text-slate-600">{shop.description}</p>}

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pb-3 border-b border-slate-100 tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
              <Star className="h-3.5 w-3.5 fill-amber-500" />
              {(shop.rating || 4.7).toFixed(1)}
            </span>
            <span>{shopProducts.length} {t(lang, 'টি পণ্য', 'products')}</span>
            {shop.address && <span className="truncate">{shop.address}</span>}
            <div className="ml-auto flex items-center gap-1.5">
              {callUrl && (
                <a
                  href={callUrl}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] text-white px-2.5 py-1.5 text-[11px] font-bold"
                >
                  <Phone className="h-3 w-3" />
                  <span>{t(lang, 'কল', 'Call')}</span>
                </a>
              )}
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                >
                  <MessageCircle className="h-3 w-3" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {(shop.bkashNumber || shop.nagadNumber || shop.rocketNumber) && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs flex flex-wrap gap-3">
              {shop.bkashNumber && (
                <span className="font-semibold text-slate-700">
                  bKash: <strong className="font-mono text-[#0F172A]">{shop.bkashNumber}</strong>
                </span>
              )}
              {shop.nagadNumber && (
                <span className="font-semibold text-slate-700">
                  Nagad: <strong className="font-mono text-[#0F172A]">{shop.nagadNumber}</strong>
                </span>
              )}
              {shop.rocketNumber && (
                <span className="font-semibold text-slate-700">
                  Rocket: <strong className="font-mono text-[#0F172A]">{shop.rocketNumber}</strong>
                </span>
              )}
            </div>
          )}

          {/* Interactive Google Map */}
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#0F172A]">
              {t(lang, 'সেলারের লোকেশন (Google Maps)', 'Seller Location (Google Maps)')}
            </h4>
            <ShopLocationMap
              lang={lang}
              shopName={lang === 'bn' ? shop.nameBn || shop.name : shop.name}
              address={shop.address}
              lat={shop.lat}
              lng={shop.lng}
            />
          </div>

          {/* Shop Products */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F172A]">
              {t(lang, 'এই সেলারের পণ্যসমূহ', 'Products from this seller')}
            </h4>
            {shopProducts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                {t(lang, 'এই সেলারের এখনো কোনো পণ্য নেই।', 'No products listed by this seller yet.')}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {shopProducts.map((p) => (
                  <div key={p.id} className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
                    <div className="aspect-[4/3] bg-slate-100">
                      {p.imageUrl && (
                        <img src={p.imageUrl} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="p-2 flex-1 flex flex-col">
                      <span className="text-xs font-semibold text-[#0F172A] line-clamp-2">
                        {lang === 'bn' ? p.nameBn || p.name : p.name}
                      </span>
                      <span className="mt-1 text-sm font-bold text-[#F85606] tabular-nums">
                        {formatBDT(p.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddToCart(p)}
                        className="mt-2 w-full rounded bg-[#0F172A] hover:bg-[#F85606] text-white py-1.5 text-[11px] font-bold transition-colors"
                      >
                        {t(lang, 'কার্টে যোগ', 'Add to Cart')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
