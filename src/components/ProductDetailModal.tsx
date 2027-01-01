import React, { useEffect, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingCart,
  Store,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getProductImages,
  getShopTier,
} from '../lib/constants';
import { formatBDT, getTelUrl, getWhatsAppUrl, t } from '../lib/i18n';
import { Language, PlatformSettings, Product, Shop } from '../lib/types';
import { ImageZoomModal } from './ImageZoomModal';

interface Props {
  lang: Language;
  product: Product;
  shop?: Shop;
  platformSettings?: PlatformSettings;
  soldOrdersCount?: number;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onOpenShop: (shop: Shop) => void;
  onOpenAssistantProduct?: (product: Product) => void;
}

export const ProductDetailModal: React.FC<Props> = ({
  lang,
  product,
  shop,
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  soldOrdersCount = 0,
  onClose,
  onAddToCart,
  onBuyNow,
  onOpenShop,
  onOpenAssistantProduct,
}) => {
  const images = getProductImages(product);
  const [imgIdx, setImgIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setImgIdx(0);
  }, [product.id]);

  useEffect(() => {
    if (images.length <= 1 || zoomOpen) return;
    const id = setInterval(() => {
      setImgIdx((prev) => (prev + 1) % images.length);
    }, 3800);
    return () => clearInterval(id);
  }, [images.length, zoomOpen]);

  const currentImg = images[imgIdx] || '';
  const tier = getShopTier(shop, platformSettings);
  const totalSold = Math.max(0, Number(product.soldCount || 0) + Number(soldOrdersCount || 0));
  const sellerPhone = shop?.phone || '';
  const sellerWaRaw = shop?.whatsapp || shop?.phone || '';
  const sellerWaUrl = sellerWaRaw
    ? getWhatsAppUrl(
        sellerWaRaw,
        lang === 'bn'
          ? `আসসালামু আলাইকুম, "${product.nameBn || product.name}" (${formatBDT(product.price)}) পণ্যটি সম্পর্কে জানতে চাই।`
          : `Hello, I want to know more about "${product.name}" (${formatBDT(product.price)}).`
      )
    : '';
  const telHref = sellerPhone ? getTelUrl(sellerPhone) : '';

  return (
    <>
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
            {/* Multi-image Carousel + Zoom trigger */}
            <div className="space-y-2.5">
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 group">
                {currentImg ? (
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="w-full h-full block cursor-zoom-in"
                    aria-label="Zoom image"
                  >
                    <img
                      src={currentImg}
                      alt={lang === 'bn' ? product.nameBn || product.name : product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <ShoppingCart className="h-10 w-10" />
                  </div>
                )}

                {currentImg && (
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 text-white px-2.5 py-1 text-[10px] font-bold hover:bg-black/80"
                  >
                    <ZoomIn className="h-3 w-3" />
                    {t(lang, 'জুম করুন', 'Zoom')}
                  </button>
                )}

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImgIdx((p) => (p - 1 + images.length) % images.length);
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center"
                      aria-label="Previous"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImgIdx((p) => (p + 1) % images.length);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center"
                      aria-label="Next"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2">
                  {images.map((src, i) => (
                    <button
                      key={`${i}-${src.slice(0, 16)}`}
                      type="button"
                      onClick={() => setImgIdx(i)}
                      className={`h-14 w-16 rounded-lg overflow-hidden border-2 transition-all ${
                        i === imgIdx
                          ? 'border-[#F85606] scale-[1.03]'
                          : 'border-slate-200 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`Thumbnail ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info Column */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (shop) {
                      onClose();
                      onOpenShop(shop);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F85606] hover:underline"
                >
                  {tier && (
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-slate-200"
                      style={{ backgroundColor: tier.color }}
                      title={lang === 'bn' ? tier.nameBn : tier.nameEn}
                    />
                  )}
                  <Store className="h-3.5 w-3.5" />
                  <span>{product.shopName}</span>
                </button>
                {tier && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: tier.color }}
                  >
                    {lang === 'bn' ? tier.nameBn : tier.nameEn}
                  </span>
                )}
              </div>

              <h2 className="mt-1.5 text-lg font-bold text-[#0F172A] leading-snug">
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

              <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span>
                  {t(lang, 'স্টকে আছে:', 'In stock:')}{' '}
                  <strong className={product.stock > 0 ? 'text-emerald-700' : 'text-red-600'}>
                    {product.stock}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  {t(lang, 'বিক্রি হয়েছে:', 'Sold:')}{' '}
                  <strong className="text-[#0F172A]">{totalSold}</strong>
                </span>
              </div>

              {product.description && (
                <p className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              )}

              {/* Seller Contact + Visit Shop + Assistant */}
              <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2">
                <p className="text-[11px] font-bold text-slate-600">
                  {t(lang, 'সেলারের সাথে কথা বলুন ও সহায়তা', 'Talk to Seller & Support')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {shop && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenShop(shop);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:border-[#F85606] hover:text-[#F85606] px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
                    >
                      <Store className="h-3.5 w-3.5" />
                      {t(lang, 'স্টোর ভিজিট', 'Visit Shop')}
                    </button>
                  )}
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {t(lang, 'কল', 'Call')}
                    </a>
                  )}
                  {sellerWaUrl && (
                    <a
                      href={sellerWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {onOpenAssistantProduct && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAssistantProduct(product);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-orange-50 border border-orange-200 hover:bg-[#F85606] hover:text-white text-[#F85606] px-2.5 py-1.5 text-[11px] font-bold transition-colors"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      {t(lang, 'অ্যাসিস্ট্যান্ট', 'Assistant')}
                    </button>
                  )}
                </div>
              </div>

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

              <div className="mt-4 grid grid-cols-2 gap-2.5">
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

      {zoomOpen && (
        <ImageZoomModal
          lang={lang}
          images={images}
          initialIndex={imgIdx}
          title={lang === 'bn' ? product.nameBn || product.name : product.name}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </>
  );
};
